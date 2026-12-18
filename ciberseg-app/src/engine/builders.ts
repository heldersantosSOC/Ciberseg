// Construtores de eventos e de perguntas reutilizados pelas famílias de casos.
import type { DecisionId, Feedback, LogEvent, Option, Severity, TapQuestion } from "@/lib/types";
import { tr } from "../i18n";
import type { Rng } from "./rng";

// ---------------------------------------------------------------- tempo
export function baseDay(r: Rng): number {
  // um dia útil de novembro de 2026, 00:00 UTC
  const day = r.pick([2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20]);
  return Date.UTC(2026, 10, day, 0, 0, 0);
}
export const iso = (ms: number) => new Date(Math.round(ms / 1000) * 1000).toISOString().replace(".000Z", "Z");
export const at = (day: number, h: number, m: number, s = 0) => day + ((h * 60 + m) * 60 + s) * 1000;
export const plus = (ms: number, sec: number) => ms + sec * 1000;
export const hm = (isoTs: string) => isoTs.slice(11, 16);
export const hms = (isoTs: string) => isoTs.slice(11, 19);

// ---------------------------------------------------------------- eventos
export class EventLog {
  private n = 0;
  events: LogEvent[] = [];
  private add(e: Omit<LogEvent, "id">): LogEvent {
    const ev = { ...e, id: `e${String(++this.n).padStart(2, "0")}` };
    this.events.push(ev);
    return ev;
  }

  fail(ts: number, o: { user: string; ip: string; ws: string; sub: string; logonType?: string; summary?: string; relevant?: boolean }) {
    const why = o.sub === "0xC0000064" ? tr(" (utilizador inexistente)", " (nonexistent user)", " (Benutzer existiert nicht)") : o.sub === "0xC0000071" ? tr(" (password expirada)", " (password expired)", " (Kennwort abgelaufen)") : "";
    return this.add({
      ts: iso(ts), source: "windows_security", event_id: 4625,
      summary: o.summary ?? `${tr("Logon falhado", "Failed logon", "Anmeldung fehlgeschlagen")} — ${o.user}${why}`,
      fields: {
        TargetUserName: o.user, IpAddress: o.ip, LogonType: o.logonType ?? "3", Status: "0xC000006D", SubStatus: o.sub,
        WorkstationName: o.ws, LogonProcessName: "NtLmSsp", AuthenticationPackageName: "NTLM",
      },
      visible: ["TargetUserName", "IpAddress", "LogonType", "SubStatus", "WorkstationName"],
      relevant: o.relevant ?? true,
    });
  }

  success(ts: number, o: { user: string; ip: string; ws: string; logonType: "2" | "3" | "10"; summary?: string; relevant?: boolean; ntlm?: boolean }) {
    const rdp = o.logonType === "10";
    return this.add({
      ts: iso(ts), source: "windows_security", event_id: 4624,
      summary: o.summary ?? `${tr("Logon com sucesso", "Successful logon", "Anmeldung erfolgreich")} — ${o.user}${rdp ? " (RDP)" : ""}`,
      fields: {
        TargetUserName: o.user, IpAddress: o.ip, LogonType: o.logonType,
        LogonProcessName: rdp ? "User32" : o.ntlm ? "NtLmSsp" : "Kerberos",
        AuthenticationPackageName: rdp ? "Negotiate" : o.ntlm ? "NTLM" : "Kerberos",
        WorkstationName: o.ws,
      },
      visible: rdp ? ["TargetUserName", "IpAddress", "LogonType", "LogonProcessName"] : ["TargetUserName", "IpAddress", "LogonType", "AuthenticationPackageName", "WorkstationName"],
      relevant: o.relevant ?? true,
    });
  }

  proc(ts: number, o: { user: string; image: string; cmd: string; parent: string; summary?: string; relevant?: boolean }) {
    const name = o.image.split("\\").pop()!;
    return this.add({
      ts: iso(ts), source: "windows_security", event_id: 4688,
      summary: o.summary ?? `${tr("Processo criado", "Process created", "Prozess erstellt")} — ${name}`,
      fields: { SubjectUserName: o.user, NewProcessName: o.image, CommandLine: o.cmd, ParentProcessName: o.parent },
      visible: ["SubjectUserName", "CommandLine", "ParentProcessName"],
      relevant: o.relevant ?? true,
    });
  }

  lockout(ts: number, o: { user: string; caller: string; dc: string }) {
    return this.add({
      ts: iso(ts), source: "windows_security", event_id: 4740, summary: `${tr("Conta bloqueada", "Account locked out", "Konto gesperrt")} — ${o.user}`,
      fields: { TargetUserName: o.user, CallerComputerName: o.caller, SubjectUserName: `${o.dc}$` },
      visible: ["TargetUserName", "CallerComputerName"], relevant: true,
    });
  }

  unlock(ts: number, o: { user: string; by: string }) {
    return this.add({
      ts: iso(ts), source: "windows_security", event_id: 4767, summary: `${tr("Conta desbloqueada", "Account unlocked", "Konto entsperrt")} — ${o.user}`,
      fields: { TargetUserName: o.user, SubjectUserName: o.by }, visible: ["TargetUserName", "SubjectUserName"], relevant: true,
    });
  }

  sorted() {
    const evs = [...this.events].sort((a, b) => a.ts.localeCompare(b.ts));
    return evs;
  }
}

// ---------------------------------------------------------------- ruído comum
export function noiseLogon(log: EventLog, r: Rng, ts: number, u: string, ip: string, ws: string) {
  log.success(ts, { user: u, ip, ws, logonType: "3", relevant: false });
}
export function noiseUpdate(log: EventLog, ts: number, host: string) {
  log.proc(ts, {
    user: `${host}$`, image: "C:\\Windows\\WinSxS\\amd64_microsoft-windows-servicingstack\\TiWorker.exe",
    cmd: "TiWorker.exe -Embedding", parent: "C:\\Windows\\System32\\svchost.exe", relevant: false,
  });
}

// ---------------------------------------------------------------- perguntas
export const fb = (title: string, explanation: string, how_to_check: string): Feedback => ({ title, explanation, how_to_check });

const SEV: Severity[] = ["low", "medium", "high", "critical"];
const SEV_L = { low: "Low", medium: "Medium", high: "High", critical: "Critical" };

/** Severidade: certa = 10; adjacente = 5 (exceto se subestimar um TP); restantes = 0. */
export function severityQ(correct: Severity, isTP: boolean, why: Partial<Record<Severity, Feedback>>, alertSev: Severity) {
  const ci = SEV.indexOf(correct);
  const options: Option[] = SEV.map((s, i) => {
    if (s === correct) return { id: s, label: SEV_L[s], correct: true, points: 10 };
    const adjacent = Math.abs(i - ci) === 1;
    const under = i < ci;
    const points = adjacent && !(isTP && under && ci >= 2 && i < 2) ? 5 : 0;
    const generic = under
      ? fb(tr("Subestimaste o impacto", "You underestimated the impact", "Du hast die Auswirkung unterschätzt"),
        tr("A investigação mostrou mais do que o alerta sugeria.", "The investigation showed more than the alert suggested.", "Die Untersuchung zeigte mehr, als der Alarm vermuten ließ."),
        tr("Reavalia a severidade com o que encontraste, não com a da regra.", "Re-assess the severity with what you found, not with the rule's.", "Bewerte den Schweregrad neu mit dem, was du gefunden hast, nicht mit dem der Regel."))
      : fb(tr("Sobrestimaste o impacto", "You overestimated the impact", "Du hast die Auswirkung überschätzt"),
        tr("A evidência não suporta esta severidade.", "The evidence does not support this severity.", "Die Evidenz stützt diesen Schweregrad nicht."),
        tr("A severidade final reflete o impacto confirmado, não o potencial.", "The final severity reflects confirmed impact, not potential.", "Der endgültige Schweregrad spiegelt die bestätigte Auswirkung wider, nicht die potenzielle."));
    const extra = s === alertSev && s !== correct
      ? fb(tr("Ficaste pela severidade do alerta", "You stuck with the alert's severity", "Du bist beim Schweregrad des Alarms geblieben"),
        tr(`O alerta veio como ${SEV_L[alertSev]}, mas a severidade do INCIDENTE resulta da investigação.`, `The alert came in as ${SEV_L[alertSev]}, but the INCIDENT's severity comes from the investigation.`, `Der Alarm kam als ${SEV_L[alertSev]}, aber der Schweregrad des VORFALLS ergibt sich aus der Untersuchung.`),
        tr("A severidade da regra é o ponto de partida; reavalia-a no fim.", "The rule's severity is the starting point; re-assess it at the end.", "Der Schweregrad der Regel ist der Ausgangspunkt; bewerte ihn am Ende neu."))
      : null;
    return { id: s, label: SEV_L[s], correct: false, points, feedback: why[s] ?? extra ?? generic };
  });
  return { prompt: tr("Depois de investigar, qual é a severidade real?", "After investigating, what is the real severity?", "Welcher Schweregrad ist nach der Untersuchung der tatsächliche?"), options };
}

export function decisionQ(correct: DecisionId, fbs: Record<Exclude<DecisionId, never>, Feedback | undefined>) {
  const labels: Record<DecisionId, string> = {
    escalate_tp: tr("True Positive — escalar ao L2", "True Positive — escalate to L2", "True Positive — an L2 eskalieren"),
    escalate_doubt: tr("Dúvida — escalar", "Doubt — escalate", "Zweifel — eskalieren"),
    close_fp: tr("False Positive — fechar", "False Positive — close", "False Positive — schließen"),
  };
  const order: DecisionId[] = ["escalate_tp", "escalate_doubt", "close_fp"];
  const options: Option[] = order.map(id => {
    if (id === correct) return { id, label: labels[id], correct: true, points: 20 };
    const points = id === "escalate_doubt" ? (correct === "escalate_tp" ? 8 : 5) : 0;
    return { id, label: labels[id], correct: false, points, feedback: fbs[id] };
  });
  return { prompt: tr("É normal? Decisão final:", "Is it normal? Final decision:", "Ist es normal? Endgültige Entscheidung:"), options };
}

export function tapQ(prompt: string, answer: string[], tap: Record<string, Feedback>, dflt: Feedback): TapQuestion {
  // remove feedback para valores que sejam resposta (evita contradições)
  const clean = Object.fromEntries(Object.entries(tap).filter(([k]) => !answer.includes(k)));
  return { prompt, answer, points: 10, tap_feedback: clean, default_feedback: dflt };
}

export function choiceQ(prompt: string, correct: string, wrong: { label: string; points?: number; fb: Feedback }[], r: Rng, pts = 15) {
  const options: Option[] = [
    { id: "ok", label: correct, correct: true, points: pts },
    ...wrong.map((w, i) => ({ id: `w${i + 1}`, label: w.label, correct: false, points: w.points ?? 0, feedback: w.fb })),
  ];
  return { prompt, options: r.shuffle(options) };
}

/** Queries equivalentes em ferramentas reais (transferência de aprendizagem). */
export function queriesFor(o: { ip?: string; user?: string; eventIds: number[]; host?: string }) {
  const ids = o.eventIds;
  const w: string[] = [], s: string[] = [], k: string[] = [];
  if (ids.length) {
    w.push(ids.length > 1 ? `data.win.system.eventID:(${ids.join(" OR ")})` : `data.win.system.eventID:${ids[0]}`);
    s.push(`EventCode IN (${ids.join(", ")})`);
    k.push(`EventID in (${ids.join(", ")})`);
  }
  if (o.ip) { w.push(`data.win.eventdata.ipAddress:"${o.ip}"`); s.push(`src_ip="${o.ip}"`); k.push(`IpAddress == "${o.ip}"`); }
  if (o.user) { w.push(`data.win.eventdata.targetUserName:"${o.user}"`); s.push(`user="${o.user}"`); k.push(`TargetUserName == "${o.user}"`); }
  if (o.host) { w.push(`agent.name:"${o.host}"`); s.push(`host="${o.host}"`); k.push(`Computer startswith "${o.host}"`); }
  return [
    { tool: "Wazuh (Discover)", query: w.join(" AND ") },
    { tool: "Splunk (SPL)", query: `index=wineventlog ${s.join(" ")} | sort _time` },
    { tool: "Sentinel (KQL)", query: `SecurityEvent | where ${k.join(" and ")} | order by TimeGenerated asc` },
  ];
}

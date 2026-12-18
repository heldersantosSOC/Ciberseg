import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Card, Icon, Mono, Muted, Screen, SectionTitle, T, TopBar } from "@/components/ui";
import { getLevels } from "@/content/levels";
import { tr } from "@/i18n";
import { useColors, useProgress } from "@/lib/store";

const flow = (): [string, string][] => [
  [tr("Priorizar", "Prioritise", "Priorisieren"), "Critical › High › Medium › Low"],
  [tr("Atribuir", "Assign", "Zuweisen"), tr("o caso passa a ser teu", "the case becomes yours", "der Fall gehört dir")],
  [tr("Ler o alerta", "Read the alert", "Alarm lesen"), tr("hora UTC, utilizador, host, IP, hash", "UTC time, user, host, IP, hash", "UTC-Zeit, Benutzer, Host, IP, Hash")],
  ["Playbook", tr("o procedimento deste tipo de alerta", "the procedure for this type of alert", "das Verfahren für diese Alarmart")],
  [tr("Investigar", "Investigate", "Untersuchen"), tr("logs ±30 min, enriquecimento", "logs ±30 min, enrichment", "Logs ±30 Min., Anreicherung")],
  [tr("É normal?", "Is it normal?", "Ist es normal?"), tr("Sim → FP, fechar · Dúvida → escalar · Não → TP, escalar L2", "Yes → FP, close · Doubt → escalate · No → TP, escalate to L2", "Ja → FP, schließen · Zweifel → eskalieren · Nein → TP, an L2 eskalieren")],
  [tr("Documentar", "Document", "Dokumentieren"), tr("5W + timeline + IOCs", "5W + timeline + IOCs", "5W + Timeline + IOCs")],
];
const logon = (): [string, string][] => [
  ["2", tr("Interativo (consola)", "Interactive (console)", "Interaktiv (Konsole)")], ["3", tr("Rede (SMB, falhas RDP com NLA)", "Network (SMB, RDP failures with NLA)", "Netzwerk (SMB, RDP-Fehlversuche mit NLA)")], ["4", tr("Batch / tarefa agendada", "Batch / scheduled task", "Batch / geplante Aufgabe")],
  ["5", tr("Serviço", "Service", "Dienst")], ["7", tr("Desbloqueio", "Unlock", "Entsperren")], ["8", tr("Rede, texto claro", "Network, cleartext", "Netzwerk, Klartext")], ["9", "NewCredentials (runas /netonly)"],
  ["10", tr("Remoto interativo (RDP)", "Remote interactive (RDP)", "Remote-interaktiv (RDP)")], ["11", tr("Cache (offline)", "Cached (offline)", "Zwischengespeichert (offline)")],
];
const subs = (): [string, string][] => [
  ["0xC000006A", tr("Password errada", "Wrong password", "Falsches Kennwort")], ["0xC0000064", tr("Utilizador não existe", "User does not exist", "Benutzer existiert nicht")], ["0xC0000234", tr("Conta bloqueada", "Account locked out", "Konto gesperrt")],
  ["0xC0000072", tr("Conta desativada", "Account disabled", "Konto deaktiviert")], ["0xC000006F", tr("Fora do horário permitido", "Outside permitted hours", "Außerhalb der erlaubten Zeiten")], ["0xC0000071", tr("Password expirada", "Password expired", "Kennwort abgelaufen")],
];
const eids = (): [string, string][] => [
  ["4624", tr("Logon com sucesso", "Successful logon", "Anmeldung erfolgreich")], ["4625", tr("Logon falhado", "Failed logon", "Anmeldung fehlgeschlagen")], ["4634", "Logoff"], ["4648", tr("Logon com credenciais explícitas", "Logon with explicit credentials", "Anmeldung mit expliziten Anmeldedaten")],
  ["4672", tr("Privilégios especiais (admin)", "Special privileges (admin)", "Besondere Rechte (Admin)")], ["4688", tr("Processo criado", "Process created", "Prozess erstellt")], ["4723", tr("Mudança de password (pelo próprio)", "Password change (by the user)", "Kennwortänderung (durch den Benutzer selbst)")],
  ["4740", tr("Conta bloqueada", "Account locked out", "Konto gesperrt")], ["4767", tr("Conta desbloqueada", "Account unlocked", "Konto entsperrt")],
];

export default function Guide() {
  const c = useColors();
  const p = useProgress();

  return (
    <Screen header={<TopBar title={tr("Guia L1", "L1 Guide", "L1-Leitfaden")} sub={tr("Fluxo, teoria por nível e referência", "Workflow, theory by level and reference", "Ablauf, Theorie je Level und Referenz")} />}>
      <Card style={{ gap: 8 }}>
        <SectionTitle>{tr("Fluxo de triagem", "Triage workflow", "Triage-Ablauf")}</SectionTitle>
        {flow().map(([t, d], i) => (
          <View key={t} style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c.surface3, alignItems: "center", justifyContent: "center" }}>
              <T style={{ color: c.accent, fontSize: 12, fontWeight: "800", lineHeight: 15 }}>{String(i + 1)}</T>
            </View>
            <T style={{ flex: 1, fontSize: 14 }}><T style={{ fontWeight: "700", fontSize: 14 }}>{t}</T> — {d}</T>
          </View>
        ))}
      </Card>

      <SectionTitle>{tr("Teoria por nível", "Theory by level", "Theorie je Level")}</SectionTitle>
      {getLevels().map(l => {
        const open = p.unlocked(l.n) && l.cards.length > 0;
        return (
          <Card key={l.n} onPress={open ? () => router.push(`/theory/${l.n}`) : undefined} style={{ flexDirection: "row", alignItems: "center", gap: 10, opacity: open ? 1 : 0.5 }}>
            <Mono style={{ color: c.accent, fontWeight: "700", width: 20 }}>{String(l.n)}</Mono>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: "700" }}>{l.title}</T>
              <Muted style={{ fontSize: 12 }}>{l.cards.length ? `${l.cards.length} ${tr("cartões", "cards", "Karten")}` : tr("Em breve", "Coming soon", "Demnächst")}{!p.unlocked(l.n) && l.available ? ` · ${tr("bloqueado", "locked", "gesperrt")}` : ""}</Muted>
            </View>
            {open ? <Icon name="chev" size={18} color={c.faint} /> : null}
          </Card>
        );
      })}

      <SectionTitle>{tr("Referência rápida", "Quick reference", "Schnellreferenz")}</SectionTitle>
      <Collapsible title={tr("Event IDs essenciais", "Essential Event IDs", "Wichtige Event-IDs")}><Table rows={eids()} /></Collapsible>
      <Collapsible title="LogonType (4624 / 4625)"><Table rows={logon()} /></Collapsible>
      <Collapsible title={tr("SubStatus de falha (4625)", "Failure SubStatus (4625)", "Fehler-SubStatus (4625)")}><Table rows={subs()} /></Collapsible>
    </Screen>
  );
}

function Collapsible({ title, children }: { title: string; children: React.ReactNode }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <Card style={{ gap: 10 }}>
      <Pressable onPress={() => setOpen(!open)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <T style={{ color: c.muted, width: 14 }}>{open ? "▾" : "▸"}</T>
        <T style={{ fontWeight: "700", flex: 1 }}>{title}</T>
      </Pressable>
      {open ? children : null}
    </Card>
  );
}

function Table({ rows }: { rows: [string, string][] }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      {rows.map(([k, v]) => (
        <View key={k} style={{ flexDirection: "row", gap: 12 }}>
          <Mono style={{ color: c.accent, fontWeight: "700", minWidth: 44 }}>{k}</Mono>
          <T style={{ flex: 1, fontSize: 13.5 }}>{v}</T>
        </View>
      ))}
    </View>
  );
}

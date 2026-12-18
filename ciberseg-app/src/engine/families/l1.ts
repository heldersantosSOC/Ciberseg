// Nível 1 — Autenticação. 6 famílias (3 TP, 3 FP), cada uma gera variantes a partir de uma seed.
// Texto em 3 idiomas (pt/en/de) via tr(). REGRA: nunca chamar `r.*` dentro dos argumentos de tr()
// e manter a ordem das chamadas ao rng — assim a mesma seed gera o mesmo caso em todos os idiomas.
import { repKey } from "../../content/labels";
import { tr } from "../../i18n";
import type { Case, Enrichment, StepKey } from "@/lib/types";
import {
  EventLog, at, baseDay, choiceQ, decisionQ, fb, hms, iso, noiseLogon, noiseUpdate, plus, queriesFor, severityQ, tapQ,
} from "../builders";
import {
  ATTACKER_WS, COUNTRIES_BAD, DCS, DEPARTMENTS, ENUM_USERS, SERVERS, TRAVEL, cityName, deptName, extIp, intIp, svcAccount, user, users, workstation,
} from "../pools";
import type { Rng } from "../rng";

export interface GenOpts { focus?: StepKey }
type Gen = (r: Rng, cid: string, o: GenOpts) => Case;

const RULE_FAIL = { rule_id: "60204", rule_description: "Multiple Windows logon failures", rule_level: 10 } as const;
const ruleHours = () => ({
  rule_id: "100210", rule_level: 8,
  rule_description: tr("Logon fora do horário habitual do utilizador", "Logon outside the user's usual hours", "Anmeldung außerhalb der üblichen Zeiten des Benutzers"),
});
const MIN = 60;
const enr = (x: Enrichment[]) => x;

// ---- textos que se repetem em várias famílias
const Q_WHAT = () => tr("O que aconteceu?", "What happened?", "Was ist passiert?");
const Q_NOT_NORMAL = () => tr("Porque é que isto NÃO é normal?", "Why is this NOT normal?", "Warum ist das NICHT normal?");
const Q_BENIGN = () => tr("Porque é que isto É benigno?", "Why is this benign?", "Warum ist das harmlos?");
const Q_IOCS_NONE = () => tr(
  "Toca nos IOCs a reportar (se não houver, toca em 'Não há IOCs a reportar').",
  "Tap the IOCs to report (if there are none, tap 'No IOCs to report').",
  "Tippe auf die zu meldenden IOCs (gibt es keine, tippe auf „Keine IOCs zu melden“).");
const Q_IOCS = () => tr("Toca em todos os IOCs a reportar.", "Tap all the IOCs to report.", "Tippe auf alle zu meldenden IOCs.");
const Q_WHO = () => tr("Toca na conta envolvida (Quem).", "Tap the account involved (Who).", "Tippe auf das beteiligte Konto (Wer).");
const Q_WHO_INC = () => tr("Toca na conta envolvida no incidente (Quem).", "Tap the account involved in the incident (Who).", "Tippe auf das am Vorfall beteiligte Konto (Wer).");
const Q_WHERE = () => tr("Toca no host afetado E no IP de origem (Onde).", "Tap the affected host AND the source IP (Where).", "Tippe auf den betroffenen Host UND die Quell-IP (Wo).");
const Q_WHERE_DST = () => tr("Toca no host de destino E no IP de origem (Onde).", "Tap the destination host AND the source IP (Where).", "Tippe auf den Ziel-Host UND die Quell-IP (Wo).");
const HOW_WHERE = () => tr("agent = destino; IpAddress = origem.", "agent = destination; IpAddress = source.", "agent = Ziel; IpAddress = Quelle.");
const HOW_WHERE_FULL = () => tr("Destino = agente; origem = IpAddress.", "Destination = agent; source = IpAddress.", "Ziel = Agent; Quelle = IpAddress.");
const T_ALERT_TIME = () => tr("Essa é a hora do alerta", "That is the alert time", "Das ist die Alarmzeit");
const T_WRONG_TS = () => tr("Timestamp errado", "Wrong timestamp", "Falscher Zeitstempel");
const T_NOISE = () => tr("Isso é ruído", "That is noise", "Das ist Rauschen");
const T_WRONG_ACC = () => tr("Conta errada", "Wrong account", "Falsches Konto");
const T_WRONG_LOC = () => tr("Localização incompleta ou errada", "Incomplete or wrong location", "Unvollständiger oder falscher Ort");
const T_SRV_IP = () => tr("Esse é o IP do servidor", "That is the server's IP", "Das ist die IP des Servers");
const T_NOT_IOC = () => tr("Não é um IOC", "Not an IOC", "Kein IOC");
const T_NO_IOC_FP = () => tr("Não há IOCs num falso positivo", "There are no IOCs in a false positive", "Bei einem False Positive gibt es keine IOCs");
const T_UNNEEDED = () => tr("Escalada desnecessária", "Unnecessary escalation", "Unnötige Eskalation");
const T_ENOUGH = () => tr("Havia evidência suficiente", "There was enough evidence", "Es gab genug Evidenz");
const T_VICTIM_NOT_IOC = () => tr("Conta comprometida ≠ IOC", "Compromised account ≠ IOC", "Kompromittiertes Konto ≠ IOC");
const T_ASSET_NOT_IOC = () => tr("Ativo afetado ≠ IOC", "Affected asset ≠ IOC", "Betroffenes Asset ≠ IOC");
const T_BAD_IOC = () => tr("IOC incorreto", "Incorrect IOC", "Falsches IOC");
const T_DANGEROUS = () => tr("Raciocínio perigoso", "Dangerous reasoning", "Gefährliche Begründung");
const T_NO_ATTACK = () => tr("Não há evidência de ataque", "No evidence of an attack", "Keine Evidenz für einen Angriff");
const T_MISSED = () => tr("Fechaste um compromisso real", "You closed a real compromise", "Du hast eine echte Kompromittierung geschlossen");
const T_INSUFF = () => tr("Insuficiente", "Insufficient", "Unzureichend");
const T_GEO = () => tr("Geografia sozinha não prova nada", "Geography alone proves nothing", "Geografie allein beweist nichts");
const T_FACTS = () => tr("Os factos não suportam isso", "The facts don't support that", "Die Fakten stützen das nicht");
const T_IGNORED_SUCCESS = () => tr("Ignoraste o logon com sucesso", "You ignored the successful logon", "Du hast die erfolgreiche Anmeldung ignoriert");
const H_INTEL_BEFORE = () => tr("Usa a Intel antes de escalar.", "Use the Intel before escalating.", "Nutze die Intel, bevor du eskalierst.");
const H_TP_NEEDS = () => tr("Um TP precisa de evidência maliciosa.", "A TP needs malicious evidence.", "Ein TP braucht bösartige Evidenz.");
const H_IOCS_IS = () => tr("IOCs são artefactos do atacante.", "IOCs are attacker artefacts.", "IOCs sind Artefakte des Angreifers.");
const H_NO_IOCS_FP = () => tr("Num FP não há IOCs.", "An FP has no IOCs.", "Bei einem FP gibt es keine IOCs.");
const H_CONFIRM_CLASS = () => tr("Confirma a classificação.", "Confirm the classification.", "Bestätige die Klassifizierung.");
const H_ORDER_TIME = () => tr("Ordena por tempo.", "Sort by time.", "Sortiere nach Zeit.");

// =====================================================================
// F1 — Brute force com sucesso (TP)
// =====================================================================
const bfSuccess: Gen = (r, cid, o) => {
  const day = baseDay(r);
  const srv = r.pick(SERVERS.filter(s => s.host !== "SRV-SQL01"));
  const hostIp = intIp(r, 1);
  const ip = extIp(r);
  const dept = r.pick(DEPARTMENTS);
  const victim = user(r);
  const enumUsers = r.sample(ENUM_USERS, r.int(1, o.focus === "who" ? 3 : 2));
  const aws = r.pick(ATTACKER_WS);
  const svc = svcAccount(r);
  const svcIp = intIp(r, 1);
  const nFail = r.int(18, 60);
  const country = r.pick(COUNTRIES_BAD);

  const start = at(day, r.pick([1, 2, 3, 22, 23]), r.int(0, 25), r.int(0, 59));
  const gap = (o.focus === "when" ? r.int(18, 25) : r.int(5, 12)) * MIN;
  const alertMs = plus(start, gap);
  const firstVictim = plus(start, r.int(40, 100));
  const lastVictim = plus(alertMs, r.int(60, 150));
  const success = plus(lastVictim, r.int(60, 240));
  const recon = r.sample([
    ["C:\\Windows\\System32\\whoami.exe", "whoami /all"],
    ["C:\\Windows\\System32\\net.exe", 'net group "Domain Admins" /domain'],
    ["C:\\Windows\\System32\\nltest.exe", "nltest /dclist:"],
    ["C:\\Windows\\System32\\ipconfig.exe", "ipconfig /all"],
  ] as const, 2);

  const log = new EventLog();
  enumUsers.forEach((u, i) => log.fail(plus(start, i * r.int(8, 20)), { user: u, ip, ws: aws, sub: u === "administrator" ? "0xC000006A" : "0xC0000064" }));
  log.fail(firstVictim, {
    user: victim, ip, ws: aws, sub: "0xC000006A",
    summary: tr(
      `Logon falhado — ${victim} (+${nFail - 1} eventos idênticos agrupados até ${hms(iso(lastVictim))})`,
      `Failed logon — ${victim} (+${nFail - 1} identical events grouped until ${hms(iso(lastVictim))})`,
      `Anmeldung fehlgeschlagen — ${victim} (+${nFail - 1} identische Ereignisse gruppiert bis ${hms(iso(lastVictim))})`),
  });
  const succ = log.success(success, { user: victim, ip, ws: srv.host, logonType: "10" });
  const r1 = log.proc(plus(success, r.int(60, 150)), { user: victim, image: recon[0][0], cmd: recon[0][1], parent: "C:\\Windows\\System32\\cmd.exe" });
  log.proc(plus(success, r.int(170, 300)), { user: victim, image: recon[1][0], cmd: recon[1][1], parent: "C:\\Windows\\System32\\cmd.exe" });
  noiseLogon(log, r, plus(start, r.int(3, 6) * MIN), svc, svcIp, "SRV-BACKUP01");
  noiseUpdate(log, plus(success, r.int(6, 12) * MIN), srv.host);
  let decoy: string | null = null;
  if (o.focus === "who" || o.focus === "where" || r.chance(0.4)) {
    decoy = user(r, [victim]);
    noiseLogon(log, r, plus(alertMs, r.int(2, 8) * MIN), decoy, intIp(r, 2), workstation(r, dept));
  }
  const events = log.sorted();
  const firstTs = events.find(e => e.relevant)!.ts;
  const succTs = iso(success);

  const tapWho: Record<string, ReturnType<typeof fb>> = {
    [svc]: fb(T_NOISE(),
      tr(`${svc} autentica-se todas as noites a partir de SRV-BACKUP01 (inventário).`, `${svc} authenticates every night from SRV-BACKUP01 (inventory).`, `${svc} authentifiziert sich jede Nacht von SRV-BACKUP01 (Inventar).`),
      tr(`Consulta o IP ${svcIp} na Intel.`, `Look up the IP ${svcIp} in the Intel.`, `Schlage die IP ${svcIp} in der Intel nach.`)),
  };
  enumUsers.forEach(u => {
    tapWho[u] = u === "administrator"
      ? fb(tr("Conta alvo, mas não comprometida", "Targeted account, but not compromised", "Angegriffenes, aber nicht kompromittiertes Konto"),
        tr("A conta administrator só tem falhas. Não há nenhum 4624 com ela.", "The administrator account only has failures. There is no 4624 for it.", "Das Konto administrator hat nur Fehlversuche. Es gibt kein 4624 dafür."),
        tr("A conta comprometida é a que aparece num 4624 vindo da origem suspeita.", "The compromised account is the one that appears in a 4624 from the suspicious source.", "Das kompromittierte Konto ist das, das in einem 4624 der verdächtigen Quelle auftaucht."))
      : fb(tr("Essa conta nem existe", "That account doesn't even exist", "Dieses Konto existiert gar nicht"),
        tr(`SubStatus 0xC0000064 = utilizador inexistente. O atacante estava a adivinhar nomes ('${u}').`, `SubStatus 0xC0000064 = nonexistent user. The attacker was guessing names ('${u}').`, `SubStatus 0xC0000064 = Benutzer existiert nicht. Der Angreifer hat Namen geraten („${u}“).`),
        tr("Lê o SubStatus de cada 4625.", "Read the SubStatus of each 4625.", "Lies den SubStatus jedes 4625."));
  });
  if (decoy) tapWho[decoy] = fb(
    tr("Logon legítimo interno", "Legitimate internal logon", "Legitime interne Anmeldung"),
    tr(`${decoy} autenticou-se a partir de um posto interno, sem relação com o IP atacante.`, `${decoy} authenticated from an internal workstation, unrelated to the attacking IP.`, `${decoy} hat sich von einem internen Arbeitsplatz angemeldet, ohne Bezug zur Angreifer-IP.`),
    tr(`Filtra pelo IP ${ip}.`, `Filter by the IP ${ip}.`, `Filtere nach der IP ${ip}.`));

  return {
    id: cid, family: "l1-bf-success", level: 1,
    title: tr(`Falhas de logon em ${srv.host}`, `Logon failures on ${srv.host}`, `Anmeldefehler auf ${srv.host}`), category: "auth",
    mitre: { tactic: "Credential Access", technique_id: "T1110.001", technique_name: "Brute Force: Password Guessing" },
    alert: {
      ...RULE_FAIL, severity: "high", ts: iso(alertMs), agent: srv.host,
      fields: { "agent.ip": hostIp, "data.win.eventdata.ipAddress": ip, "data.win.system.eventID": "4625", "rule.firedtimes": String(r.int(6, 12)) },
    },
    events,
    enrichment: enr([
      {
        key: ip, provider: "threat_intel", data: {
          [repKey()]: tr("Maliciosa", "Malicious", "Bösartig"), [tr("Deteções", "Detections", "Erkennungen")]: `${r.int(8, 22)}/94`,
          [tr("País", "Country", "Land")]: country, "ASN": tr("Fornecedor de hosting / VPS", "Hosting / VPS provider", "Hosting-/VPS-Anbieter"),
          "Tags": "rdp-bruteforce, scanner", [tr("Nota", "Note", "Hinweis")]: tr("Dados simulados", "Simulated data", "Simulierte Daten"),
        },
      },
      {
        key: srv.host, provider: "asset_inventory", data: {
          [tr("Função", "Role", "Rolle")]: srv.role,
          [tr("Exposição", "Exposure", "Exposition")]: tr("RDP (3389) acessível pela Internet — exceção de risco", "RDP (3389) reachable from the Internet — risk exception", "RDP (3389) aus dem Internet erreichbar — Risikoausnahme"),
          [tr("Criticidade", "Criticality", "Kritikalität")]: tr("Alta", "High", "Hoch"),
        },
      },
      {
        key: victim, provider: "identity", data: {
          [tr("Departamento", "Department", "Abteilung")]: deptName(dept), [tr("Horário", "Working hours", "Arbeitszeit")]: "08:00–17:00",
          [tr("Acesso remoto autorizado", "Remote access authorised", "Fernzugriff genehmigt")]: tr("Não", "No", "Nein"),
          "MFA": tr("Não configurado", "Not configured", "Nicht eingerichtet"),
        },
      },
      {
        key: svcIp, provider: "asset_inventory", data: {
          "Host": "SRV-BACKUP01", [tr("Função", "Role", "Rolle")]: tr("Servidor de backups", "Backup server", "Backup-Server"),
          [tr("Nota", "Note", "Hinweis")]: tr(`Job noturno com a conta ${svc}`, `Nightly job with the account ${svc}`, `Nächtlicher Job mit dem Konto ${svc}`),
        },
      },
    ]),
    steps: {
      decision: decisionQ("escalate_tp", {
        escalate_doubt: fb(T_ENOUGH(),
          tr(`Com um 4624 RDP de ${ip} (IP malicioso) e comandos de reconhecimento, isto é um TP urgente. Escalar como dúvida baixa a prioridade.`, `With a 4624 RDP from ${ip} (malicious IP) and reconnaissance commands, this is an urgent TP. Escalating as doubt lowers the priority.`, `Mit einem 4624-RDP von ${ip} (bösartige IP) und Aufklärungsbefehlen ist das ein dringender TP. Als Zweifel zu eskalieren senkt die Priorität.`),
          tr("'Na dúvida, escala' só se aplica quando há dúvida real.", "'When in doubt, escalate' only applies when there is real doubt.", "„Im Zweifel eskalieren“ gilt nur, wenn es echten Zweifel gibt.")),
        close_fp: fb(T_MISSED(),
          tr(`O atacante entrou como ${victim} às ${hms(succTs)} e está a fazer reconhecimento. É o erro mais grave de um L1.`, `The attacker got in as ${victim} at ${hms(succTs)} and is doing reconnaissance. It is the most serious mistake an L1 can make.`, `Der Angreifer hat sich um ${hms(succTs)} als ${victim} angemeldet und betreibt Aufklärung. Das ist der schwerste Fehler eines L1.`),
          tr("Antes de fechar, confirma que não houve sucesso (4624) nem atividade pós-logon.", "Before closing, confirm there was no success (4624) and no post-logon activity.", "Bevor du schließt, bestätige, dass es weder einen Erfolg (4624) noch Aktivität nach der Anmeldung gab.")),
        escalate_tp: undefined,
      }),
      severity: severityQ("critical", true, {}, "high"),
      who: tapQ(Q_WHO_INC(), [victim], tapWho,
        fb(T_WRONG_ACC(),
          tr("Procura a conta que teve falhas E depois sucesso a partir do mesmo IP.", "Look for the account that had failures AND then a success from the same IP.", "Suche das Konto, das Fehlversuche UND danach einen Erfolg von derselben IP hatte."),
          tr(`Filtra por IpAddress = ${ip} e procura o 4624.`, `Filter by IpAddress = ${ip} and look for the 4624.`, `Filtere nach IpAddress = ${ip} und suche das 4624.`))),
      when: tapQ(tr("Toca no timestamp em que a atividade maliciosa COMEÇOU (Quando).", "Tap the timestamp when the malicious activity STARTED (When).", "Tippe auf den Zeitstempel, an dem die bösartige Aktivität BEGANN (Wann)."), [firstTs], {
        [iso(alertMs)]: fb(T_ALERT_TIME(),
          tr("O alerta dispara depois de acumular falhas. O ataque começou antes.", "The alert fires after accumulating failures. The attack started earlier.", "Der Alarm löst erst nach mehreren Fehlversuchen aus. Der Angriff begann früher."),
          tr("Recua na janela de ±30 min até ao primeiro evento da origem suspeita.", "Go back in the ±30 min window to the first event from the suspicious source.", "Gehe im ±30-Min-Fenster zurück bis zum ersten Ereignis der verdächtigen Quelle.")),
        [succTs]: fb(tr("Esse é o momento do compromisso", "That is the moment of compromise", "Das ist der Zeitpunkt der Kompromittierung"),
          tr("É um marco da timeline, mas a pergunta é quando a atividade começou.", "It is a milestone of the timeline, but the question is when the activity started.", "Das ist ein Meilenstein der Timeline, aber die Frage ist, wann die Aktivität begann."),
          tr(`O primeiro evento de ${ip} é às ${hms(firstTs)}.`, `The first event from ${ip} is at ${hms(firstTs)}.`, `Das erste Ereignis von ${ip} ist um ${hms(firstTs)}.`)),
      }, fb(T_WRONG_TS(),
        tr("O início é o primeiro evento ligado à origem maliciosa.", "The start is the first event linked to the malicious source.", "Der Beginn ist das erste Ereignis, das mit der bösartigen Quelle verbunden ist."),
        tr("Ordena por tempo e filtra pelo IP atacante.", "Sort by time and filter by the attacker IP.", "Sortiere nach Zeit und filtere nach der Angreifer-IP."))),
      where: tapQ(Q_WHERE(), [srv.host, ip], {
        [svcIp]: fb(tr("Isso é o servidor de backups", "That is the backup server", "Das ist der Backup-Server"),
          tr(`${svcIp} é atividade legítima e agendada.`, `${svcIp} is legitimate, scheduled activity.`, `${svcIp} ist legitime, geplante Aktivität.`),
          tr("Consulta o inventário de ativos.", "Check the asset inventory.", "Prüfe das Asset-Inventar.")),
        [hostIp]: fb(tr("Esse é o IP do próprio servidor", "That is the server's own IP", "Das ist die eigene IP des Servers"),
          tr("agent.ip é o endereço do host afetado, não a origem do ataque.", "agent.ip is the affected host's address, not the attack source.", "agent.ip ist die Adresse des betroffenen Hosts, nicht die Angriffsquelle."),
          tr("A origem está no campo IpAddress dos eventos 4625/4624.", "The source is in the IpAddress field of the 4625/4624 events.", "Die Quelle steht im Feld IpAddress der 4625/4624-Ereignisse.")),
        ...(aws !== "-" ? {
          [aws]: fb(tr("Campo pouco fiável", "Unreliable field", "Unzuverlässiges Feld"),
            tr("WorkstationName num 4625 de rede é enviado pelo cliente e pode ser falsificado.", "WorkstationName in a network 4625 is sent by the client and can be spoofed.", "WorkstationName in einem Netzwerk-4625 wird vom Client gesendet und kann gefälscht sein."),
            tr("O host afetado é o agente que gerou os logs.", "The affected host is the agent that generated the logs.", "Der betroffene Host ist der Agent, der die Logs erzeugt hat.")),
        } : {}),
      }, fb(T_WRONG_LOC(),
        tr("Precisas do destino (host que recebeu o logon) e da origem (IP do atacante).", "You need the destination (the host that received the logon) and the source (the attacker's IP).", "Du brauchst das Ziel (der Host, der die Anmeldung erhielt) und die Quelle (die IP des Angreifers)."),
        HOW_WHERE())),
      what: choiceQ(Q_WHAT(),
        tr("Brute force a partir de IP externo, seguido de logon RDP com sucesso e reconhecimento", "Brute force from an external IP, followed by a successful RDP logon and reconnaissance", "Brute Force von einer externen IP, gefolgt von einer erfolgreichen RDP-Anmeldung und Aufklärung"), [
        {
          label: tr("Tentativa de brute force sem sucesso", "Unsuccessful brute-force attempt", "Erfolgloser Brute-Force-Versuch"),
          fb: fb(T_IGNORED_SUCCESS(),
            tr(`Às ${hms(succTs)} há um 4624 LogonType 10 de ${victim} a partir de ${ip}.`, `At ${hms(succTs)} there is a 4624 LogonType 10 for ${victim} from ${ip}.`, `Um ${hms(succTs)} gibt es ein 4624 LogonType 10 für ${victim} von ${ip}.`),
            tr("Depois de uma sequência de 4625, procura sempre um 4624 com o mesmo IpAddress.", "After a sequence of 4625s, always look for a 4624 with the same IpAddress.", "Suche nach einer Folge von 4625 immer ein 4624 mit derselben IpAddress.")),
        },
        {
          label: tr("Utilizador esqueceu-se da password", "User forgot their password", "Benutzer hat sein Kennwort vergessen"),
          fb: fb(T_FACTS(),
            tr("Contas inexistentes testadas, IP externo malicioso, madrugada e utilizador sem acesso remoto autorizado.", "Nonexistent accounts tested, malicious external IP, early hours and a user without authorised remote access.", "Nicht existierende Konten getestet, bösartige externe IP, frühe Morgenstunden und ein Benutzer ohne genehmigten Fernzugriff."),
            tr("Compara com o contexto do utilizador na Intel.", "Compare with the user's context in the Intel.", "Vergleiche mit dem Kontext des Benutzers in der Intel.")),
        },
        {
          label: tr("Password spraying sem compromisso", "Password spraying without compromise", "Password-Spraying ohne Kompromittierung"),
          fb: fb(tr("Classificação errada", "Wrong classification", "Falsche Klassifizierung"),
            tr(`Spraying = 1 password contra muitas contas. Aqui o atacante insistiu ${nFail} vezes em ${victim} e entrou.`, `Spraying = 1 password against many accounts. Here the attacker hammered ${victim} ${nFail} times and got in.`, `Spraying = 1 Kennwort gegen viele Konten. Hier hat der Angreifer ${nFail}-mal ${victim} attackiert und ist eingedrungen.`),
            tr("Conta as tentativas por utilizador e procura o 4624 final.", "Count the attempts per user and look for the final 4624.", "Zähle die Versuche pro Benutzer und suche das abschließende 4624.")),
        },
      ], r),
      why: choiceQ(Q_NOT_NORMAL(),
        tr("Falhas repetidas de um IP externo malicioso, seguidas de 4624 RDP do mesmo IP fora do horário, por um utilizador sem acesso remoto autorizado, e comandos de reconhecimento",
          "Repeated failures from a malicious external IP, followed by a 4624 RDP from the same IP outside working hours, for a user without authorised remote access, and reconnaissance commands",
          "Wiederholte Fehlversuche von einer bösartigen externen IP, gefolgt von einem 4624-RDP derselben IP außerhalb der Arbeitszeit, für einen Benutzer ohne genehmigten Fernzugriff, und Aufklärungsbefehle"), [
        {
          label: tr("Porque houve muitas falhas de logon", "Because there were many logon failures", "Weil es viele Anmeldefehler gab"), points: 5,
          fb: fb(tr("Verdade, mas insuficiente", "True, but insufficient", "Wahr, aber unzureichend"),
            tr("Muitas falhas também acontecem com passwords esquecidas. O que prova o ataque é a combinação: origem, sucesso, horário e atividade pós-logon.", "Many failures also happen with forgotten passwords. What proves the attack is the combination: source, success, time and post-logon activity.", "Viele Fehlversuche gibt es auch bei vergessenen Kennwörtern. Was den Angriff belegt, ist die Kombination: Quelle, Erfolg, Zeit und Aktivität nach der Anmeldung."),
            tr("Responde às 3 perguntas: esta pessoa? esta máquina? esta hora?", "Answer the 3 questions: this person? this machine? this time?", "Beantworte die 3 Fragen: diese Person? dieser Rechner? diese Zeit?")),
        },
        {
          label: tr(`Porque o IP é de ${country}`, `Because the IP is from ${country}`, `Weil die IP aus ${country} stammt`),
          fb: fb(T_GEO(),
            tr("VPNs e viagens geram IPs estrangeiros legítimos. A prova está na reputação, no padrão e no que aconteceu depois.", "VPNs and travel generate legitimate foreign IPs. The proof is in the reputation, the pattern and what happened afterwards.", "VPNs und Reisen erzeugen legitime ausländische IPs. Der Beleg liegt in der Reputation, im Muster und in dem, was danach geschah."),
            tr("Evidência, não suposição.", "Evidence, not assumption.", "Evidenz, keine Vermutung.")),
        },
      ], r),
      iocs: tapQ(Q_IOCS(), [ip], {
        [victim]: fb(T_VICTIM_NOT_IOC(),
          tr(`${victim} é a vítima. Entra no relatório como 'Quem'.`, `${victim} is the victim. It goes in the report as 'Who'.`, `${victim} ist das Opfer. Es steht im Bericht unter „Wer“.`),
          tr("IOCs são artefactos do atacante: IPs, domínios, hashes.", "IOCs are attacker artefacts: IPs, domains, hashes.", "IOCs sind Artefakte des Angreifers: IPs, Domains, Hashes.")),
        [srv.host]: fb(T_ASSET_NOT_IOC(),
          tr(`${srv.host} é o teu servidor.`, `${srv.host} is your server.`, `${srv.host} ist dein Server.`),
          tr("Pergunta-te: isto pode ser bloqueado/procurado noutros sistemas?", "Ask yourself: can this be blocked/hunted in other systems?", "Frage dich: Lässt sich das in anderen Systemen blockieren/suchen?")),
        ...(aws !== "-" ? {
          [aws]: fb(tr("IOC fraco", "Weak IOC", "Schwaches IOC"),
            tr("Hostname enviado pelo cliente, facilmente alterável.", "Hostname sent by the client, easily changed.", "Vom Client gesendeter Hostname, leicht änderbar."),
            tr("Prefere indicadores verificáveis.", "Prefer verifiable indicators.", "Bevorzuge überprüfbare Indikatoren.")),
        } : {}),
      }, fb(T_BAD_IOC(),
        tr("O artefacto do atacante neste caso é o IP de origem.", "The attacker's artefact in this case is the source IP.", "Das Artefakt des Angreifers ist in diesem Fall die Quell-IP."),
        tr("Consulta a Intel.", "Check the Intel.", "Prüfe die Intel."))),
    },
    hints: {
      decision: [
        tr("O que aconteceu depois das falhas?", "What happened after the failures?", "Was geschah nach den Fehlversuchen?"),
        tr(`Filtra pelo IP ${ip} e procura um 4624.`, `Filter by the IP ${ip} and look for a 4624.`, `Filtere nach der IP ${ip} und suche ein 4624.`),
        tr(`Às ${hms(succTs)} há um 4624 LogonType 10 a partir de ${ip}.`, `At ${hms(succTs)} there is a 4624 LogonType 10 from ${ip}.`, `Um ${hms(succTs)} gibt es ein 4624 LogonType 10 von ${ip}.`),
      ],
      who: [
        tr("A conta comprometida é a que teve SUCESSO, não só falhas.", "The compromised account is the one that had a SUCCESS, not just failures.", "Das kompromittierte Konto ist das mit ERFOLG, nicht nur mit Fehlversuchen."),
        tr("Procura o 4624 vindo do IP externo.", "Look for the 4624 from the external IP.", "Suche das 4624 von der externen IP."),
      ],
      when: [
        tr("A hora do alerta não é o início do ataque.", "The alert time is not the attack start.", "Die Alarmzeit ist nicht der Angriffsbeginn."),
        tr("Recua até ao primeiro evento do IP externo.", "Go back to the first event from the external IP.", "Gehe zurück bis zum ersten Ereignis der externen IP."),
      ],
      where: [
        tr("Precisas de dois valores: destino e origem.", "You need two values: destination and source.", "Du brauchst zwei Werte: Ziel und Quelle."),
        tr("O destino é o agente; a origem está em IpAddress.", "The destination is the agent; the source is in IpAddress.", "Das Ziel ist der Agent; die Quelle steht in IpAddress."),
      ],
      iocs: [tr("IOCs são artefactos do atacante, não as tuas contas ou servidores.", "IOCs are attacker artefacts, not your accounts or servers.", "IOCs sind Artefakte des Angreifers, nicht deine Konten oder Server.")],
    },
    keyEvidence: [
      { kind: "event", ref: succ.id, label: tr(`4624 RDP de ${victim} às ${hms(succTs)}`, `4624 RDP for ${victim} at ${hms(succTs)}`, `4624 RDP für ${victim} um ${hms(succTs)}`) },
      { kind: "event", ref: r1.id, label: tr("Primeiro comando de reconhecimento (4688)", "First reconnaissance command (4688)", "Erster Aufklärungsbefehl (4688)") },
      { kind: "lookup", ref: ip, label: tr(`Reputação do IP ${ip}`, `Reputation of the IP ${ip}`, `Reputation der IP ${ip}`) },
      { kind: "lookup", ref: victim, label: tr(`Contexto do utilizador ${victim}`, `Context of the user ${victim}`, `Kontext des Benutzers ${victim}`) },
    ],
    queries: queriesFor({ ip, eventIds: [4625, 4624], host: srv.host }),
    debrief: tr(
      `O atacante (${ip}) começou por adivinhar contas (${enumUsers.join(", ")}), focou-se em ${victim} (${nFail} tentativas) e entrou por RDP às ${hms(succTs)}. Logo a seguir correu '${recon[0][1]}' e '${recon[1][1]}' — reconhecimento antes de escalar privilégios. Ação esperada do L2: isolar ${srv.host}, desativar ${victim}, bloquear o IP e rever a exposição de RDP à Internet.`,
      `The attacker (${ip}) started by guessing accounts (${enumUsers.join(", ")}), focused on ${victim} (${nFail} attempts) and got in via RDP at ${hms(succTs)}. Right after, they ran '${recon[0][1]}' and '${recon[1][1]}' — reconnaissance before escalating privileges. Expected L2 action: isolate ${srv.host}, disable ${victim}, block the IP and review the RDP exposure to the Internet.`,
      `Der Angreifer (${ip}) begann mit dem Raten von Konten (${enumUsers.join(", ")}), konzentrierte sich auf ${victim} (${nFail} Versuche) und kam um ${hms(succTs)} per RDP herein. Direkt danach führte er '${recon[0][1]}' und '${recon[1][1]}' aus — Aufklärung vor der Rechteausweitung. Erwartete L2-Maßnahme: ${srv.host} isolieren, ${victim} deaktivieren, die IP blockieren und die RDP-Exposition zum Internet prüfen.`),
  };
};

// =====================================================================
// F2 — Bloqueio por password antiga em cache (FP)
// =====================================================================
const lockoutPw: Gen = (r, cid, o) => {
  const day = baseDay(r);
  const dc = r.pick(DCS);
  const dept = r.pick(DEPARTMENTS);
  const u = user(r);
  const ws = workstation(r, dept);
  const wsIp = intIp(r, 2);
  const outlook = r.pick([true, false]);
  const cause = outlook ? tr("o Outlook", "Outlook", "Outlook") : tr("uma unidade de rede mapeada", "a mapped network drive", "ein zugeordnetes Netzlaufwerk");
  const every = r.int(15, 40);
  const threshold = r.pick([5, 10]);
  const tech = `helpdesk.${r.pick(["ana", "rui", "ivo", "eva", "joao"])}`;
  const ticket = `HD-${r.int(1000, 9999)}`;
  const other = user(r, [u]);
  const otherWs = workstation(r, r.pick(DEPARTMENTS));
  const otherIp = intIp(r, 3);

  const first = at(day, 8, r.int(0, 50), r.int(0, 59));
  const lastFail = plus(first, every * (threshold - 1));
  const alertMs = plus(lastFail, r.int(20, 60));
  const unlockMs = plus(lastFail, r.int(8, 18) * MIN);
  const okMs = plus(unlockMs, r.int(30, 120));
  const pwDay = new Date(day - 86400000);
  const pwDd = String(pwDay.getUTCDate()).padStart(2, "0");
  const pwH = r.int(16, 17);
  const pwM = String(r.int(10, 59)).padStart(2, "0");
  const pwChange = tr(`${pwDd}/11 às ${pwH}:${pwM}`, `${pwDd}/11 at ${pwH}:${pwM}`, `${pwDd}.11. um ${pwH}:${pwM} Uhr`);

  const log = new EventLog();
  noiseLogon(log, r, plus(first, -r.int(40, 120)), other, otherIp, otherWs);
  log.fail(first, {
    user: u, ip: wsIp, ws, sub: "0xC000006A",
    summary: tr(`Logon falhado — ${u} (+${threshold - 2} eventos idênticos a cada ~${every} s)`, `Failed logon — ${u} (+${threshold - 2} identical events every ~${every} s)`, `Anmeldung fehlgeschlagen — ${u} (+${threshold - 2} identische Ereignisse alle ~${every} s)`),
  });
  log.fail(lastFail, {
    user: u, ip: wsIp, ws, sub: "0xC000006A",
    summary: tr(`Logon falhado — ${u} (${threshold}.ª falha)`, `Failed logon — ${u} (failure #${threshold})`, `Anmeldung fehlgeschlagen — ${u} (${threshold}. Fehlversuch)`),
  });
  const lock = log.lockout(plus(lastFail, 1), { user: u, caller: ws, dc });
  const unl = log.unlock(unlockMs, { user: u, by: tech });
  log.success(okMs, { user: u, ip: wsIp, ws, logonType: "3" });
  if (o.focus === "who" || r.chance(0.5)) {
    log.fail(plus(first, r.int(3, 6) * MIN), {
      user: other, ip: otherIp, ws: otherWs, sub: "0xC000006A", relevant: false,
      summary: tr(`Logon falhado — ${other} (1 falha isolada)`, `Failed logon — ${other} (1 isolated failure)`, `Anmeldung fehlgeschlagen — ${other} (1 einzelner Fehlversuch)`),
    });
  }
  const events = log.sorted();
  const firstTs = iso(first);

  return {
    id: cid, family: "l1-lockout-pwchange", level: 1,
    title: tr(`Falhas de logon em ${dc}`, `Logon failures on ${dc}`, `Anmeldefehler auf ${dc}`), category: "auth",
    alert: {
      ...RULE_FAIL, severity: "high", ts: iso(alertMs), agent: dc,
      fields: { "agent.ip": "10.0.0.10", "data.win.eventdata.ipAddress": wsIp, "data.win.system.eventID": "4625", "rule.firedtimes": String(threshold) },
    },
    events,
    enrichment: enr([
      { key: wsIp, provider: "asset_inventory", data: { "Host": ws, [tr("Departamento", "Department", "Abteilung")]: deptName(dept), [tr("Atribuído a", "Assigned to", "Zugewiesen an")]: u } },
      {
        key: u, provider: "identity", data: {
          [tr("Departamento", "Department", "Abteilung")]: deptName(dept), [tr("Horário", "Working hours", "Arbeitszeit")]: "08:00–17:00",
          [tr("Último evento de conta", "Last account event", "Letztes Kontoereignis")]: tr(`Password alterada pela própria a ${pwChange} (4723)`, `Password changed by the user on ${pwChange} (4723)`, `Kennwort vom Benutzer selbst geändert am ${pwChange} (4723)`),
        },
      },
      {
        key: tech, provider: "helpdesk", data: {
          "Ticket": `${ticket} (${hms(iso(plus(lastFail, 5 * MIN))).slice(0, 5)})`,
          [tr("Descrição", "Description", "Beschreibung")]: tr(
            `${u} bloqueada após mudar a password ontem. Identidade confirmada por telefone; conta desbloqueada e ${outlook ? "Outlook reconfigurado" : "unidade de rede remapeada"}.`,
            `${u} locked out after changing the password yesterday. Identity confirmed by phone; account unlocked and ${outlook ? "Outlook reconfigured" : "network drive remapped"}.`,
            `${u} nach der gestrigen Kennwortänderung gesperrt. Identität telefonisch bestätigt; Konto entsperrt und ${outlook ? "Outlook neu konfiguriert" : "Netzlaufwerk neu zugeordnet"}.`),
        },
      },
      { key: dc, provider: "asset_inventory", data: { [tr("Função", "Role", "Rolle")]: tr("Controlador de domínio", "Domain controller", "Domänencontroller"), [tr("Criticidade", "Criticality", "Kritikalität")]: tr("Crítica", "Critical", "Kritisch") } },
    ]),
    steps: {
      decision: decisionQ("close_fp", {
        escalate_doubt: fb(T_UNNEEDED(),
          tr(`A evidência explica o alerta (ticket ${ticket}, mudança de password, posto próprio). Escalar isto consome tempo do L2 e alimenta a fadiga de alertas.`, `The evidence explains the alert (ticket ${ticket}, password change, own workstation). Escalating this wastes L2 time and feeds alert fatigue.`, `Die Evidenz erklärt den Alarm (Ticket ${ticket}, Kennwortänderung, eigener Arbeitsplatz). Das zu eskalieren kostet L2-Zeit und fördert Alarmmüdigkeit.`),
          tr("'Na dúvida, escala' só se há dúvida real depois de usar a Intel.", "'When in doubt, escalate' only if there is real doubt after using the Intel.", "„Im Zweifel eskalieren“ nur, wenn nach der Nutzung der Intel echter Zweifel bleibt.")),
        escalate_tp: fb(T_NO_ATTACK(),
          tr("Origem legítima, uma única conta, causa documentada e desbloqueio verificado.", "Legitimate source, a single account, documented cause and verified unlock.", "Legitime Quelle, ein einziges Konto, dokumentierte Ursache und verifizierte Entsperrung."),
          tr("Um TP precisa de evidência concreta, não só do alerta.", "A TP needs concrete evidence, not just the alert.", "Ein TP braucht konkrete Evidenz, nicht nur den Alarm.")),
        close_fp: undefined,
      }),
      severity: severityQ("low", false, {
        critical: fb(tr("Sem evidência de compromisso", "No evidence of compromise", "Keine Evidenz für eine Kompromittierung"),
          tr(`Ser um ${dc} aumenta o impacto potencial, mas não há sucesso anómalo nem atividade suspeita.`, `Being a ${dc} raises the potential impact, but there is no anomalous success or suspicious activity.`, `Dass es ein ${dc} ist, erhöht die potenzielle Auswirkung, aber es gibt keinen auffälligen Erfolg und keine verdächtige Aktivität.`),
          tr("Criticidade do ativo ≠ severidade do incidente.", "Asset criticality ≠ incident severity.", "Kritikalität des Assets ≠ Schweregrad des Vorfalls.")),
      }, "high"),
      who: tapQ(Q_WHO(), [u], {
        [tech]: fb(tr("Essa é quem desbloqueou", "That is who unlocked it", "Das ist, wer entsperrt hat"),
          tr(`${tech} aparece no 4767 como SubjectUserName: é quem agiu, não a conta afetada.`, `${tech} appears in the 4767 as SubjectUserName: it is who acted, not the affected account.`, `${tech} erscheint im 4767 als SubjectUserName: Das ist, wer gehandelt hat, nicht das betroffene Konto.`),
          tr("No 4767, TargetUserName = conta afetada; SubjectUserName = quem agiu.", "In the 4767, TargetUserName = affected account; SubjectUserName = who acted.", "Im 4767 ist TargetUserName = betroffenes Konto; SubjectUserName = wer gehandelt hat.")),
        [other]: fb(T_NOISE(),
          tr(`${other} é outra utilizadora, sem relação com o alerta.`, `${other} is another user, unrelated to the alert.`, `${other} ist eine andere Benutzerin, ohne Bezug zum Alarm.`),
          tr(`Filtra pelo IP do alerta (${wsIp}).`, `Filter by the alert's IP (${wsIp}).`, `Filtere nach der IP des Alarms (${wsIp}).`)),
      }, fb(T_WRONG_ACC(),
        tr("A conta envolvida é a que gerou os 4625 do alerta.", "The account involved is the one that generated the alert's 4625s.", "Das beteiligte Konto ist das, das die 4625 des Alarms erzeugt hat."),
        tr("Lê o TargetUserName dos 4625.", "Read the TargetUserName of the 4625s.", "Lies den TargetUserName der 4625."))),
      when: tapQ(tr("Toca no timestamp em que a atividade começou (Quando).", "Tap the timestamp when the activity started (When).", "Tippe auf den Zeitstempel, an dem die Aktivität begann (Wann)."), [firstTs], {
        [iso(alertMs)]: fb(T_ALERT_TIME(),
          tr("O alerta é gerado depois de acumular falhas.", "The alert is generated after accumulating failures.", "Der Alarm wird nach mehreren Fehlversuchen erzeugt."),
          tr("Procura o primeiro 4625 da conta.", "Look for the account's first 4625.", "Suche das erste 4625 des Kontos.")),
        [iso(plus(lastFail, 1))]: fb(tr("Esse é o bloqueio", "That is the lockout", "Das ist die Sperrung"),
          tr("O 4740 é a consequência das falhas, não o início.", "The 4740 is the consequence of the failures, not the start.", "Das 4740 ist die Folge der Fehlversuche, nicht der Beginn."),
          tr("Recua até ao primeiro 4625.", "Go back to the first 4625.", "Gehe zurück zum ersten 4625.")),
      }, fb(T_WRONG_TS(),
        tr(`O início é o primeiro 4625 de ${u}.`, `The start is ${u}'s first 4625.`, `Der Beginn ist das erste 4625 von ${u}.`),
        tr("Ordena por tempo e filtra pela conta.", "Sort by time and filter by the account.", "Sortiere nach Zeit und filtere nach dem Konto."))),
      where: tapQ(Q_WHERE_DST(), [dc, wsIp], {
        [otherIp]: fb(tr("IP errado", "Wrong IP", "Falsche IP"),
          tr(`${otherIp} é o posto de ${other}.`, `${otherIp} is ${other}'s workstation.`, `${otherIp} ist der Arbeitsplatz von ${other}.`),
          tr(`Usa o IpAddress dos 4625 de ${u}.`, `Use the IpAddress of ${u}'s 4625s.`, `Nutze die IpAddress der 4625 von ${u}.`)),
      }, fb(T_WRONG_LOC(),
        tr(`Destino = ${dc}; origem = ${wsIp} (${ws}).`, `Destination = ${dc}; source = ${wsIp} (${ws}).`, `Ziel = ${dc}; Quelle = ${wsIp} (${ws}).`),
        HOW_WHERE())),
      what: choiceQ(Q_WHAT(),
        tr(`Bloqueio de conta por password antiga em cache (${cause}) após mudança de password`, `Account lockout from an old cached password (${cause}) after a password change`, `Kontosperrung durch ein altes zwischengespeichertes Kennwort (${cause}) nach einer Kennwortänderung`), [
        {
          label: tr("Brute force a partir de uma máquina interna comprometida", "Brute force from a compromised internal machine", "Brute Force von einem kompromittierten internen Rechner"),
          fb: fb(tr("Hipótese válida, mas a evidência contradiz-a", "A valid hypothesis, but the evidence contradicts it", "Eine gültige Hypothese, aber die Evidenz widerspricht ihr"),
            tr(`Um atacante tentaria várias contas ou muitas passwords depressa. Aqui: 1 conta, intervalos regulares de ~${every} s (típico de uma app com password em cache), no posto da própria utilizadora, um dia após mudar a password.`, `An attacker would try several accounts or many passwords quickly. Here: 1 account, regular intervals of ~${every} s (typical of an app with a cached password), from the user's own workstation, a day after changing the password.`, `Ein Angreifer würde mehrere Konten oder viele Kennwörter schnell testen. Hier: 1 Konto, regelmäßige Abstände von ~${every} s (typisch für eine App mit zwischengespeichertem Kennwort), vom eigenen Arbeitsplatz der Benutzerin, einen Tag nach der Kennwortänderung.`),
            tr("Verifica o padrão temporal e o histórico da conta.", "Check the timing pattern and the account history.", "Prüfe das zeitliche Muster und die Kontohistorie.")),
        },
        {
          label: "Password spraying",
          fb: fb(tr("Spraying envolve muitas contas", "Spraying involves many accounts", "Spraying betrifft viele Konten"),
            tr("Spraying = 1 password contra muitas contas. Aqui há uma só conta.", "Spraying = 1 password against many accounts. Here there is a single account.", "Spraying = 1 Kennwort gegen viele Konten. Hier gibt es nur ein Konto."),
            tr("Conta os TargetUserName distintos com falhas.", "Count the distinct TargetUserNames with failures.", "Zähle die verschiedenen TargetUserName mit Fehlversuchen.")),
        },
      ], r),
      why: choiceQ(tr("Porque é que isto É normal (benigno)?", "Why IS this normal (benign)?", "Warum IST das normal (harmlos)?"),
        tr("Uma só conta, a partir do posto atribuído à própria utilizadora, em horário de trabalho, um dia após mudar a password; desbloqueio feito pelo helpdesk com ticket e identidade verificada",
          "A single account, from the user's assigned workstation, during working hours, a day after changing the password; unlock done by the helpdesk with a ticket and verified identity",
          "Ein einziges Konto, vom zugewiesenen Arbeitsplatz der Benutzerin, in der Arbeitszeit, einen Tag nach der Kennwortänderung; Entsperrung durch den Helpdesk mit Ticket und verifizierter Identität"), [
        {
          label: tr("Porque o IP é interno", "Because the IP is internal", "Weil die IP intern ist"),
          fb: fb(tr("Conclusão certa, raciocínio perigoso", "Right conclusion, dangerous reasoning", "Richtige Schlussfolgerung, gefährliche Begründung"),
            tr("IPs internos não são confiáveis por defeito — o movimento lateral vem de máquinas internas comprometidas.", "Internal IPs are not trusted by default — lateral movement comes from compromised internal machines.", "Interne IPs sind nicht standardmäßig vertrauenswürdig — laterale Bewegung kommt von kompromittierten internen Rechnern."),
            tr("Liga o IP ao dono (inventário) e o comportamento ao contexto (identidade, helpdesk).", "Link the IP to its owner (inventory) and the behaviour to the context (identity, helpdesk).", "Verknüpfe die IP mit ihrem Besitzer (Inventar) und das Verhalten mit dem Kontext (Identität, Helpdesk).")),
        },
        {
          label: tr("Porque foram poucas falhas", "Because there were few failures", "Weil es nur wenige Fehlversuche gab"), points: 3,
          fb: fb(tr("Fraco sozinho", "Weak on its own", "Allein schwach"),
            tr("Ataques lentos ('low and slow') também geram poucas falhas.", "Slow ('low and slow') attacks also generate few failures.", "Langsame („Low and Slow“) Angriffe erzeugen ebenfalls wenige Fehlversuche."),
            tr("Combina volume com origem, horário e histórico da conta.", "Combine volume with source, time and account history.", "Kombiniere das Volumen mit Quelle, Zeit und Kontohistorie.")),
        },
      ], r),
      iocs: tapQ(Q_IOCS_NONE(), [], {
        [wsIp]: fb(T_NOT_IOC(),
          tr("É o posto da própria utilizadora, inventariado.", "It is the user's own workstation, inventoried.", "Es ist der eigene Arbeitsplatz der Benutzerin, inventarisiert."),
          tr("IOCs só existem quando há atividade maliciosa confirmada.", "IOCs only exist when there is confirmed malicious activity.", "IOCs gibt es nur bei bestätigter bösartiger Aktivität.")),
        [ws]: fb(T_NOT_IOC(),
          tr("Ativo legítimo da empresa.", "A legitimate company asset.", "Legitimes Unternehmens-Asset."),
          tr("Num FP, a lista de IOCs fica vazia.", "In an FP, the IOC list stays empty.", "Bei einem FP bleibt die IOC-Liste leer.")),
      }, fb(T_NO_IOC_FP(),
        tr("Sem atividade maliciosa não há indicadores de compromisso.", "Without malicious activity there are no indicators of compromise.", "Ohne bösartige Aktivität gibt es keine Kompromittierungsindikatoren."),
        tr("Confirma a classificação antes de extrair IOCs.", "Confirm the classification before extracting IOCs.", "Bestätige die Klassifizierung, bevor du IOCs extrahierst."))),
    },
    hints: {
      decision: [
        tr("Antes de decidir, consulta a Intel sobre a conta.", "Before deciding, check the Intel on the account.", "Prüfe vor der Entscheidung die Intel zum Konto."),
        tr(`Consulta ${u} e ${tech}.`, `Look up ${u} and ${tech}.`, `Schlage ${u} und ${tech} nach.`),
        tr("Password alterada ontem + ticket do helpdesk explicam o alerta.", "Password changed yesterday + helpdesk ticket explain the alert.", "Gestern geändertes Kennwort + Helpdesk-Ticket erklären den Alarm."),
      ],
      who: [tr("É a conta dos 4625 — não quem a desbloqueou.", "It's the account in the 4625s — not who unlocked it.", "Es ist das Konto der 4625 — nicht, wer es entsperrt hat.")],
      when: [tr("Recua até ao primeiro 4625 da conta.", "Go back to the account's first 4625.", "Gehe zurück zum ersten 4625 des Kontos.")],
      where: [tr("Destino = agente; origem = IpAddress dos 4625.", "Destination = agent; source = IpAddress of the 4625s.", "Ziel = Agent; Quelle = IpAddress der 4625.")],
      iocs: [tr("Se o caso é benigno, há IOCs?", "If the case is benign, are there IOCs?", "Wenn der Fall harmlos ist, gibt es dann IOCs?")],
    },
    keyEvidence: [
      { kind: "event", ref: lock.id, label: tr("4740 — bloqueio da conta", "4740 — account lockout", "4740 — Kontosperrung") },
      { kind: "event", ref: unl.id, label: tr(`4767 — desbloqueio por ${tech}`, `4767 — unlock by ${tech}`, `4767 — Entsperrung durch ${tech}`) },
      { kind: "lookup", ref: u, label: tr(`Histórico da conta ${u} (mudança de password)`, `History of the account ${u} (password change)`, `Historie des Kontos ${u} (Kennwortänderung)`) },
      { kind: "lookup", ref: tech, label: tr(`Ticket ${ticket} do helpdesk`, `Helpdesk ticket ${ticket}`, `Helpdesk-Ticket ${ticket}`) },
    ],
    queries: queriesFor({ user: u, eventIds: [4625, 4740, 4767], host: dc }),
    debrief: tr(
      `${u} mudou a password a ${pwChange}. Na manhã seguinte, ${cause} no ${ws} continuou a usar a password antiga a cada ~${every} s até bloquear a conta (${threshold} falhas). O helpdesk confirmou a identidade e resolveu (${ticket}). Fecha como FP e documenta. Tuning possível: baixar a severidade quando há 4723 da mesma conta nas últimas 24 h e a origem é o posto atribuído.`,
      `${u} changed the password on ${pwChange}. The next morning, ${cause} on ${ws} kept using the old password every ~${every} s until the account locked out (${threshold} failures). The helpdesk confirmed the identity and fixed it (${ticket}). Close as FP and document it. Possible tuning: lower the severity when there is a 4723 for the same account in the last 24 h and the source is the assigned workstation.`,
      `${u} hat das Kennwort am ${pwChange} geändert. Am nächsten Morgen verwendete ${cause} auf ${ws} alle ~${every} s weiter das alte Kennwort, bis das Konto gesperrt wurde (${threshold} Fehlversuche). Der Helpdesk bestätigte die Identität und löste es (${ticket}). Als FP schließen und dokumentieren. Mögliches Tuning: den Schweregrad senken, wenn es in den letzten 24 h ein 4723 desselben Kontos gibt und die Quelle der zugewiesene Arbeitsplatz ist.`),
  };
};

// =====================================================================
// F3 — Password spraying com sucesso (TP)
// =====================================================================
const spraySuccess: Gen = (r, cid, o) => {
  const day = baseDay(r);
  const host = "SRV-RDS01";
  const hostIp = intIp(r, 1);
  const ip = extIp(r);
  const n = r.int(8, 13);
  const accounts = users(r, n);
  const victim = r.pick(accounts.slice(2, -2));
  const country = r.pick(COUNTRIES_BAD);
  const aws = r.pick(ATTACKER_WS);
  const step = r.int(15, 45);

  const start = at(day, r.pick([2, 3, 4, 13, 14]), r.int(0, 20), r.int(0, 59));
  const log = new EventLog();
  const failed: string[] = [];
  let t = start;
  const firstEvs: string[] = [];
  for (const a of accounts) {
    if (a === victim) { t = plus(t, step); continue; }
    const e = log.fail(t, { user: a, ip, ws: aws, sub: "0xC000006A" });
    firstEvs.push(e.ts); failed.push(a);
    t = plus(t, step + r.int(-5, 5));
  }
  const sprayEnd = t;
  const alertMs = plus(start, step * Math.min(6, n - 1));
  const success = plus(sprayEnd, (o.focus === "when" ? r.int(10, 16) : r.int(3, 9)) * MIN);
  const succ = log.success(success, { user: victim, ip, ws: host, logonType: "10" });
  const svc = svcAccount(r);
  noiseLogon(log, r, plus(start, r.int(1, 4) * MIN), svc, intIp(r, 1), "SRV-APP02");
  const events = log.sorted();
  const firstTs = iso(start);
  const succTs = iso(success);
  const decoys = r.sample(failed, 3);

  return {
    id: cid, family: "l1-spray-success", level: 1,
    title: tr(`Falhas de logon em ${host}`, `Logon failures on ${host}`, `Anmeldefehler auf ${host}`), category: "auth",
    mitre: { tactic: "Credential Access", technique_id: "T1110.003", technique_name: "Brute Force: Password Spraying" },
    alert: {
      ...RULE_FAIL, severity: "high", ts: iso(alertMs), agent: host,
      fields: { "agent.ip": hostIp, "data.win.eventdata.ipAddress": ip, "data.win.system.eventID": "4625", "rule.firedtimes": String(Math.min(6, n - 1)) },
    },
    events,
    enrichment: enr([
      {
        key: ip, provider: "threat_intel", data: {
          [repKey()]: tr("Maliciosa", "Malicious", "Bösartig"), [tr("Deteções", "Detections", "Erkennungen")]: `${r.int(6, 18)}/94`,
          [tr("País", "Country", "Land")]: country, "ASN": tr("Fornecedor de hosting / VPS", "Hosting / VPS provider", "Hosting-/VPS-Anbieter"),
          "Tags": "password-spray, credential-access", [tr("Nota", "Note", "Hinweis")]: tr("Dados simulados", "Simulated data", "Simulierte Daten"),
        },
      },
      {
        key: host, provider: "asset_inventory", data: {
          [tr("Função", "Role", "Rolle")]: tr("Servidor de ambiente de trabalho remoto (RDS)", "Remote Desktop server (RDS)", "Remotedesktop-Server (RDS)"),
          [tr("Exposição", "Exposure", "Exposition")]: tr("Publicado na Internet para teletrabalho", "Published to the Internet for remote work", "Für Homeoffice im Internet veröffentlicht"),
          [tr("Criticidade", "Criticality", "Kritikalität")]: tr("Alta", "High", "Hoch"),
        },
      },
      {
        key: victim, provider: "identity", data: {
          [tr("Departamento", "Department", "Abteilung")]: deptName(r.pick(DEPARTMENTS)), [tr("Horário", "Working hours", "Arbeitszeit")]: "08:00–17:00",
          [tr("Teletrabalho", "Remote work", "Homeoffice")]: tr("Autorizado", "Authorised", "Genehmigt"), "MFA": tr("Não configurado", "Not configured", "Nicht eingerichtet"),
          [tr("Última mudança de password", "Last password change", "Letzte Kennwortänderung")]: tr("há 14 meses", "14 months ago", "vor 14 Monaten"),
        },
      },
    ]),
    steps: {
      decision: decisionQ("escalate_tp", {
        escalate_doubt: fb(T_ENOUGH(),
          tr(`${victim} foi a única conta que NÃO falhou e logo a seguir entrou por RDP a partir do mesmo IP malicioso. É um compromisso confirmado.`, `${victim} was the only account that did NOT fail and right after logged in via RDP from the same malicious IP. It is a confirmed compromise.`, `${victim} war das einzige Konto, das NICHT fehlschlug und sich gleich danach per RDP von derselben bösartigen IP anmeldete. Das ist eine bestätigte Kompromittierung.`),
          tr("Compara a lista de contas com falhas com a conta do 4624.", "Compare the list of accounts with failures to the 4624 account.", "Vergleiche die Liste der Konten mit Fehlversuchen mit dem Konto des 4624.")),
        close_fp: fb(T_MISSED(),
          tr(`Um IP malicioso testou ${n} contas e conseguiu entrar como ${victim}.`, `A malicious IP tested ${n} accounts and managed to get in as ${victim}.`, `Eine bösartige IP testete ${n} Konten und konnte sich als ${victim} anmelden.`),
          tr("Depois de um spraying, procura sempre um 4624 do mesmo IP.", "After a spraying, always look for a 4624 from the same IP.", "Suche nach einem Spraying immer ein 4624 derselben IP.")),
        escalate_tp: undefined,
      }),
      severity: severityQ("high", true, {
        critical: fb(tr("Sobrestimaste ligeiramente", "You slightly overestimated", "Leicht überschätzt"),
          tr("Compromisso confirmado, mas ainda sem atividade pós-logon (reconhecimento, privilégios). 'High' e escala já.", "Confirmed compromise, but no post-logon activity yet (reconnaissance, privileges). 'High' and escalate now.", "Bestätigte Kompromittierung, aber noch keine Aktivität nach der Anmeldung (Aufklärung, Rechte). „High“ und sofort eskalieren."),
          tr("Critical reserva-se para impacto em curso: privilégios, movimento lateral, dados.", "Critical is reserved for ongoing impact: privileges, lateral movement, data.", "Critical ist für laufende Auswirkungen reserviert: Rechte, laterale Bewegung, Daten.")),
      }, "high"),
      who: tapQ(Q_WHO_INC(), [victim],
        Object.fromEntries(decoys.map(d => [d, fb(tr("Conta alvo sem sucesso", "Targeted account without success", "Angegriffenes Konto ohne Erfolg"),
          tr(`${d} só tem um 4625 — foi testada, mas o atacante não entrou com ela.`, `${d} only has a 4625 — it was tested, but the attacker did not get in with it.`, `${d} hat nur ein 4625 — es wurde getestet, aber der Angreifer kam damit nicht herein.`),
          tr("A conta comprometida é a que aparece no 4624.", "The compromised account is the one in the 4624.", "Das kompromittierte Konto ist das im 4624."))])),
        fb(T_WRONG_ACC(), tr("Procura o 4624 do IP atacante.", "Look for the attacker IP's 4624.", "Suche das 4624 der Angreifer-IP."), tr(`Filtra por ${ip}.`, `Filter by ${ip}.`, `Filtere nach ${ip}.`))),
      when: tapQ(tr("Toca no timestamp em que o ataque começou (Quando).", "Tap the timestamp when the attack started (When).", "Tippe auf den Zeitstempel, an dem der Angriff begann (Wann)."), [firstTs], {
        [iso(alertMs)]: fb(T_ALERT_TIME(),
          tr("O alerta só disparou depois de várias falhas.", "The alert only fired after several failures.", "Der Alarm löste erst nach mehreren Fehlversuchen aus."),
          tr("Recua até ao primeiro 4625 do IP.", "Go back to the IP's first 4625.", "Gehe zurück zum ersten 4625 der IP.")),
        [succTs]: fb(tr("Esse é o compromisso", "That is the compromise", "Das ist die Kompromittierung"),
          tr("Marco importante, mas o ataque começou antes.", "An important milestone, but the attack started earlier.", "Ein wichtiger Meilenstein, aber der Angriff begann früher."),
          tr("Procura o primeiro evento do IP.", "Look for the IP's first event.", "Suche das erste Ereignis der IP.")),
      }, fb(T_WRONG_TS(),
        tr("O início é o primeiro 4625 do IP atacante.", "The start is the attacker IP's first 4625.", "Der Beginn ist das erste 4625 der Angreifer-IP."),
        H_ORDER_TIME())),
      where: tapQ(Q_WHERE(), [host, ip], {
        [hostIp]: fb(T_SRV_IP(),
          tr("agent.ip é o destino, não a origem.", "agent.ip is the destination, not the source.", "agent.ip ist das Ziel, nicht die Quelle."),
          tr("A origem está em IpAddress.", "The source is in IpAddress.", "Die Quelle steht in IpAddress.")),
      }, fb(T_WRONG_LOC(), tr("Destino e origem.", "Destination and source.", "Ziel und Quelle."), HOW_WHERE())),
      what: choiceQ(Q_WHAT(),
        tr("Password spraying (1 tentativa por conta, muitas contas) com sucesso numa conta", "Password spraying (1 attempt per account, many accounts) with success on one account", "Password-Spraying (1 Versuch pro Konto, viele Konten) mit Erfolg bei einem Konto"), [
        {
          label: tr("Brute force contra uma única conta", "Brute force against a single account", "Brute Force gegen ein einzelnes Konto"),
          fb: fb(tr("O padrão é o inverso", "The pattern is the opposite", "Das Muster ist das Gegenteil"),
            tr(`Há ${n - 1} contas diferentes com 1 tentativa cada. Brute force = muitas tentativas na MESMA conta.`, `There are ${n - 1} different accounts with 1 attempt each. Brute force = many attempts on the SAME account.`, `Es gibt ${n - 1} verschiedene Konten mit je 1 Versuch. Brute Force = viele Versuche auf DASSELBE Konto.`),
            tr("Conta os TargetUserName distintos.", "Count the distinct TargetUserNames.", "Zähle die verschiedenen TargetUserName.")),
        },
        {
          label: tr("Tentativa de password spraying sem sucesso", "Unsuccessful password-spraying attempt", "Erfolgloser Password-Spraying-Versuch"),
          fb: fb(T_IGNORED_SUCCESS(),
            tr(`Às ${hms(succTs)} há um 4624 de ${victim} a partir de ${ip}.`, `At ${hms(succTs)} there is a 4624 for ${victim} from ${ip}.`, `Um ${hms(succTs)} gibt es ein 4624 für ${victim} von ${ip}.`),
            tr("Procura sempre um 4624 do IP atacante.", "Always look for a 4624 from the attacker IP.", "Suche immer ein 4624 der Angreifer-IP.")),
        },
        {
          label: tr("Vários utilizadores enganaram-se na password", "Several users mistyped their password", "Mehrere Benutzer haben sich beim Kennwort vertippt"),
          fb: fb(T_FACTS(),
            tr("Todas as falhas vêm do mesmo IP externo malicioso, com segundos de intervalo.", "All the failures come from the same malicious external IP, seconds apart.", "Alle Fehlversuche stammen von derselben bösartigen externen IP im Sekundenabstand."),
            tr("Verifica a origem das falhas.", "Check the source of the failures.", "Prüfe die Quelle der Fehlversuche.")),
        },
      ], r),
      why: choiceQ(Q_NOT_NORMAL(),
        tr("Uma tentativa por conta em muitas contas, a partir do mesmo IP externo malicioso, e a seguir um 4624 RDP de uma conta que não falhou",
          "One attempt per account across many accounts, from the same malicious external IP, followed by a 4624 RDP for an account that did not fail",
          "Ein Versuch pro Konto bei vielen Konten, von derselben bösartigen externen IP, gefolgt von einem 4624-RDP für ein Konto, das nicht fehlschlug"), [
        {
          label: tr("Porque houve muitas falhas", "Because there were many failures", "Weil es viele Fehlversuche gab"), points: 5,
          fb: fb(T_INSUFF(),
            tr("O que decide é o padrão (muitas contas, 1 tentativa) e o sucesso final.", "What decides it is the pattern (many accounts, 1 attempt) and the final success.", "Entscheidend sind das Muster (viele Konten, 1 Versuch) und der abschließende Erfolg."),
            tr("Analisa o padrão por conta.", "Analyse the pattern per account.", "Analysiere das Muster pro Konto.")),
        },
        {
          label: tr(`Porque ${victim} fez login`, `Because ${victim} logged in`, `Weil ${victim} sich angemeldet hat`),
          fb: fb(tr("Um login sozinho é normal", "A login on its own is normal", "Eine Anmeldung allein ist normal"),
            tr(`${victim} tem teletrabalho autorizado. O que torna isto malicioso é ter vindo do IP do spraying.`, `${victim} has authorised remote work. What makes this malicious is that it came from the spraying IP.`, `${victim} hat genehmigtes Homeoffice. Bösartig wird es dadurch, dass die Anmeldung von der Spraying-IP kam.`),
            tr("Liga o 4624 à origem das falhas.", "Link the 4624 to the source of the failures.", "Verknüpfe das 4624 mit der Quelle der Fehlversuche.")),
        },
      ], r),
      iocs: tapQ(Q_IOCS(), [ip], {
        [victim]: fb(T_VICTIM_NOT_IOC(), tr("É a vítima.", "It is the victim.", "Es ist das Opfer."), tr("IOCs são artefactos do atacante.", "IOCs are attacker artefacts.", "IOCs sind Artefakte des Angreifers.")),
        [host]: fb(T_ASSET_NOT_IOC(), tr("É o teu servidor.", "It is your server.", "Es ist dein Server."), tr("IOCs: IPs, domínios, hashes do atacante.", "IOCs: the attacker's IPs, domains, hashes.", "IOCs: IPs, Domains, Hashes des Angreifers.")),
      }, fb(T_BAD_IOC(),
        tr("O artefacto do atacante é o IP de origem.", "The attacker's artefact is the source IP.", "Das Artefakt des Angreifers ist die Quell-IP."),
        tr("Consulta a Intel.", "Check the Intel.", "Prüfe die Intel."))),
    },
    hints: {
      decision: [
        tr("Que conta NÃO aparece nas falhas?", "Which account does NOT appear in the failures?", "Welches Konto taucht NICHT in den Fehlversuchen auf?"),
        tr(`Procura um 4624 de ${ip}.`, `Look for a 4624 from ${ip}.`, `Suche ein 4624 von ${ip}.`),
        tr(`${victim} não falhou e entrou às ${hms(succTs)}.`, `${victim} did not fail and got in at ${hms(succTs)}.`, `${victim} schlug nicht fehl und kam um ${hms(succTs)} herein.`),
      ],
      who: [tr("A vítima é a conta cuja password estava certa — não falhou.", "The victim is the account whose password was right — it did not fail.", "Das Opfer ist das Konto, dessen Kennwort stimmte — es schlug nicht fehl.")],
      when: [tr("Recua até ao primeiro 4625 do IP.", "Go back to the IP's first 4625.", "Gehe zurück zum ersten 4625 der IP.")],
      where: [HOW_WHERE_FULL()],
      iocs: [tr("Só o artefacto do atacante.", "Only the attacker's artefact.", "Nur das Artefakt des Angreifers.")],
    },
    keyEvidence: [
      { kind: "event", ref: succ.id, label: tr(`4624 RDP de ${victim} às ${hms(succTs)}`, `4624 RDP for ${victim} at ${hms(succTs)}`, `4624 RDP für ${victim} um ${hms(succTs)}`) },
      { kind: "lookup", ref: ip, label: tr(`Reputação do IP ${ip}`, `Reputation of the IP ${ip}`, `Reputation der IP ${ip}`) },
    ],
    queries: queriesFor({ ip, eventIds: [4625, 4624], host }),
    debrief: tr(
      `${ip} testou uma password comum em ${n} contas, com ~${step} s entre tentativas — password spraying, desenhado para não bloquear contas. ${victim} usava essa password (sem mudança há 14 meses, sem MFA) e o atacante entrou por RDP às ${hms(succTs)}. Ação do L2: forçar reset de ${victim}, terminar a sessão, bloquear o IP e ativar MFA no RDS.`,
      `${ip} tried a common password on ${n} accounts, ~${step} s between attempts — password spraying, designed to avoid locking accounts. ${victim} used that password (unchanged for 14 months, no MFA) and the attacker got in via RDP at ${hms(succTs)}. L2 action: force a reset for ${victim}, terminate the session, block the IP and enable MFA on the RDS.`,
      `${ip} testete ein häufiges Kennwort bei ${n} Konten, mit ~${step} s zwischen den Versuchen — Password-Spraying, darauf ausgelegt, keine Konten zu sperren. ${victim} nutzte dieses Kennwort (seit 14 Monaten unverändert, ohne MFA) und der Angreifer kam um ${hms(succTs)} per RDP herein. L2-Maßnahme: Zurücksetzen von ${victim} erzwingen, die Sitzung beenden, die IP blockieren und MFA am RDS aktivieren.`),
  };
};

// =====================================================================
// F4 — Conta de serviço com password expirada (FP)
// =====================================================================
const svcExpired: Gen = (r, cid, o) => {
  const day = baseDay(r);
  const dc = r.pick(DCS);
  const app = r.pick(SERVERS.filter(s => s.host === "SRV-APP02" || s.host === "SRV-SQL01"));
  const appIp = intIp(r, 1);
  const svc = svcAccount(r);
  const expired = r.chance(0.5);
  const sub = expired ? "0xC0000071" : "0xC000006A";
  const every = r.pick([5, 10]) * MIN;
  const job = r.pick([
    tr("Exportação ERP", "ERP export", "ERP-Export"),
    tr("Sincronização de relatórios", "Report sync", "Berichtssynchronisierung"),
    tr("Cópia de faturas", "Invoice copy", "Rechnungskopie"),
    tr("Importação de stock", "Stock import", "Bestandsimport"),
  ]);
  const change = `CHG-${r.int(1000, 9999)}`;
  const other = user(r);
  const otherIp = intIp(r, 4);

  const first = at(day, r.int(9, 15), r.int(0, 9) * 5);
  const k = 30 * MIN / every; // falhas visíveis na janela
  const alertMs = plus(first, every * 2 + 3);
  const log = new EventLog();
  log.fail(first, {
    user: svc, ip: appIp, ws: app.host, sub,
    summary: tr(`Logon falhado — ${svc} (+${k - 2} eventos idênticos a cada ${every / MIN} min)`, `Failed logon — ${svc} (+${k - 2} identical events every ${every / MIN} min)`, `Anmeldung fehlgeschlagen — ${svc} (+${k - 2} identische Ereignisse alle ${every / MIN} Min.)`),
  });
  log.fail(plus(first, every * (k - 1)), { user: svc, ip: appIp, ws: app.host, sub, summary: tr(`Logon falhado — ${svc}`, `Failed logon — ${svc}`, `Anmeldung fehlgeschlagen — ${svc}`) });
  noiseLogon(log, r, plus(first, r.int(1, 8) * MIN), other, otherIp, workstation(r, r.pick(DEPARTMENTS)));
  if (o.focus === "where" || r.chance(0.5)) noiseUpdate(log, plus(first, r.int(10, 20) * MIN), app.host);
  const events = log.sorted();
  const firstTs = iso(first);
  const expDate = new Date(day - 86400000 * r.int(0, 2));
  const expDay = expDate.getUTCDate();
  const mins = every / MIN;

  return {
    id: cid, family: "l1-svc-expired", level: 1,
    title: tr(`Falhas de logon em ${dc}`, `Logon failures on ${dc}`, `Anmeldefehler auf ${dc}`), category: "auth",
    alert: {
      ...RULE_FAIL, severity: "high", ts: iso(alertMs), agent: dc,
      fields: { "agent.ip": "10.0.0.10", "data.win.eventdata.ipAddress": appIp, "data.win.system.eventID": "4625", "rule.firedtimes": "3" },
    },
    events,
    enrichment: enr([
      {
        key: appIp, provider: "asset_inventory", data: {
          "Host": app.host, [tr("Função", "Role", "Rolle")]: app.role,
          [tr("Tarefa agendada", "Scheduled task", "Geplante Aufgabe")]: tr(`'${job}' a cada ${mins} min com a conta ${svc}`, `'${job}' every ${mins} min with the account ${svc}`, `'${job}' alle ${mins} Min. mit dem Konto ${svc}`),
        },
      },
      {
        key: svc, provider: "identity", data: expired
          ? {
            [tr("Tipo", "Type", "Typ")]: tr("Conta de serviço", "Service account", "Dienstkonto"),
            [tr("Estado da password", "Password status", "Kennwortstatus")]: tr(`Expirou a ${expDay}/11 (política de 90 dias)`, `Expired on ${expDay}/11 (90-day policy)`, `Abgelaufen am ${expDay}.11. (90-Tage-Richtlinie)`),
            [tr("Dono", "Owner", "Eigentümer")]: tr("Equipa de sistemas", "Systems team", "Systemteam"),
          }
          : {
            [tr("Tipo", "Type", "Typ")]: tr("Conta de serviço", "Service account", "Dienstkonto"),
            [tr("Estado da password", "Password status", "Kennwortstatus")]: tr(`Rodada ontem pelo IT (${change})`, `Rotated yesterday by IT (${change})`, `Gestern von der IT rotiert (${change})`),
            [tr("Dono", "Owner", "Eigentümer")]: tr("Equipa de sistemas", "Systems team", "Systemteam"),
          },
      },
      ...(expired ? [] : [{
        key: change, provider: "helpdesk", data: {
          [tr("Pedido", "Request", "Anfrage")]: change,
          [tr("Descrição", "Description", "Beschreibung")]: tr(
            `Rotação trimestral da password de ${svc}. Pendente: atualizar a credencial na tarefa '${job}' em ${app.host}.`,
            `Quarterly password rotation for ${svc}. Pending: update the credential in the task '${job}' on ${app.host}.`,
            `Vierteljährliche Kennwortrotation für ${svc}. Ausstehend: Anmeldedaten in der Aufgabe '${job}' auf ${app.host} aktualisieren.`),
        },
      }]),
    ]),
    steps: {
      decision: decisionQ("close_fp", {
        escalate_doubt: fb(T_UNNEEDED(),
          tr(`A causa está documentada (${expired ? "password expirada" : `rotação ${change}`}). O certo é fechar como FP e avisar a equipa de sistemas.`, `The cause is documented (${expired ? "expired password" : `rotation ${change}`}). The right move is to close as FP and notify the systems team.`, `Die Ursache ist dokumentiert (${expired ? "abgelaufenes Kennwort" : `Rotation ${change}`}). Richtig ist, als FP zu schließen und das Systemteam zu informieren.`),
          H_INTEL_BEFORE()),
        escalate_tp: fb(tr("Não há ataque", "There is no attack", "Es gibt keinen Angriff"),
          tr("Uma só conta, uma só origem (o servidor dono da tarefa), intervalos exatos e nenhum sucesso anómalo.", "A single account, a single source (the server that owns the task), exact intervals and no anomalous success.", "Ein einziges Konto, eine einzige Quelle (der Server, dem die Aufgabe gehört), exakte Abstände und kein auffälliger Erfolg."),
          tr("Um TP precisa de evidência maliciosa.", "A TP needs malicious evidence.", "Ein TP braucht bösartige Evidenz.")),
        close_fp: undefined,
      }),
      severity: severityQ("low", false, {}, "high"),
      who: tapQ(Q_WHO(), [svc], {
        [other]: fb(T_NOISE(),
          tr(`${other} teve um logon normal, sem relação.`, `${other} had a normal logon, unrelated.`, `${other} hatte eine normale Anmeldung, ohne Bezug.`),
          tr(`Filtra pelo IP ${appIp}.`, `Filter by the IP ${appIp}.`, `Filtere nach der IP ${appIp}.`)),
      }, fb(T_WRONG_ACC(), tr("É a conta dos 4625.", "It's the account in the 4625s.", "Es ist das Konto der 4625."), tr("Lê o TargetUserName.", "Read the TargetUserName.", "Lies den TargetUserName."))),
      when: tapQ(tr("Toca no timestamp do início (Quando).", "Tap the start timestamp (When).", "Tippe auf den Zeitstempel des Beginns (Wann)."), [firstTs], {
        [iso(alertMs)]: fb(T_ALERT_TIME(),
          tr("As falhas começaram antes.", "The failures started earlier.", "Die Fehlversuche begannen früher."),
          tr("Procura o primeiro 4625.", "Look for the first 4625.", "Suche das erste 4625.")),
      }, fb(T_WRONG_TS(),
        tr("O início é o primeiro 4625 da conta.", "The start is the account's first 4625.", "Der Beginn ist das erste 4625 des Kontos."),
        H_ORDER_TIME())),
      where: tapQ(Q_WHERE_DST(), [dc, appIp], {
        [otherIp]: fb(tr("IP errado", "Wrong IP", "Falsche IP"),
          tr(`${otherIp} é de ${other}.`, `${otherIp} belongs to ${other}.`, `${otherIp} gehört ${other}.`),
          tr(`Usa o IpAddress dos 4625 de ${svc}.`, `Use the IpAddress of ${svc}'s 4625s.`, `Nutze die IpAddress der 4625 von ${svc}.`)),
      }, fb(tr("Localização errada", "Wrong location", "Falscher Ort"),
        tr(`Destino = ${dc}; origem = ${appIp} (${app.host}).`, `Destination = ${dc}; source = ${appIp} (${app.host}).`, `Ziel = ${dc}; Quelle = ${appIp} (${app.host}).`),
        HOW_WHERE())),
      what: choiceQ(Q_WHAT(),
        tr(`Conta de serviço com password ${expired ? "expirada" : "rodada"} a falhar numa tarefa agendada`, `Service account with a${expired ? "n expired" : " rotated"} password failing in a scheduled task`, `Dienstkonto mit ${expired ? "abgelaufenem" : "rotiertem"} Kennwort schlägt in einer geplanten Aufgabe fehl`), [
        {
          label: tr("Brute force contra uma conta de serviço", "Brute force against a service account", "Brute Force gegen ein Dienstkonto"),
          fb: fb(tr("O padrão não é de ataque", "The pattern is not that of an attack", "Das Muster ist kein Angriffsmuster"),
            tr(`As falhas têm intervalos EXATOS de ${mins} min, vêm sempre do servidor que corre a tarefa e ${expired ? "o SubStatus 0xC0000071 indica password expirada" : "a password foi rodada ontem"}.`, `The failures have EXACT ${mins}-min intervals, always come from the server that runs the task and ${expired ? "the SubStatus 0xC0000071 indicates an expired password" : "the password was rotated yesterday"}.`, `Die Fehlversuche haben EXAKTE Abstände von ${mins} Min., kommen immer vom Server, der die Aufgabe ausführt, und ${expired ? "der SubStatus 0xC0000071 zeigt ein abgelaufenes Kennwort an" : "das Kennwort wurde gestern rotiert"}.`),
            tr("Olha para o intervalo entre falhas e para o SubStatus.", "Look at the interval between failures and at the SubStatus.", "Sieh dir den Abstand zwischen den Fehlversuchen und den SubStatus an.")),
        },
        {
          label: tr("Conta de serviço comprometida", "Compromised service account", "Kompromittiertes Dienstkonto"),
          fb: fb(tr("Sem evidência de compromisso", "No evidence of compromise", "Keine Evidenz für eine Kompromittierung"),
            tr("Não há nenhum sucesso, nem origem estranha.", "There is no success and no strange source.", "Es gibt weder einen Erfolg noch eine ungewöhnliche Quelle."),
            tr("Um compromisso precisa de um 4624 anómalo ou atividade suspeita.", "A compromise needs an anomalous 4624 or suspicious activity.", "Eine Kompromittierung braucht ein auffälliges 4624 oder verdächtige Aktivität.")),
        },
      ], r),
      why: choiceQ(Q_BENIGN(),
        tr(`Uma só conta de serviço, a partir do servidor que corre a tarefa, em intervalos exatos de ${mins} min, com ${expired ? "SubStatus de password expirada" : "rotação de password documentada"}; nenhum sucesso anómalo`,
          `A single service account, from the server that runs the task, at exact ${mins}-min intervals, with ${expired ? "an expired-password SubStatus" : "a documented password rotation"}; no anomalous success`,
          `Ein einziges Dienstkonto, vom Server, der die Aufgabe ausführt, in exakten Abständen von ${mins} Min., mit ${expired ? "SubStatus für abgelaufenes Kennwort" : "dokumentierter Kennwortrotation"}; kein auffälliger Erfolg`), [
        {
          label: tr("Porque é uma conta de serviço", "Because it's a service account", "Weil es ein Dienstkonto ist"),
          fb: fb(T_DANGEROUS(),
            tr("Contas de serviço são alvos preferidos: têm privilégios e raramente MFA.", "Service accounts are preferred targets: they have privileges and rarely MFA.", "Dienstkonten sind bevorzugte Ziele: Sie haben Rechte und selten MFA."),
            tr("O tipo de conta não prova nada; o padrão e o contexto sim.", "The account type proves nothing; the pattern and context do.", "Der Kontotyp beweist nichts; das Muster und der Kontext schon.")),
        },
        {
          label: tr("Porque o IP é interno", "Because the IP is internal", "Weil die IP intern ist"),
          fb: fb(T_DANGEROUS(),
            tr("Origem interna não é sinónimo de seguro.", "An internal source is not synonymous with safe.", "Eine interne Quelle ist nicht gleichbedeutend mit sicher."),
            tr("Liga o IP ao seu dono e à tarefa agendada.", "Link the IP to its owner and the scheduled task.", "Verknüpfe die IP mit ihrem Besitzer und der geplanten Aufgabe.")),
        },
      ], r),
      iocs: tapQ(Q_IOCS_NONE(), [], {
        [appIp]: fb(T_NOT_IOC(), tr("É o servidor aplicacional legítimo.", "It is the legitimate application server.", "Es ist der legitime Anwendungsserver."), H_NO_IOCS_FP()),
        [svc]: fb(T_NOT_IOC(), tr("É uma conta legítima mal configurada.", "It is a legitimate, misconfigured account.", "Es ist ein legitimes, falsch konfiguriertes Konto."), H_NO_IOCS_FP()),
      }, fb(T_NO_IOC_FP(), tr("Sem atividade maliciosa não há IOCs.", "Without malicious activity there are no IOCs.", "Ohne bösartige Aktivität gibt es keine IOCs."), H_CONFIRM_CLASS())),
    },
    hints: {
      decision: [
        tr("Olha para os intervalos entre falhas.", "Look at the intervals between failures.", "Sieh dir die Abstände zwischen den Fehlversuchen an."),
        tr(`Consulta ${appIp} e ${svc} na Intel.`, `Look up ${appIp} and ${svc} in the Intel.`, `Schlage ${appIp} und ${svc} in der Intel nach.`),
        tr(`${expired ? "0xC0000071 = password expirada" : "A password foi rodada ontem"} — e há uma tarefa agendada.`, `${expired ? "0xC0000071 = password expired" : "The password was rotated yesterday"} — and there is a scheduled task.`, `${expired ? "0xC0000071 = Kennwort abgelaufen" : "Das Kennwort wurde gestern rotiert"} — und es gibt eine geplante Aufgabe.`),
      ],
      who: [tr("É a conta dos 4625.", "It's the account in the 4625s.", "Es ist das Konto der 4625.")],
      when: [tr("Primeiro 4625.", "First 4625.", "Erstes 4625.")],
      where: [HOW_WHERE_FULL()],
      iocs: [tr("Benigno → sem IOCs.", "Benign → no IOCs.", "Harmlos → keine IOCs.")],
    },
    keyEvidence: [
      { kind: "lookup", ref: appIp, label: tr(`Tarefa agendada em ${app.host}`, `Scheduled task on ${app.host}`, `Geplante Aufgabe auf ${app.host}`) },
      { kind: "lookup", ref: svc, label: tr(`Estado da password de ${svc}`, `Password status of ${svc}`, `Kennwortstatus von ${svc}`) },
    ],
    queries: queriesFor({ user: svc, eventIds: [4625], host: dc }),
    debrief: tr(
      `A tarefa '${job}' em ${app.host} corre a cada ${mins} min com ${svc}. ${expired ? "A password expirou (política de 90 dias)" : `A password foi rodada ontem (${change}) mas a tarefa não foi atualizada`}, por isso cada execução falha. Fecha como FP, abre pedido à equipa de sistemas para atualizar a credencial e propõe excluir contas de serviço com tarefas conhecidas desta regra (ou criar uma regra própria).`,
      `The task '${job}' on ${app.host} runs every ${mins} min with ${svc}. ${expired ? "The password expired (90-day policy)" : `The password was rotated yesterday (${change}) but the task was not updated`}, so every run fails. Close as FP, open a request with the systems team to update the credential and propose excluding service accounts with known tasks from this rule (or creating a dedicated rule).`,
      `Die Aufgabe '${job}' auf ${app.host} läuft alle ${mins} Min. mit ${svc}. ${expired ? "Das Kennwort ist abgelaufen (90-Tage-Richtlinie)" : `Das Kennwort wurde gestern rotiert (${change}), aber die Aufgabe wurde nicht aktualisiert`}, daher schlägt jeder Lauf fehl. Als FP schließen, beim Systemteam eine Anfrage zur Aktualisierung der Anmeldedaten stellen und vorschlagen, Dienstkonten mit bekannten Aufgaben von dieser Regel auszunehmen (oder eine eigene Regel zu erstellen).`),
  };
};

// =====================================================================
// F5 — Credenciais roubadas: login fora de horas (TP)
// =====================================================================
const offHours: Gen = (r, cid, o) => {
  const day = baseDay(r);
  const host = r.pick(["SRV-RDS01", "SRV-FILE01"]);
  const hostIp = intIp(r, 1);
  const dept = r.pick(DEPARTMENTS);
  const u = user(r);
  const ip = extIp(r);
  const country = r.pick(COUNTRIES_BAD);
  const ws = workstation(r, dept);
  const loginMs = at(day, r.int(1, 4), r.int(0, 59), r.int(0, 59));
  const alertMs = plus(loginMs, r.int(20, 90));
  const cmds = r.sample([
    ["C:\\Windows\\System32\\net.exe", "net user /domain"],
    ["C:\\Windows\\System32\\net.exe", 'net group "Domain Admins" /domain'],
    ["C:\\Windows\\System32\\nltest.exe", "nltest /domain_trusts"],
    ["C:\\Windows\\System32\\cmd.exe", `cmd /c dir \\\\SRV-FILE01\\${dept}`],
  ] as const, 2);

  const log = new EventLog();
  const succ = log.success(loginMs, { user: u, ip, ws: host, logonType: "10" });
  const c1 = log.proc(plus(loginMs, r.int(90, 200)), { user: u, image: cmds[0][0], cmd: cmds[0][1], parent: "C:\\Windows\\explorer.exe" });
  log.proc(plus(loginMs, r.int(220, 400)), { user: u, image: cmds[1][0], cmd: cmds[1][1], parent: "C:\\Windows\\explorer.exe" });
  noiseUpdate(log, plus(loginMs, -r.int(5, 15) * MIN), host);
  const svc = svcAccount(r);
  noiseLogon(log, r, plus(loginMs, r.int(8, 15) * MIN), svc, intIp(r, 1), "SRV-BACKUP01");
  const events = log.sorted();
  const loginTs = iso(loginMs);
  const ydM = String(r.int(0, 30)).padStart(2, "0");
  const yday = tr(`ontem às 17:${ydM}`, `yesterday at 17:${ydM}`, `gestern um 17:${ydM} Uhr`);

  return {
    id: cid, family: "l1-offhours-login", level: 1,
    title: tr(`Logon fora de horas em ${host}`, `Off-hours logon on ${host}`, `Anmeldung außerhalb der Arbeitszeit auf ${host}`), category: "auth",
    mitre: { tactic: "Initial Access", technique_id: "T1078", technique_name: "Valid Accounts" },
    alert: {
      ...ruleHours(), severity: "medium", ts: iso(alertMs), agent: host,
      fields: { "agent.ip": hostIp, "data.win.eventdata.targetUserName": u, "data.win.eventdata.ipAddress": ip, "data.win.eventdata.logonType": "10" },
    },
    events,
    enrichment: enr([
      {
        key: ip, provider: "threat_intel", data: {
          [repKey()]: tr("Suspeita", "Suspicious", "Verdächtig"), [tr("Deteções", "Detections", "Erkennungen")]: `${r.int(3, 9)}/94`,
          [tr("País", "Country", "Land")]: country, "ASN": tr("Fornecedor de VPS", "VPS provider", "VPS-Anbieter"),
          "Tags": "credential-stuffing, proxy", [tr("Nota", "Note", "Hinweis")]: tr("Dados simulados", "Simulated data", "Simulierte Daten"),
        },
      },
      {
        key: u, provider: "identity", data: {
          [tr("Departamento", "Department", "Abteilung")]: deptName(dept), [tr("Horário", "Working hours", "Arbeitszeit")]: "08:00–17:00",
          [tr("Localização", "Location", "Standort")]: "Mindelo",
          [tr("Último logon legítimo", "Last legitimate logon", "Letzte legitime Anmeldung")]: tr(`${yday} a partir de ${ws}`, `${yday} from ${ws}`, `${yday} von ${ws}`),
          [tr("Viagens registadas", "Registered trips", "Erfasste Reisen")]: tr("Nenhuma", "None", "Keine"),
          "MFA": tr("Não configurado", "Not configured", "Nicht eingerichtet"),
        },
      },
      {
        key: host, provider: "asset_inventory", data: {
          [tr("Exposição", "Exposure", "Exposition")]: tr("Acessível pela Internet", "Reachable from the Internet", "Aus dem Internet erreichbar"),
          [tr("Criticidade", "Criticality", "Kritikalität")]: tr("Alta", "High", "Hoch"),
        },
      },
    ]),
    steps: {
      decision: decisionQ("escalate_tp", {
        escalate_doubt: fb(T_ENOUGH(),
          tr("IP de má reputação, sem viagem registada, a meio da noite e com comandos de reconhecimento logo a seguir.", "IP with a bad reputation, no registered trip, in the middle of the night and with reconnaissance commands right after.", "IP mit schlechter Reputation, keine erfasste Reise, mitten in der Nacht und mit Aufklärungsbefehlen direkt danach."),
          tr("Junta os indicadores: origem + contexto + comportamento pós-login.", "Put the indicators together: source + context + post-login behaviour.", "Führe die Indikatoren zusammen: Quelle + Kontext + Verhalten nach der Anmeldung.")),
        close_fp: fb(tr("Fechaste um compromisso", "You closed a compromise", "Du hast eine Kompromittierung geschlossen"),
          tr(`Alguém com as credenciais de ${u} entrou de ${country} às ${hms(loginTs)} e começou a enumerar o domínio.`, `Someone with ${u}'s credentials got in from ${country} at ${hms(loginTs)} and started enumerating the domain.`, `Jemand mit den Anmeldedaten von ${u} meldete sich um ${hms(loginTs)} aus ${country} an und begann, die Domäne zu enumerieren.`),
          tr("Um login sem falhas não é prova de legitimidade — credenciais roubadas não falham.", "A login without failures is not proof of legitimacy — stolen credentials don't fail.", "Eine Anmeldung ohne Fehlversuche ist kein Beweis für Legitimität — gestohlene Anmeldedaten schlagen nicht fehl.")),
        escalate_tp: undefined,
      }),
      severity: severityQ("high", true, {}, "medium"),
      who: tapQ(Q_WHO(), [u], {
        [svc]: fb(T_NOISE(),
          tr(`${svc} é a tarefa de backup noturna.`, `${svc} is the nightly backup task.`, `${svc} ist die nächtliche Backup-Aufgabe.`),
          tr("Filtra pelo IP do alerta.", "Filter by the alert's IP.", "Filtere nach der IP des Alarms.")),
      }, fb(T_WRONG_ACC(), tr("A conta do 4624 do alerta.", "The account in the alert's 4624.", "Das Konto im 4624 des Alarms."), tr("Lê o TargetUserName do 4624.", "Read the TargetUserName of the 4624.", "Lies den TargetUserName des 4624."))),
      when: tapQ(tr("Toca no timestamp em que a atividade maliciosa começou (Quando).", "Tap the timestamp when the malicious activity started (When).", "Tippe auf den Zeitstempel, an dem die bösartige Aktivität begann (Wann)."), [loginTs], {
        [iso(alertMs)]: fb(T_ALERT_TIME(),
          tr("O alerta veio depois do login.", "The alert came after the login.", "Der Alarm kam nach der Anmeldung."),
          tr("O início é o 4624 a partir do IP externo.", "The start is the 4624 from the external IP.", "Der Beginn ist das 4624 von der externen IP.")),
      }, fb(T_WRONG_TS(), tr("O início é o 4624 do IP externo.", "The start is the external IP's 4624.", "Der Beginn ist das 4624 der externen IP."), H_ORDER_TIME())),
      where: tapQ(Q_WHERE(), [host, ip], {
        [hostIp]: fb(T_SRV_IP(), tr("agent.ip é o destino.", "agent.ip is the destination.", "agent.ip ist das Ziel."), tr("A origem está em IpAddress.", "The source is in IpAddress.", "Die Quelle steht in IpAddress.")),
      }, fb(tr("Localização incompleta", "Incomplete location", "Unvollständiger Ort"), tr("Destino e origem.", "Destination and source.", "Ziel und Quelle."), HOW_WHERE())),
      what: choiceQ(Q_WHAT(),
        tr("Uso de credenciais válidas roubadas (login direto, sem falhas) seguido de reconhecimento", "Use of stolen valid credentials (direct login, no failures) followed by reconnaissance", "Verwendung gestohlener gültiger Anmeldedaten (direkte Anmeldung, keine Fehlversuche), gefolgt von Aufklärung"), [
        {
          label: tr("Brute force bem-sucedido", "Successful brute force", "Erfolgreicher Brute Force"),
          fb: fb(tr("Não houve tentativas falhadas", "There were no failed attempts", "Es gab keine fehlgeschlagenen Versuche"),
            tr("O atacante já tinha a password: entrou à primeira. Isso aponta para credenciais roubadas (phishing, fuga de dados, reutilização).", "The attacker already had the password: they got in on the first try. That points to stolen credentials (phishing, data leak, reuse).", "Der Angreifer kannte das Kennwort bereits: Er kam im ersten Versuch herein. Das deutet auf gestohlene Anmeldedaten hin (Phishing, Datenleck, Wiederverwendung)."),
            tr("Procura 4625 antes do 4624 — aqui não há.", "Look for 4625s before the 4624 — there are none here.", "Suche 4625 vor dem 4624 — hier gibt es keine.")),
        },
        {
          label: tr("Colaborador a trabalhar até tarde a partir de casa", "Employee working late from home", "Mitarbeiter arbeitet spät von zu Hause"),
          fb: fb(tr("O contexto contradiz", "The context contradicts it", "Der Kontext widerspricht"),
            tr(`${u} trabalha em Mindelo, sem viagens registadas, e o IP é de ${country} com má reputação.`, `${u} works in Mindelo, with no registered trips, and the IP is from ${country} with a bad reputation.`, `${u} arbeitet in Mindelo, ohne erfasste Reisen, und die IP stammt aus ${country} mit schlechter Reputation.`),
            tr("Consulta o contexto do utilizador na Intel.", "Check the user's context in the Intel.", "Prüfe den Kontext des Benutzers in der Intel.")),
        },
      ], r),
      why: choiceQ(Q_NOT_NORMAL(),
        tr(`Login com sucesso a meio da noite, de um IP de ${country} com má reputação, sem viagem registada, seguido de comandos de reconhecimento`, `Successful login in the middle of the night, from an IP in ${country} with a bad reputation, no registered trip, followed by reconnaissance commands`, `Erfolgreiche Anmeldung mitten in der Nacht, von einer IP aus ${country} mit schlechter Reputation, ohne erfasste Reise, gefolgt von Aufklärungsbefehlen`), [
        {
          label: tr("Porque foi fora do horário", "Because it was outside working hours", "Weil es außerhalb der Arbeitszeit war"), points: 5,
          fb: fb(tr("Insuficiente sozinho", "Insufficient on its own", "Allein unzureichend"),
            tr("Há quem trabalhe fora de horas legitimamente. A prova é a combinação com a origem e o comportamento.", "Some people legitimately work outside hours. The proof is the combination with the source and the behaviour.", "Manche arbeiten legitim außerhalb der Arbeitszeit. Der Beleg ist die Kombination mit Quelle und Verhalten."),
            tr("Esta pessoa? Esta máquina? Esta hora?", "This person? This machine? This time?", "Diese Person? Dieser Rechner? Diese Zeit?")),
        },
        {
          label: tr("Porque não houve falhas antes", "Because there were no failures before", "Weil es vorher keine Fehlversuche gab"),
          fb: fb(tr("Isso não distingue", "That doesn't distinguish", "Das unterscheidet nicht"),
            tr("A ausência de falhas aparece tanto num login legítimo como num de credenciais roubadas.", "The absence of failures shows up in both a legitimate login and a stolen-credentials one.", "Das Fehlen von Fehlversuchen kommt sowohl bei einer legitimen Anmeldung als auch bei einer mit gestohlenen Anmeldedaten vor."),
            tr("Procura outros indicadores: origem, contexto, atividade.", "Look for other indicators: source, context, activity.", "Suche andere Indikatoren: Quelle, Kontext, Aktivität.")),
        },
      ], r),
      iocs: tapQ(Q_IOCS(), [ip], {
        [u]: fb(T_VICTIM_NOT_IOC(), tr("É a vítima.", "It is the victim.", "Es ist das Opfer."), H_IOCS_IS()),
        [host]: fb(T_ASSET_NOT_IOC(), tr("É o teu servidor.", "It is your server.", "Es ist dein Server."), tr("IOCs: IPs, domínios, hashes.", "IOCs: IPs, domains, hashes.", "IOCs: IPs, Domains, Hashes.")),
      }, fb(T_BAD_IOC(), tr("O artefacto do atacante é o IP.", "The attacker's artefact is the IP.", "Das Artefakt des Angreifers ist die IP."), tr("Consulta a Intel.", "Check the Intel.", "Prüfe die Intel."))),
    },
    hints: {
      decision: [
        tr("Consulta o utilizador e o IP na Intel.", "Look up the user and the IP in the Intel.", "Schlage den Benutzer und die IP in der Intel nach."),
        tr("O utilizador tem viagens registadas?", "Does the user have registered trips?", "Hat der Benutzer erfasste Reisen?"),
        tr("Depois do login, que comandos foram corridos?", "After the login, which commands were run?", "Welche Befehle wurden nach der Anmeldung ausgeführt?"),
      ],
      who: [tr("A conta do 4624.", "The account in the 4624.", "Das Konto im 4624.")],
      when: [tr("O 4624 é o início.", "The 4624 is the start.", "Das 4624 ist der Beginn.")],
      where: [HOW_WHERE_FULL()],
      iocs: [tr("O IP externo.", "The external IP.", "Die externe IP.")],
    },
    keyEvidence: [
      { kind: "event", ref: c1.id, label: tr("Comando de reconhecimento após o login", "Reconnaissance command after the login", "Aufklärungsbefehl nach der Anmeldung") },
      { kind: "lookup", ref: u, label: tr(`Contexto de ${u} (sem viagens)`, `Context of ${u} (no trips)`, `Kontext von ${u} (keine Reisen)`) },
      { kind: "lookup", ref: ip, label: tr(`Reputação do IP ${ip}`, `Reputation of the IP ${ip}`, `Reputation der IP ${ip}`) },
      { kind: "event", ref: succ.id, label: tr("4624 RDP fora de horas", "4624 RDP outside working hours", "4624 RDP außerhalb der Arbeitszeit") },
    ],
    queries: queriesFor({ user: u, eventIds: [4624, 4688], host }),
    debrief: tr(
      `Às ${hms(loginTs)} alguém entrou como ${u} a partir de ${ip} (${country}), sem nenhuma falha antes — tinha a password. ${u} estava em Mindelo ${yday} e não tem viagens registadas. Em minutos correu '${cmds[0][1]}' e '${cmds[1][1]}'. Credenciais válidas roubadas (T1078). Ação do L2: terminar a sessão, reset de password, ativar MFA e procurar a origem da fuga (phishing?).`,
      `At ${hms(loginTs)} someone logged in as ${u} from ${ip} (${country}), with no failures before — they had the password. ${u} was in Mindelo ${yday} and has no registered trips. Within minutes they ran '${cmds[0][1]}' and '${cmds[1][1]}'. Stolen valid credentials (T1078). L2 action: terminate the session, reset the password, enable MFA and find the source of the leak (phishing?).`,
      `Um ${hms(loginTs)} meldete sich jemand als ${u} von ${ip} (${country}) an, ohne vorherige Fehlversuche — er kannte das Kennwort. ${u} war ${yday} in Mindelo und hat keine erfassten Reisen. Innerhalb von Minuten führte er '${cmds[0][1]}' und '${cmds[1][1]}' aus. Gestohlene gültige Anmeldedaten (T1078). L2-Maßnahme: Sitzung beenden, Kennwort zurücksetzen, MFA aktivieren und die Quelle des Lecks suchen (Phishing?).`),
  };
};

// =====================================================================
// F6 — Colaborador em viagem (FP)
// =====================================================================
const travelLogin: Gen = (r, cid, o) => {
  const day = baseDay(r);
  const host = "SRV-RDS01";
  const hostIp = intIp(r, 1);
  const dept = r.pick(DEPARTMENTS);
  const u = user(r);
  const ip = extIp(r);
  const trip = r.pick(TRAVEL.filter(t => t.country !== "CV"));
  const city = cityName(trip.city);
  const ticket = `HD-${r.int(1000, 9999)}`;
  const loginMs = at(day, r.int(21, 23), r.int(0, 50), r.int(0, 59));
  const mfa = plus(loginMs, -r.int(10, 40));
  const alertMs = plus(loginMs, r.int(20, 90));
  const d0 = new Date(day).getUTCDate();

  const log = new EventLog();
  log.success(loginMs, { user: u, ip, ws: host, logonType: "10" });
  log.proc(plus(loginMs, r.int(60, 150)), { user: u, image: "C:\\Program Files\\Microsoft Office\\root\\Office16\\OUTLOOK.EXE", cmd: '"OUTLOOK.EXE"', parent: "C:\\Windows\\explorer.exe" });
  log.proc(plus(loginMs, r.int(200, 500)), { user: u, image: "C:\\Program Files\\Microsoft Office\\root\\Office16\\EXCEL.EXE", cmd: `"EXCEL.EXE" "\\\\SRV-FILE01\\${dept}\\Relatorio_${d0}_11.xlsx"`, parent: "C:\\Windows\\explorer.exe" });
  noiseUpdate(log, plus(loginMs, -r.int(5, 15) * MIN), host);
  const svc = svcAccount(r);
  const withSvc = o.focus === "who" || r.chance(0.5);
  if (withSvc) noiseLogon(log, r, plus(loginMs, r.int(5, 12) * MIN), svc, intIp(r, 1), "SRV-BACKUP01");
  const events = log.sorted();
  const loginTs = iso(loginMs);
  const mfaTime = hms(iso(mfa)).slice(0, 5);

  return {
    id: cid, family: "l1-travel-login", level: 1,
    title: tr(`Logon fora de horas em ${host}`, `Off-hours logon on ${host}`, `Anmeldung außerhalb der Arbeitszeit auf ${host}`), category: "auth",
    alert: {
      ...ruleHours(), severity: "medium", ts: iso(alertMs), agent: host,
      fields: { "agent.ip": hostIp, "data.win.eventdata.targetUserName": u, "data.win.eventdata.ipAddress": ip, "data.win.eventdata.logonType": "10" },
    },
    events,
    enrichment: enr([
      {
        key: ip, provider: "threat_intel", data: {
          [repKey()]: tr("Limpa", "Clean", "Unauffällig"), [tr("Deteções", "Detections", "Erkennungen")]: "0/94",
          [tr("País", "Country", "Land")]: trip.country, "ASN": tr("Operador de telecomunicações (rede de hotel)", "Telecom operator (hotel network)", "Telekommunikationsanbieter (Hotelnetzwerk)"),
          [tr("Nota", "Note", "Hinweis")]: tr("Dados simulados", "Simulated data", "Simulierte Daten"),
        },
      },
      {
        key: u, provider: "identity", data: {
          [tr("Departamento", "Department", "Abteilung")]: deptName(dept), [tr("Horário", "Working hours", "Arbeitszeit")]: "08:00–17:00",
          [tr("Em viagem", "On a trip", "Auf Reisen")]: tr(`${city}, ${d0 - 1}–${d0 + 3}/11 (aprovado pela chefia)`, `${city}, ${d0 - 1}–${d0 + 3}/11 (approved by management)`, `${city}, ${d0 - 1}.–${d0 + 3}.11. (von der Leitung genehmigt)`),
          "MFA": tr(`Aprovado no telemóvel registado às ${mfaTime}`, `Approved on the registered phone at ${mfaTime}`, `Auf dem registrierten Telefon um ${mfaTime} genehmigt`),
          [tr("Pedido de acesso", "Access request", "Zugriffsanfrage")]: ticket,
        },
      },
      {
        key: ticket, provider: "helpdesk", data: {
          [tr("Pedido", "Request", "Anfrage")]: ticket,
          [tr("Descrição", "Description", "Beschreibung")]: tr(`Acesso remoto ao RDS durante a deslocação a ${city}. Aprovado.`, `Remote access to the RDS during the trip to ${city}. Approved.`, `Fernzugriff auf den RDS während der Reise nach ${city}. Genehmigt.`),
        },
      },
      {
        key: host, provider: "asset_inventory", data: {
          [tr("Exposição", "Exposure", "Exposition")]: tr("Publicado na Internet para teletrabalho (com MFA)", "Published to the Internet for remote work (with MFA)", "Für Homeoffice im Internet veröffentlicht (mit MFA)"),
          [tr("Criticidade", "Criticality", "Kritikalität")]: tr("Alta", "High", "Hoch"),
        },
      },
    ]),
    steps: {
      decision: decisionQ("close_fp", {
        escalate_doubt: fb(T_UNNEEDED(),
          tr("Viagem aprovada, MFA aprovado no telemóvel registado, IP limpo e atividade normal (Outlook, Excel).", "Approved trip, MFA approved on the registered phone, clean IP and normal activity (Outlook, Excel).", "Genehmigte Reise, MFA auf dem registrierten Telefon genehmigt, unauffällige IP und normale Aktivität (Outlook, Excel)."),
          H_INTEL_BEFORE()),
        escalate_tp: fb(tr("Não há evidência de compromisso", "No evidence of compromise", "Keine Evidenz für eine Kompromittierung"),
          tr("Todos os indicadores apontam para a própria colaboradora.", "All the indicators point to the employee herself.", "Alle Indikatoren deuten auf die Mitarbeiterin selbst hin."),
          H_TP_NEEDS()),
        close_fp: undefined,
      }),
      severity: severityQ("low", false, {}, "medium"),
      who: tapQ(Q_WHO(), [u], withSvc ? {
        [svc]: fb(T_NOISE(), tr("Tarefa de backup.", "Backup task.", "Backup-Aufgabe."), tr("Filtra pelo IP do alerta.", "Filter by the alert's IP.", "Filtere nach der IP des Alarms.")),
      } : {}, fb(T_WRONG_ACC(), tr("A conta do 4624 do alerta.", "The account in the alert's 4624.", "Das Konto im 4624 des Alarms."), tr("Lê o TargetUserName.", "Read the TargetUserName.", "Lies den TargetUserName."))),
      when: tapQ(tr("Toca no timestamp em que a atividade começou (Quando).", "Tap the timestamp when the activity started (When).", "Tippe auf den Zeitstempel, an dem die Aktivität begann (Wann)."), [loginTs], {
        [iso(alertMs)]: fb(T_ALERT_TIME(), tr("O login foi antes.", "The login was earlier.", "Die Anmeldung war früher."), tr("O início é o 4624.", "The start is the 4624.", "Der Beginn ist das 4624.")),
      }, fb(T_WRONG_TS(), tr("O 4624 marca o início.", "The 4624 marks the start.", "Das 4624 markiert den Beginn."), H_ORDER_TIME())),
      where: tapQ(Q_WHERE_DST(), [host, ip], {
        [hostIp]: fb(T_SRV_IP(), tr("agent.ip é o destino.", "agent.ip is the destination.", "agent.ip ist das Ziel."), tr("A origem está em IpAddress.", "The source is in IpAddress.", "Die Quelle steht in IpAddress.")),
      }, fb(tr("Localização incompleta", "Incomplete location", "Unvollständiger Ort"), tr("Destino e origem.", "Destination and source.", "Ziel und Quelle."), HOW_WHERE())),
      what: choiceQ(Q_WHAT(),
        tr(`Colaboradora em viagem a ${city} a aceder remotamente com MFA, fora do horário habitual`, `Employee travelling to ${city} accessing remotely with MFA, outside her usual hours`, `Mitarbeiterin auf Reise in ${city} greift mit MFA per Fernzugriff zu, außerhalb ihrer üblichen Zeiten`), [
        {
          label: tr("Credenciais roubadas usadas a partir do estrangeiro", "Stolen credentials used from abroad", "Gestohlene Anmeldedaten aus dem Ausland verwendet"),
          fb: fb(tr("O contexto contradiz", "The context contradicts it", "Der Kontext widerspricht"),
            tr(`Há viagem aprovada a ${city}, ticket ${ticket}, MFA aprovado e IP com reputação limpa.`, `There is an approved trip to ${city}, ticket ${ticket}, approved MFA and an IP with a clean reputation.`, `Es gibt eine genehmigte Reise nach ${city}, Ticket ${ticket}, genehmigtes MFA und eine IP mit unauffälliger Reputation.`),
            tr("Consulta o utilizador e o ticket na Intel.", "Check the user and the ticket in the Intel.", "Prüfe den Benutzer und das Ticket in der Intel.")),
        },
        {
          label: tr("Brute force bem-sucedido", "Successful brute force", "Erfolgreicher Brute Force"),
          fb: fb(tr("Não houve falhas", "There were no failures", "Es gab keine Fehlversuche"),
            tr("Não existe nenhum 4625.", "There is no 4625.", "Es gibt kein 4625."),
            tr("Brute force deixa rasto de falhas.", "Brute force leaves a trail of failures.", "Brute Force hinterlässt eine Spur von Fehlversuchen.")),
        },
      ], r),
      why: choiceQ(Q_BENIGN(),
        tr("Viagem aprovada e registada, MFA aprovado no telemóvel da colaboradora, IP de reputação limpa e atividade normal depois do login", "Approved and registered trip, MFA approved on the employee's phone, IP with a clean reputation and normal activity after the login", "Genehmigte und erfasste Reise, MFA auf dem Telefon der Mitarbeiterin genehmigt, IP mit unauffälliger Reputation und normale Aktivität nach der Anmeldung"), [
        {
          label: tr("Porque não houve falhas antes do login", "Because there were no failures before the login", "Weil es vor der Anmeldung keine Fehlversuche gab"), points: 3,
          fb: fb(tr("Isso não distingue", "That doesn't distinguish", "Das unterscheidet nicht"),
            tr("Credenciais roubadas também entram à primeira (ver o caso de login fora de horas TP).", "Stolen credentials also get in on the first try (see the off-hours login TP case).", "Gestohlene Anmeldedaten kommen ebenfalls im ersten Versuch herein (siehe den TP-Fall der Anmeldung außerhalb der Arbeitszeit)."),
            tr("Procura confirmação positiva: viagem, MFA, ticket.", "Look for positive confirmation: trip, MFA, ticket.", "Suche positive Bestätigung: Reise, MFA, Ticket.")),
        },
        {
          label: tr(`Porque ${trip.country} não é um país de risco`, `Because ${trip.country} is not a high-risk country`, `Weil ${trip.country} kein Risikoland ist`),
          fb: fb(T_GEO(),
            tr("Atacantes usam VPNs em qualquer país.", "Attackers use VPNs in any country.", "Angreifer nutzen VPNs in jedem Land."),
            tr("Evidência, não suposição.", "Evidence, not assumption.", "Evidenz, keine Vermutung.")),
        },
      ], r),
      iocs: tapQ(Q_IOCS_NONE(), [], {
        [ip]: fb(T_NOT_IOC(), tr("É a rede do hotel onde a colaboradora está, com reputação limpa.", "It is the hotel network where the employee is staying, with a clean reputation.", "Es ist das Hotelnetzwerk, in dem die Mitarbeiterin sich aufhält, mit unauffälliger Reputation."), H_NO_IOCS_FP()),
      }, fb(T_NO_IOC_FP(), tr("Atividade legítima.", "Legitimate activity.", "Legitime Aktivität."), H_CONFIRM_CLASS())),
    },
    hints: {
      decision: [
        tr("Consulta o utilizador na Intel.", "Look up the user in the Intel.", "Schlage den Benutzer in der Intel nach."),
        tr("Há viagem registada? E MFA?", "Is there a registered trip? And MFA?", "Gibt es eine erfasste Reise? Und MFA?"),
        tr(`Procura o ticket ${ticket}.`, `Look for the ticket ${ticket}.`, `Suche das Ticket ${ticket}.`),
      ],
      who: [tr("A conta do 4624.", "The account in the 4624.", "Das Konto im 4624.")],
      when: [tr("O 4624.", "The 4624.", "Das 4624.")],
      where: [HOW_WHERE_FULL()],
      iocs: [tr("Benigno → sem IOCs.", "Benign → no IOCs.", "Harmlos → keine IOCs.")],
    },
    keyEvidence: [
      { kind: "lookup", ref: u, label: tr(`Viagem e MFA de ${u}`, `Trip and MFA of ${u}`, `Reise und MFA von ${u}`) },
      { kind: "lookup", ref: ip, label: tr(`Reputação do IP ${ip}`, `Reputation of the IP ${ip}`, `Reputation der IP ${ip}`) },
    ],
    queries: queriesFor({ user: u, eventIds: [4624, 4688], host }),
    debrief: tr(
      `${u} está em ${city} em serviço (viagem aprovada, ${ticket}). Aprovou o MFA no telemóvel registado e abriu o Outlook e um relatório do departamento — comportamento normal. Fecha como FP. Comparar com o caso 'login fora de horas TP': mesmo alerta, mas lá não havia viagem, o IP era suspeito e houve reconhecimento.`,
      `${u} is in ${city} on business (approved trip, ${ticket}). She approved the MFA on the registered phone and opened Outlook and a department report — normal behaviour. Close as FP. Compare with the 'off-hours login TP' case: same alert, but there was no trip, the IP was suspicious and there was reconnaissance.`,
      `${u} ist dienstlich in ${city} (genehmigte Reise, ${ticket}). Sie hat das MFA auf dem registrierten Telefon genehmigt und Outlook sowie einen Abteilungsbericht geöffnet — normales Verhalten. Als FP schließen. Vergleiche mit dem Fall „Anmeldung außerhalb der Arbeitszeit (TP)“: derselbe Alarm, aber dort gab es keine Reise, die IP war verdächtig und es gab Aufklärung.`),
  };
};

export const L1_FAMILIES: Record<string, { gen: Gen; label: string; verdict: "TP" | "FP" }> = {
  "l1-bf-success": { gen: bfSuccess, get label() { return tr("Falhas de logon", "Logon failures", "Anmeldefehler"); }, verdict: "TP" },
  "l1-lockout-pwchange": { gen: lockoutPw, get label() { return tr("Falhas de logon", "Logon failures", "Anmeldefehler"); }, verdict: "FP" },
  "l1-spray-success": { gen: spraySuccess, get label() { return tr("Falhas de logon", "Logon failures", "Anmeldefehler"); }, verdict: "TP" },
  "l1-svc-expired": { gen: svcExpired, get label() { return tr("Falhas de logon", "Logon failures", "Anmeldefehler"); }, verdict: "FP" },
  "l1-offhours-login": { gen: offHours, get label() { return tr("Logon fora de horas", "Off-hours logon", "Anmeldung außerhalb der Arbeitszeit"); }, verdict: "TP" },
  "l1-travel-login": { gen: travelLogin, get label() { return tr("Logon fora de horas", "Off-hours logon", "Anmeldung außerhalb der Arbeitszeit"); }, verdict: "FP" },
};

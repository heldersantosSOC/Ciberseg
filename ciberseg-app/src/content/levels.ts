// Níveis, teoria (cartões), briefing (perguntas rápidas) e tutoriais "?" por pergunta.
// Uma fonte, duas vistas: o briefing mostra o `summary` + exemplo; a teoria mostra tudo.
// Texto em 3 idiomas (pt/en/de) via tr(); construído uma vez por idioma (perLang).
import { perLang, tr } from "@/i18n";
import type { StepKey } from "@/lib/types";

export interface TheoryCard {
  id: string;
  title: string;
  summary: string; // 1 frase — usada no briefing
  concept: string;
  why: string; // porque importa ao L1
  example?: string; // excerto de log
  trap?: string; // armadilha comum
  source: string;
}

export interface QuizQ {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface Tutorial {
  full: string;
  short: string;
  card?: string; // cartão de teoria relacionado
}

export interface Level {
  n: number;
  title: string;
  subtitle: string;
  available: boolean;
  families: string[];
  /** quanto do "?" mostrar nas perguntas */
  helpMode: "full" | "short" | "none";
  cards: TheoryCard[];
  quiz: QuizQ[];
  tutorials: Partial<Record<StepKey, Tutorial>>;
}

// ---------------------------------------------------------------- Nível 1
const l1Cards = (): TheoryCard[] => [
  {
    id: "l1-events",
    title: tr("Eventos de autenticação", "Authentication events", "Authentifizierungsereignisse"),
    summary: tr(
      "4625 = falhou, 4624 = entrou. O par falhas → sucesso é o que mais importa.",
      "4625 = failed, 4624 = got in. The failures → success pair is what matters most.",
      "4625 = fehlgeschlagen, 4624 = drin. Das Paar Fehlversuche → Erfolg ist am wichtigsten."),
    concept: tr(
      "O Windows regista cada tentativa de autenticação no log Security. Os essenciais: 4624 (logon com sucesso), 4625 (logon falhado), 4634 (logoff), 4648 (logon com credenciais explícitas), 4672 (privilégios especiais atribuídos — conta de admin).",
      "Windows records every authentication attempt in the Security log. The essentials: 4624 (successful logon), 4625 (failed logon), 4634 (logoff), 4648 (logon with explicit credentials), 4672 (special privileges assigned — admin account).",
      "Windows protokolliert jeden Authentifizierungsversuch im Security-Log. Die wichtigsten: 4624 (erfolgreiche Anmeldung), 4625 (fehlgeschlagene Anmeldung), 4634 (Abmeldung), 4648 (Anmeldung mit expliziten Anmeldedaten), 4672 (besondere Rechte zugewiesen — Admin-Konto)."),
    why: tr(
      "Quase todos os alertas de autenticação resumem-se a uma pergunta: depois das falhas, houve um 4624 da mesma origem?",
      "Almost every authentication alert boils down to one question: after the failures, was there a 4624 from the same source?",
      "Fast jeder Authentifizierungsalarm läuft auf eine Frage hinaus: Gab es nach den Fehlversuchen ein 4624 von derselben Quelle?"),
    example: "4625  TargetUserName=j.silva  IpAddress=203.0.113.47\n4625  TargetUserName=j.silva  IpAddress=203.0.113.47\n4624  TargetUserName=j.silva  IpAddress=203.0.113.47  " + tr("← sucesso", "← success", "← Erfolg"),
    trap: tr(
      "Parar a investigação nas falhas. O alerta fala de falhas; o incidente pode estar no sucesso que veio depois.",
      "Stopping the investigation at the failures. The alert talks about failures; the incident may be in the success that came after.",
      "Die Untersuchung bei den Fehlversuchen zu beenden. Der Alarm spricht von Fehlversuchen; der Vorfall kann im Erfolg danach liegen."),
    source: "Microsoft Learn — Audit logon events (4624/4625)",
  },
  {
    id: "l1-logontype",
    title: tr("LogonType: como entrou", "LogonType: how they got in", "LogonType: wie die Anmeldung erfolgte"),
    summary: tr(
      "3 = rede, 10 = RDP, 2 = consola. Diz-te o canal usado.",
      "3 = network, 10 = RDP, 2 = console. It tells you the channel used.",
      "3 = Netzwerk, 10 = RDP, 2 = Konsole. Es zeigt dir den genutzten Kanal."),
    concept: tr(
      "O campo LogonType diz como a autenticação aconteceu: 2 interativo (teclado), 3 rede (SMB, partilhas), 4 batch (tarefas agendadas), 5 serviço, 7 desbloqueio, 10 remoto interativo (RDP), 11 em cache.",
      "The LogonType field tells how the authentication happened: 2 interactive (keyboard), 3 network (SMB, shares), 4 batch (scheduled tasks), 5 service, 7 unlock, 10 remote interactive (RDP), 11 cached.",
      "Das Feld LogonType zeigt, wie die Authentifizierung erfolgte: 2 interaktiv (Tastatur), 3 Netzwerk (SMB, Freigaben), 4 Batch (geplante Aufgaben), 5 Dienst, 7 Entsperren, 10 Remote-interaktiv (RDP), 11 zwischengespeichert."),
    why: tr(
      "Um 4624 LogonType 10 de um IP externo é alguém sentado ao ecrã do teu servidor. Com NLA ativo, as falhas de RDP aparecem como LogonType 3 e o sucesso como 10.",
      "A 4624 LogonType 10 from an external IP is someone sitting at your server's screen. With NLA enabled, RDP failures show up as LogonType 3 and the success as 10.",
      "Ein 4624 mit LogonType 10 von einer externen IP bedeutet: Jemand sitzt am Bildschirm deines Servers. Mit aktivem NLA erscheinen RDP-Fehlversuche als LogonType 3 und der Erfolg als 10."),
    example: "4624  LogonType=10  LogonProcessName=User32  ← RDP",
    trap: tr(
      "Achar que falhas com LogonType 3 não são RDP. Com NLA, são.",
      "Assuming failures with LogonType 3 are not RDP. With NLA, they are.",
      "Anzunehmen, dass Fehlversuche mit LogonType 3 kein RDP sind. Mit NLA sind sie es."),
    source: "Microsoft Learn — Logon types",
  },
  {
    id: "l1-substatus",
    title: tr("Status e SubStatus: porque falhou", "Status and SubStatus: why it failed", "Status und SubStatus: warum es fehlschlug"),
    summary: tr(
      "0xC000006A = password errada; 0xC0000064 = utilizador não existe; 0xC0000071 = password expirada.",
      "0xC000006A = wrong password; 0xC0000064 = user does not exist; 0xC0000071 = password expired.",
      "0xC000006A = falsches Kennwort; 0xC0000064 = Benutzer existiert nicht; 0xC0000071 = Kennwort abgelaufen."),
    concept: tr(
      "Num 4625, o Status costuma ser 0xC000006D (genérico). O motivo real está no SubStatus: 0xC000006A password errada, 0xC0000064 utilizador inexistente, 0xC0000234 conta bloqueada, 0xC0000072 conta desativada, 0xC0000071 password expirada, 0xC000006F fora do horário permitido.",
      "In a 4625, the Status is usually 0xC000006D (generic). The real reason is in the SubStatus: 0xC000006A wrong password, 0xC0000064 nonexistent user, 0xC0000234 account locked out, 0xC0000072 account disabled, 0xC0000071 password expired, 0xC000006F outside permitted hours.",
      "Bei einem 4625 ist der Status meist 0xC000006D (allgemein). Der eigentliche Grund steht im SubStatus: 0xC000006A falsches Kennwort, 0xC0000064 Benutzer existiert nicht, 0xC0000234 Konto gesperrt, 0xC0000072 Konto deaktiviert, 0xC0000071 Kennwort abgelaufen, 0xC000006F außerhalb der erlaubten Zeiten."),
    why: tr(
      "Muitos 0xC0000064 com nomes variados = alguém a adivinhar contas. 0xC0000071 em intervalos certos = uma tarefa com a password expirada.",
      "Many 0xC0000064 with varied names = someone guessing accounts. 0xC0000071 at regular intervals = a task with an expired password.",
      "Viele 0xC0000064 mit unterschiedlichen Namen = jemand rät Konten. 0xC0000071 in regelmäßigen Abständen = eine Aufgabe mit abgelaufenem Kennwort."),
    trap: tr(
      "Ler só o Status (0xC000006D) e ignorar o SubStatus.",
      "Reading only the Status (0xC000006D) and ignoring the SubStatus.",
      "Nur den Status (0xC000006D) zu lesen und den SubStatus zu ignorieren."),
    source: "Microsoft Learn — Event 4625 status codes",
  },
  {
    id: "l1-patterns",
    title: tr("Brute force, spraying, credenciais roubadas", "Brute force, spraying, stolen credentials", "Brute Force, Spraying, gestohlene Anmeldedaten"),
    summary: tr(
      "Brute force: muitas tentativas, 1 conta. Spraying: 1 tentativa, muitas contas. Roubadas: entra à primeira.",
      "Brute force: many attempts, 1 account. Spraying: 1 attempt, many accounts. Stolen: gets in on the first try.",
      "Brute Force: viele Versuche, 1 Konto. Spraying: 1 Versuch, viele Konten. Gestohlen: kommt im ersten Versuch rein."),
    concept: tr(
      "Brute force (T1110.001): muitas passwords contra a mesma conta. Password spraying (T1110.003): 1 password comum contra muitas contas, devagar para não bloquear. Credenciais válidas roubadas (T1078): o atacante já sabe a password — não há falhas.",
      "Brute force (T1110.001): many passwords against the same account. Password spraying (T1110.003): 1 common password against many accounts, slowly to avoid lockouts. Stolen valid credentials (T1078): the attacker already knows the password — there are no failures.",
      "Brute Force (T1110.001): viele Kennwörter gegen dasselbe Konto. Password-Spraying (T1110.003): 1 häufiges Kennwort gegen viele Konten, langsam, um Sperren zu vermeiden. Gestohlene gültige Anmeldedaten (T1078): Der Angreifer kennt das Kennwort bereits — es gibt keine Fehlversuche."),
    why: tr(
      "No spraying, a vítima é a conta que NÃO aparece nas falhas. Nas credenciais roubadas, a ausência de falhas não prova legitimidade.",
      "In spraying, the victim is the account that does NOT appear in the failures. With stolen credentials, the absence of failures does not prove legitimacy.",
      "Beim Spraying ist das Opfer das Konto, das NICHT in den Fehlversuchen auftaucht. Bei gestohlenen Anmeldedaten beweist das Fehlen von Fehlversuchen keine Legitimität."),
    trap: tr(
      "'Não houve falhas, logo é legítimo.' Credenciais roubadas não falham.",
      "'There were no failures, so it's legitimate.' Stolen credentials don't fail.",
      "„Es gab keine Fehlversuche, also ist es legitim.“ Gestohlene Anmeldedaten schlagen nicht fehl."),
    source: "MITRE ATT&CK — T1110, T1078",
  },
  {
    id: "l1-lockout",
    title: tr("Bloqueios de conta", "Account lockouts", "Kontosperrungen"),
    summary: tr(
      "4740 = bloqueada, 4767 = desbloqueada. A causa mais comum é uma password antiga em cache.",
      "4740 = locked out, 4767 = unlocked. The most common cause is an old cached password.",
      "4740 = gesperrt, 4767 = entsperrt. Die häufigste Ursache ist ein altes zwischengespeichertes Kennwort."),
    concept: tr(
      "Após N falhas seguidas (política de lockout), a conta é bloqueada (4740, com CallerComputerName = máquina de onde vieram as falhas). O desbloqueio gera 4767: TargetUserName = conta afetada, SubjectUserName = quem desbloqueou.",
      "After N consecutive failures (lockout policy), the account is locked out (4740, with CallerComputerName = the machine the failures came from). Unlocking generates 4767: TargetUserName = affected account, SubjectUserName = who unlocked it.",
      "Nach N aufeinanderfolgenden Fehlversuchen (Sperrrichtlinie) wird das Konto gesperrt (4740, mit CallerComputerName = Rechner, von dem die Fehlversuche kamen). Das Entsperren erzeugt 4767: TargetUserName = betroffenes Konto, SubjectUserName = wer entsperrt hat."),
    why: tr(
      "Depois de uma mudança de password (4723), apps com a password antiga em cache (Outlook, drives mapeados) falham em intervalos regulares a partir do posto do próprio utilizador.",
      "After a password change (4723), apps with the old password cached (Outlook, mapped drives) fail at regular intervals from the user's own workstation.",
      "Nach einer Kennwortänderung (4723) schlagen Apps mit dem alten, zwischengespeicherten Kennwort (Outlook, zugeordnete Laufwerke) in regelmäßigen Abständen vom eigenen Arbeitsplatz des Benutzers aus fehl."),
    trap: tr(
      "Confundir quem desbloqueou (SubjectUserName) com a conta afetada.",
      "Confusing who unlocked it (SubjectUserName) with the affected account.",
      "Denjenigen, der entsperrt hat (SubjectUserName), mit dem betroffenen Konto zu verwechseln."),
    source: "Microsoft Learn — Events 4740, 4767, 4723",
  },
  {
    id: "l1-context",
    title: tr("Contexto decide: esta pessoa, esta máquina, esta hora", "Context decides: this person, this machine, this time", "Der Kontext entscheidet: diese Person, dieser Rechner, diese Zeit"),
    summary: tr(
      "O mesmo evento é normal ou malicioso conforme o contexto. Consulta sempre a Intel.",
      "The same event is normal or malicious depending on context. Always check the Intel.",
      "Dasselbe Ereignis ist je nach Kontext normal oder bösartig. Prüfe immer die Intel."),
    concept: tr(
      "Antes de decidir, responde: esta pessoa costuma fazer isto? A partir desta máquina/IP? A esta hora? Usa o inventário de ativos, a identidade (horário, viagens, MFA), os tickets do helpdesk e a reputação dos IPs.",
      "Before deciding, answer: does this person usually do this? From this machine/IP? At this time? Use the asset inventory, identity (schedule, travel, MFA), helpdesk tickets and IP reputation.",
      "Beantworte vor der Entscheidung: Macht diese Person das üblicherweise? Von diesem Rechner/dieser IP? Zu dieser Zeit? Nutze Asset-Inventar, Identität (Arbeitszeit, Reisen, MFA), Helpdesk-Tickets und IP-Reputation."),
    why: tr(
      "É o que separa um FP de um TP com o mesmo alerta. 'Na dúvida, escala' só quando a dúvida resiste à Intel.",
      "It's what separates an FP from a TP with the same alert. 'When in doubt, escalate' only when the doubt survives the Intel.",
      "Das trennt einen FP von einem TP bei demselben Alarm. „Im Zweifel eskalieren“ nur, wenn der Zweifel die Intel übersteht."),
    trap: tr(
      "Escalar tudo 'por segurança': gera fadiga de alertas no L2.",
      "Escalating everything 'to be safe': it causes alert fatigue at L2.",
      "Alles „sicherheitshalber“ zu eskalieren: Das erzeugt Alarmmüdigkeit im L2."),
    source: tr("Fluxo de triagem SOC L1", "SOC L1 triage workflow", "SOC-L1-Triage-Ablauf"),
  },
  {
    id: "l1-traps",
    title: tr("Armadilhas clássicas", "Classic traps", "Klassische Fallen"),
    summary: tr(
      "IP interno ≠ seguro. WorkstationName pode ser falso. Hora do alerta ≠ início do ataque.",
      "Internal IP ≠ safe. WorkstationName can be fake. Alert time ≠ attack start.",
      "Interne IP ≠ sicher. WorkstationName kann gefälscht sein. Alarmzeit ≠ Angriffsbeginn."),
    concept: tr(
      "1) IPs internos não são confiáveis por defeito (movimento lateral). 2) WorkstationName num 4625 de rede é enviado pelo cliente e pode ser falsificado. 3) O alerta dispara depois de acumular eventos: o ataque começou antes. 4) A severidade da regra não é a do incidente. 5) Contas e servidores afetados não são IOCs.",
      "1) Internal IPs are not trusted by default (lateral movement). 2) WorkstationName in a network 4625 is sent by the client and can be spoofed. 3) The alert fires after accumulating events: the attack started earlier. 4) The rule's severity is not the incident's. 5) Affected accounts and servers are not IOCs.",
      "1) Interne IPs sind nicht standardmäßig vertrauenswürdig (laterale Bewegung). 2) WorkstationName in einem Netzwerk-4625 wird vom Client gesendet und kann gefälscht sein. 3) Der Alarm löst erst nach mehreren Ereignissen aus: Der Angriff begann früher. 4) Der Schweregrad der Regel ist nicht der des Vorfalls. 5) Betroffene Konten und Server sind keine IOCs."),
    why: tr(
      "São os erros que mais aparecem na correção de casos reais de L1.",
      "These are the mistakes that show up most when reviewing real L1 cases.",
      "Das sind die Fehler, die bei der Auswertung echter L1-Fälle am häufigsten vorkommen."),
    source: tr("Boas práticas SOC L1", "SOC L1 best practices", "SOC-L1-Best-Practices"),
  },
];

const l1Quiz = (): QuizQ[] => [
  {
    q: tr("Um 4624 com LogonType 10 significa…", "A 4624 with LogonType 10 means…", "Ein 4624 mit LogonType 10 bedeutet …"),
    options: [
      tr("Logon de rede (SMB)", "Network logon (SMB)", "Netzwerkanmeldung (SMB)"),
      tr("Logon remoto interativo (RDP)", "Remote interactive logon (RDP)", "Remote-interaktive Anmeldung (RDP)"),
      tr("Tarefa agendada", "Scheduled task", "Geplante Aufgabe"),
    ],
    answer: 1,
    explain: tr("LogonType 10 = RemoteInteractive, ou seja, RDP.", "LogonType 10 = RemoteInteractive, i.e. RDP.", "LogonType 10 = RemoteInteractive, also RDP."),
  },
  {
    q: tr("SubStatus 0xC0000064 indica…", "SubStatus 0xC0000064 indicates…", "SubStatus 0xC0000064 bedeutet …"),
    options: [
      tr("Password errada", "Wrong password", "Falsches Kennwort"),
      tr("Conta bloqueada", "Account locked out", "Konto gesperrt"),
      tr("Utilizador inexistente", "Nonexistent user", "Benutzer existiert nicht"),
    ],
    answer: 2,
    explain: tr("0xC0000064 = o utilizador não existe — sinal de enumeração.", "0xC0000064 = the user does not exist — a sign of enumeration.", "0xC0000064 = der Benutzer existiert nicht — ein Zeichen für Enumeration."),
  },
  {
    q: tr("Num password spraying com sucesso, a conta comprometida é…", "In a successful password spraying, the compromised account is…", "Bei erfolgreichem Password-Spraying ist das kompromittierte Konto …"),
    options: [
      tr("A que tem mais falhas", "The one with the most failures", "das mit den meisten Fehlversuchen"),
      tr("A que não aparece nas falhas e tem um 4624 do mesmo IP", "The one that does not appear in the failures and has a 4624 from the same IP", "das, das nicht in den Fehlversuchen auftaucht und ein 4624 von derselben IP hat"),
      tr("A primeira tentada", "The first one tried", "das zuerst versuchte"),
    ],
    answer: 1,
    explain: tr("A password estava certa para essa conta, por isso ela não falhou.", "The password was right for that account, so it did not fail.", "Das Kennwort war für dieses Konto richtig, daher gab es keinen Fehlversuch."),
  },
];

const l1Tutorials = (): Partial<Record<StepKey, Tutorial>> => ({
  decision: {
    full: tr(
      "Responde ao losango 'É normal?': 1) Houve sucesso (4624) da origem suspeita? 2) A Intel explica o comportamento (ticket, viagem, tarefa agendada)? 3) Houve atividade depois do login (4688)? Se há evidência maliciosa → TP. Se a Intel explica tudo → FP. Só se a dúvida resistir à investigação → Dúvida.",
      "Answer the 'Is it normal?' diamond: 1) Was there a success (4624) from the suspicious source? 2) Does the Intel explain the behaviour (ticket, travel, scheduled task)? 3) Was there activity after the login (4688)? If there is malicious evidence → TP. If the Intel explains everything → FP. Only if the doubt survives the investigation → Doubt.",
      "Beantworte die Raute „Ist es normal?“: 1) Gab es einen Erfolg (4624) von der verdächtigen Quelle? 2) Erklärt die Intel das Verhalten (Ticket, Reise, geplante Aufgabe)? 3) Gab es Aktivität nach der Anmeldung (4688)? Bei bösartiger Evidenz → TP. Erklärt die Intel alles → FP. Nur wenn der Zweifel die Untersuchung übersteht → Zweifel."),
    short: tr(
      "Sucesso da origem suspeita? A Intel explica? Atividade pós-login?",
      "Success from the suspicious source? Does the Intel explain it? Post-login activity?",
      "Erfolg von der verdächtigen Quelle? Erklärt die Intel es? Aktivität nach der Anmeldung?"),
    card: "l1-context",
  },
  severity: {
    full: tr(
      "Parte da severidade do alerta e ajusta com o que encontraste: só tentativas → baixa/média; compromisso confirmado → alta; compromisso + atividade (reconhecimento, privilégios) num ativo crítico → crítica. Num FP, a severidade final é baixa.",
      "Start from the alert's severity and adjust with what you found: only attempts → low/medium; confirmed compromise → high; compromise + activity (reconnaissance, privileges) on a critical asset → critical. In an FP, the final severity is low.",
      "Gehe vom Schweregrad des Alarms aus und passe ihn an deine Funde an: nur Versuche → niedrig/mittel; bestätigte Kompromittierung → hoch; Kompromittierung + Aktivität (Aufklärung, Rechte) auf einem kritischen Asset → kritisch. Bei einem FP ist der endgültige Schweregrad niedrig."),
    short: tr(
      "Severidade do incidente = impacto confirmado, não a da regra.",
      "Incident severity = confirmed impact, not the rule's.",
      "Schweregrad des Vorfalls = bestätigte Auswirkung, nicht die der Regel."),
    card: "l1-traps",
  },
  who: {
    full: tr(
      "Procura a conta no centro do incidente. Se houve compromisso, é a conta do 4624 vindo da origem suspeita (num 4625 a conta é só o alvo). No 4767, TargetUserName é a conta afetada e SubjectUserName é quem agiu.",
      "Look for the account at the centre of the incident. If there was a compromise, it is the account in the 4624 from the suspicious source (in a 4625 the account is only the target). In a 4767, TargetUserName is the affected account and SubjectUserName is who acted.",
      "Suche das Konto im Zentrum des Vorfalls. Bei einer Kompromittierung ist es das Konto im 4624 von der verdächtigen Quelle (im 4625 ist das Konto nur das Ziel). Im 4767 ist TargetUserName das betroffene Konto und SubjectUserName derjenige, der gehandelt hat."),
    short: tr(
      "A conta do 4624 da origem suspeita, ou a dos 4625 do alerta.",
      "The account in the 4624 from the suspicious source, or in the alert's 4625s.",
      "Das Konto im 4624 der verdächtigen Quelle oder in den 4625 des Alarms."),
    card: "l1-events",
  },
  when: {
    full: tr(
      "O 'Quando' é o INÍCIO da atividade, não a hora do alerta. Filtra pela origem (IP) ou pela conta, ordena por tempo e toca no timestamp do primeiro evento relevante.",
      "The 'When' is the START of the activity, not the alert time. Filter by source (IP) or account, sort by time and tap the timestamp of the first relevant event.",
      "Das „Wann“ ist der BEGINN der Aktivität, nicht die Alarmzeit. Filtere nach Quelle (IP) oder Konto, sortiere nach Zeit und tippe auf den Zeitstempel des ersten relevanten Ereignisses."),
    short: tr(
      "Primeiro evento relevante — não a hora do alerta.",
      "First relevant event — not the alert time.",
      "Erstes relevantes Ereignis — nicht die Alarmzeit."),
    card: "l1-traps",
  },
  where: {
    full: tr(
      "Precisas de dois valores: o destino (o host afetado = o agente que gerou os logs) e a origem (o IP no campo IpAddress). agent.ip é o IP do próprio servidor, não a origem. WorkstationName pode ser falsificado.",
      "You need two values: the destination (the affected host = the agent that generated the logs) and the source (the IP in the IpAddress field). agent.ip is the server's own IP, not the source. WorkstationName can be spoofed.",
      "Du brauchst zwei Werte: das Ziel (der betroffene Host = der Agent, der die Logs erzeugt hat) und die Quelle (die IP im Feld IpAddress). agent.ip ist die IP des Servers selbst, nicht die Quelle. WorkstationName kann gefälscht sein."),
    short: tr("Destino = agente; origem = IpAddress.", "Destination = agent; source = IpAddress.", "Ziel = Agent; Quelle = IpAddress."),
    card: "l1-traps",
  },
  what: {
    full: tr(
      "Classifica o padrão: muitas tentativas numa conta (brute force), 1 tentativa em muitas contas (spraying), sucesso sem falhas (credenciais roubadas) ou causa benigna (password em cache, tarefa com password expirada, viagem).",
      "Classify the pattern: many attempts on one account (brute force), 1 attempt on many accounts (spraying), success without failures (stolen credentials) or a benign cause (cached password, task with an expired password, travel).",
      "Klassifiziere das Muster: viele Versuche auf ein Konto (Brute Force), 1 Versuch auf viele Konten (Spraying), Erfolg ohne Fehlversuche (gestohlene Anmeldedaten) oder eine harmlose Ursache (zwischengespeichertes Kennwort, Aufgabe mit abgelaufenem Kennwort, Reise)."),
    short: tr(
      "Brute force, spraying, credenciais roubadas ou causa benigna?",
      "Brute force, spraying, stolen credentials or a benign cause?",
      "Brute Force, Spraying, gestohlene Anmeldedaten oder harmlose Ursache?"),
    card: "l1-patterns",
  },
  why: {
    full: tr(
      "A justificação certa combina vários indicadores (origem + contexto + comportamento). Desconfia de razões com um só fator: 'IP interno', 'IP estrangeiro', 'muitas falhas', 'não houve falhas'.",
      "The right justification combines several indicators (source + context + behaviour). Be wary of single-factor reasons: 'internal IP', 'foreign IP', 'many failures', 'no failures'.",
      "Die richtige Begründung kombiniert mehrere Indikatoren (Quelle + Kontext + Verhalten). Misstraue Gründen mit nur einem Faktor: „interne IP“, „ausländische IP“, „viele Fehlversuche“, „keine Fehlversuche“."),
    short: tr(
      "Combina indicadores; um só fator não chega.",
      "Combine indicators; a single factor isn't enough.",
      "Kombiniere Indikatoren; ein einzelner Faktor reicht nicht."),
    card: "l1-context",
  },
  iocs: {
    full: tr(
      "IOCs são artefactos do atacante que podes bloquear ou procurar noutros sistemas: IPs, domínios, hashes. A conta comprometida e o servidor afetado são vítimas, não IOCs. Num FP não há IOCs.",
      "IOCs are attacker artefacts you can block or hunt for in other systems: IPs, domains, hashes. The compromised account and the affected server are victims, not IOCs. An FP has no IOCs.",
      "IOCs sind Artefakte des Angreifers, die du blockieren oder in anderen Systemen suchen kannst: IPs, Domains, Hashes. Das kompromittierte Konto und der betroffene Server sind Opfer, keine IOCs. Bei einem FP gibt es keine IOCs."),
    short: tr(
      "Só artefactos do atacante. FP → nenhum.",
      "Attacker artefacts only. FP → none.",
      "Nur Artefakte des Angreifers. FP → keine."),
    card: "l1-traps",
  },
});

// ---------------------------------------------------------------- níveis
const soon = (n: number, title: string, subtitle: string, helpMode: Level["helpMode"]): Level => ({
  n, title, subtitle, available: false, families: [], helpMode, cards: [], quiz: [], tutorials: {},
});

export const getLevels = perLang((): Level[] => [
  {
    n: 1,
    title: tr("Autenticação", "Authentication", "Authentifizierung"),
    subtitle: tr(
      "Brute force, spraying, bloqueios, logins anómalos",
      "Brute force, spraying, lockouts, anomalous logins",
      "Brute Force, Spraying, Sperrungen, auffällige Anmeldungen"),
    available: true, helpMode: "full",
    families: ["l1-bf-success", "l1-lockout-pwchange", "l1-spray-success", "l1-svc-expired", "l1-offhours-login", "l1-travel-login"],
    cards: l1Cards(), quiz: l1Quiz(), tutorials: l1Tutorials(),
  },
  soon(2, "Phishing",
    tr("Cabeçalhos, URLs, anexos, simulações internas", "Headers, URLs, attachments, internal simulations", "Header, URLs, Anhänge, interne Simulationen"), "full"),
  soon(3, tr("Endpoint e malware", "Endpoint and malware", "Endpoint und Malware"),
    tr("Árvore de processos, PowerShell, persistência", "Process tree, PowerShell, persistence", "Prozessbaum, PowerShell, Persistenz"), "short"),
  soon(4, tr("Aplicações web", "Web applications", "Webanwendungen"),
    tr("SQLi, XSS, path traversal, scanners", "SQLi, XSS, path traversal, scanners", "SQLi, XSS, Path Traversal, Scanner"), "short"),
  soon(5, tr("Movimento lateral", "Lateral movement", "Laterale Bewegung"),
    tr("PsExec, Pass-the-Hash, acesso ao LSASS", "PsExec, Pass-the-Hash, LSASS access", "PsExec, Pass-the-Hash, LSASS-Zugriff"), "none"),
  soon(6, tr("Incidentes encadeados", "Chained incidents", "Verkettete Vorfälle"),
    tr("Ransomware do email à encriptação · modo turno", "Ransomware from email to encryption · shift mode", "Ransomware von der E-Mail bis zur Verschlüsselung · Schichtmodus"), "none"),
]);

export const getLevel = (n: number) => getLevels().find(l => l.n === n);
export const levelOfFamily = (family: string) => getLevels().find(l => l.families.includes(family));
export const cardById = (id: string) => getLevels().flatMap(l => l.cards).find(c => c.id === id);

/** Regra de domínio de um caso: ≥80 pontos e decisão certa (zero FN). */
export const PASS_SCORE = 80;

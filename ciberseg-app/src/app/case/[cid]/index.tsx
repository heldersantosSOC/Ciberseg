// Caso: atribuir → investigar (Alerta · Playbook · Logs · Intel) → classificar.
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { AlertCard, FlowBar, IntelPanel, LogsPanel, PlaybookPanel, lookup } from "@/components/soc";
import { Button, Callout, IconButton, Mono, Muted, Screen, Segmented, Sheet, T, TopBar } from "@/components/ui";
import { getLevel } from "@/content/levels";
import { tr } from "@/i18n";
import { getCase } from "@/engine";
import { fmtVal } from "@/lib/grade";
import { useApp } from "@/lib/store";
import type { Session } from "@/lib/types";

const tabs = (): [Session["tab"], string][] => [["alert", tr("Alerta", "Alert", "Alarm")], ["playbook", "Playbook"], ["logs", "Logs"], ["intel", "Intel"]];

const workspaceHelp = () => [
  tr("Alerta — o que a regra detetou. É o ponto de partida, não a conclusão.", "Alert — what the rule detected. It is the starting point, not the conclusion.", "Alarm — was die Regel erkannt hat. Das ist der Ausgangspunkt, nicht das Ergebnis."),
  tr("Playbook — o resumo da teoria do nível. Usa-o como checklist.", "Playbook — the summary of the level's theory. Use it as a checklist.", "Playbook — die Zusammenfassung der Theorie des Levels. Nutze sie als Checkliste."),
  tr("Logs — eventos ±30 min à volta do alerta. Filtra com os chips; toca num valor sublinhado para filtrar ou consultar a Intel.", "Logs — events ±30 min around the alert. Filter with the chips; tap an underlined value to filter or look it up in the Intel.", "Logs — Ereignisse ±30 Min. um den Alarm. Filtere mit den Chips; tippe auf einen unterstrichenen Wert, um zu filtern oder in der Intel nachzuschlagen."),
  tr("Intel — reputação de IPs, inventário de ativos, identidade dos utilizadores e tickets. Pesquisa qualquer valor.", "Intel — IP reputation, asset inventory, user identity and tickets. Search any value.", "Intel — IP-Reputation, Asset-Inventar, Benutzeridentität und Tickets. Suche nach beliebigen Werten."),
  tr("Quando tiveres evidência suficiente, toca em 'Classificar o caso'. Podes sempre rever a evidência durante as perguntas (lupa).", "When you have enough evidence, tap 'Classify the case'. You can always review the evidence during the questions (magnifier).", "Wenn du genug Evidenz hast, tippe auf „Fall klassifizieren“. Du kannst die Evidenz während der Fragen jederzeit erneut ansehen (Lupe)."),
];

export default function CaseScreen() {
  const { cid } = useLocalSearchParams<{ cid: string }>();
  const kase = getCase(cid);
  const { session, updateSession } = useApp();
  const [pivot, setPivot] = useState<string | null>(null);
  const [help, setHelp] = useState(false);

  if (!kase) return <Screen header={<TopBar title={tr("Caso", "Case", "Fall")} back />}><Muted>{tr("Este caso não existe.", "This case does not exist.", "Dieser Fall existiert nicht.")}</Muted></Screen>;
  const s = session(kase.id);
  const lv = getLevel(kase.level);
  const setTab = (tab: Session["tab"]) =>
    updateSession(kase.id, x => ({ ...x, tab, visited: x.visited.includes(tab) ? x.visited : [...x.visited, tab] }));
  const helpBtn = lv?.helpMode !== "none"
    ? <IconButton icon="help" label={tr("Ajuda", "Help", "Hilfe")} onPress={() => { setHelp(true); updateSession(kase.id, x => ({ ...x, helpUsed: x.helpUsed + 1 })); }} />
    : undefined;
  const helpSheet = (
    <Sheet visible={help} onClose={() => setHelp(false)} title={tr("Como investigar um caso", "How to investigate a case", "Wie man einen Fall untersucht")}>
      {workspaceHelp().map((h, i) => <T key={i} style={{ fontSize: 14, lineHeight: 20 }}>{i + 1}. {h}</T>)}
      <Callout tone="gold">{tr("Fluxo: Priorizar → Atribuir → Ler alerta → Playbook → Investigar → Decidir → Documentar.", "Flow: Prioritise → Assign → Read alert → Playbook → Investigate → Decide → Document.", "Ablauf: Priorisieren → Zuweisen → Alarm lesen → Playbook → Untersuchen → Entscheiden → Dokumentieren.")}</Callout>
    </Sheet>
  );

  if (!s.assigned) {
    return (
      <Screen
        header={<><TopBar title={kase.title} sub={tr("Por atribuir", "Unassigned", "Nicht zugewiesen")} back right={helpBtn} /><FlowBar s={s} /></>}
        footer={<Button kind="gold" label={tr("Atribuir a mim", "Assign to me", "Mir zuweisen")} style={{ flex: 1 }}
          onPress={() => updateSession(kase.id, x => ({ ...x, assigned: true, tab: "alert", visited: [...new Set([...x.visited, "alert"])] }))} />}
      >
        <AlertCard c={kase} ctx={{ mode: "view" }} />
        <Callout>{tr("Este alerta está na fila sem dono. Atribui-o a ti antes de investigar — num SOC real evita que dois analistas trabalhem o mesmo caso.", "This alert is in the queue with no owner. Assign it to yourself before investigating — in a real SOC this prevents two analysts from working the same case.", "Dieser Alarm liegt ohne Besitzer in der Warteschlange. Weise ihn dir zu, bevor du ihn untersuchst — in einem echten SOC verhindert das, dass zwei Analysten denselben Fall bearbeiten.")}</Callout>
        {helpSheet}
      </Screen>
    );
  }

  const ctx = { mode: "pivot" as const, onPivot: setPivot };
  return (
    <Screen
      header={<><TopBar title={kase.title} sub={tr("Atribuído a ti · em investigação", "Assigned to you · under investigation", "Dir zugewiesen · in Untersuchung")} back right={helpBtn} /><FlowBar s={s} /></>}
      footer={<Button label={tr("Classificar o caso →", "Classify the case →", "Fall klassifizieren →")} style={{ flex: 1 }} onPress={() => router.push(`/case/${kase.id}/questions`)} />}
    >
      <Segmented options={tabs()} value={s.tab} onChange={setTab} />
      {s.tab === "alert" && <AlertCard c={kase} ctx={ctx} />}
      {s.tab === "playbook" && <PlaybookPanel c={kase} />}
      {s.tab === "logs" && <LogsPanel c={kase} ctx={ctx} />}
      {s.tab === "intel" && <IntelPanel c={kase} />}

      <Sheet visible={!!pivot} onClose={() => setPivot(null)} title={tr("Valor selecionado", "Selected value", "Ausgewählter Wert")}>
        <Mono selectable style={{ fontSize: 14 }}>{pivot ? fmtVal(pivot) : ""}</Mono>
        <Button kind="ghost" label={tr("Filtrar logs por este valor", "Filter logs by this value", "Logs nach diesem Wert filtern")} onPress={() => {
          const v = pivot!;
          updateSession(kase.id, x => ({ ...x, filter: v, tab: "logs", visited: [...new Set([...x.visited, "logs"])] }));
          setPivot(null);
        }} />
        <Button label={tr("Consultar Intel", "Look up in Intel", "In Intel nachschlagen")} onPress={() => {
          const v = pivot!;
          updateSession(kase.id, x => ({ ...lookup(x, v), tab: "intel" }));
          setPivot(null);
        }} />
      </Sheet>
      {helpSheet}
    </Screen>
  );
}

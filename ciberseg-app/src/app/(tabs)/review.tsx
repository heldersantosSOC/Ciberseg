// Revisão: matriz de precisão, passos onde falhas mais e famílias por dominar.
import { router } from "expo-router";
import { View } from "react-native";

import { Badge, Button, Card, Logo, Mono, Muted, ProgressBar, Screen, SectionTitle, T, TopBar } from "@/components/ui";
import { levelOfFamily } from "@/content/levels";
import { tr } from "@/i18n";
import { FAMILIES, getCase } from "@/engine";
import { gradeCase } from "@/lib/grade";
import { useApp, useColors, useProgress } from "@/lib/store";

export default function Review() {
  const c = useColors();
  const { data } = useApp();
  const p = useProgress();
  const m = p.metrics;

  const freq: Record<string, number> = {};
  for (const a of data.attempts) {
    const k = getCase(a.cid); if (!k) continue;
    for (const r of gradeCase(k, a.answers, a.hints).results) if (r.status !== "ok") freq[r.label] = (freq[r.label] ?? 0) + 1;
  }
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <Screen header={<TopBar title={tr("Revisão", "Review", "Auswertung")} sub={tr("Desempenho e o que falta dominar", "Performance and what's left to master", "Leistung und was noch fehlt")} />}>
      {m.total === 0 ? (
        <View style={{ alignItems: "center", gap: 10, paddingVertical: 40 }}>
          <View style={{ opacity: 0.5 }}><Logo size={40} /></View>
          <T style={{ fontWeight: "700" }}>{tr("Ainda sem casos resolvidos", "No cases solved yet", "Noch keine Fälle gelöst")}</T>
          <Muted style={{ textAlign: "center" }}>{tr("As tuas métricas e erros aparecem aqui.", "Your metrics and mistakes show up here.", "Deine Kennzahlen und Fehler erscheinen hier.")}</Muted>
        </View>
      ) : (
        <>
          <SectionTitle>{tr("Matriz de decisões", "Decision matrix", "Entscheidungsmatrix")}</SectionTitle>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Cell n={m.tpOk} label={tr("TP detetados", "TPs detected", "TPs erkannt")} color={c.ok} />
            <Cell n={m.fpOk} label={tr("FP bem fechados", "FPs correctly closed", "FPs korrekt geschlossen")} color={c.ok} />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Cell n={m.fn} label={tr("Ataques perdidos (FN)", "Missed attacks (FN)", "Verpasste Angriffe (FN)")} color={c.bad} />
            <Cell n={m.overEscalated} label={tr("FP escalados", "FPs escalated", "FPs eskaliert")} color={c.warn} />
            <Cell n={m.doubt} label={tr("Dúvidas", "Doubts", "Zweifel")} color={c.muted} />
          </View>
          <Muted style={{ fontSize: 12 }}>{tr("O mais grave é o FN: fechar um ataque real. Escalar FPs gera fadiga de alertas no L2.", "The worst is the FN: closing a real attack. Escalating FPs causes alert fatigue at L2.", "Am schlimmsten ist der FN: einen echten Angriff zu schließen. Das Eskalieren von FPs erzeugt Alarmmüdigkeit im L2.")}</Muted>
          <Card style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Muted>{tr("Pistas usadas", "Hints used", "Genutzte Hinweise")}: <T style={{ fontWeight: "700", fontSize: 13 }}>{String(m.hints)}</T></Muted>
            <Muted>{tr("Ajudas \"?\"", "\"?\" helps", "„?“-Hilfen")}: <T style={{ fontWeight: "700", fontSize: 13 }}>{String(m.help)}</T></Muted>
          </Card>
        </>
      )}

      {top.length ? (
        <Card style={{ gap: 10 }}>
          <SectionTitle>{tr("Onde falhas mais", "Where you fail most", "Wo du am häufigsten scheiterst")}</SectionTitle>
          {top.map(([l, n]) => (
            <View key={l} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <T style={{ width: 90, fontSize: 13 }}>{l}</T>
              <View style={{ flex: 1 }}><ProgressBar value={n / top[0][1]} color={c.bad} /></View>
              <Mono style={{ width: 22, textAlign: "right", fontWeight: "700" }}>{String(n)}</Mono>
            </View>
          ))}
        </Card>
      ) : null}

      {p.pendingFamilies.length ? <SectionTitle>{tr("Por dominar", "Still to master", "Noch zu meistern")}</SectionTitle> : null}
      {p.pendingFamilies.map(f => {
        const tries = data.attempts.filter(a => a.family === f);
        const last = tries[tries.length - 1];
        const lv = levelOfFamily(f);
        const k = getCase(last.cid);
        return (
          <Card key={f} style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Mono style={{ color: c.faint, fontSize: 11.5 }}>{tr("Nível", "Level", "Level")} {lv?.n} · {FAMILIES[f as keyof typeof FAMILIES]?.label}</Mono>
                <T style={{ fontWeight: "700" }}>{k?.alert.rule_description}</T>
                <Muted style={{ fontSize: 12 }}>{tries.length} {tries.length > 1 ? tr("tentativas", "attempts", "Versuche") : tr("tentativa", "attempt", "Versuch")}</Muted>
              </View>
              <Badge label={`${last.score}/100`} color={last.score >= 60 ? c.sev.medium : c.sev.high} bg={last.score >= 60 ? c.sevBg.medium : c.sevBg.high} />
            </View>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Button kind="ghost" label={tr("Ver correção", "View feedback", "Auswertung ansehen")} style={{ flex: 1, minHeight: 44 }} onPress={() => router.push(`/result/${last.cid}`)} />
              <Button label={tr("Nova variante", "New variant", "Neue Variante")} style={{ flex: 1, minHeight: 44 }} onPress={() => router.push(`/case/${data.familyCid[f]}`)} />
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}

function Cell({ n, label, color }: { n: number; label: string; color: string }) {
  return (
    <Card style={{ flex: 1, alignItems: "center", paddingVertical: 12, gap: 2 }}>
      <T style={{ fontSize: 24, fontWeight: "800", lineHeight: 30, color }}>{String(n)}</T>
      <Muted style={{ fontSize: 11, textAlign: "center" }}>{label}</Muted>
    </Card>
  );
}

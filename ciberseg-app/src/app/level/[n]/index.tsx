// Nível: briefing, teoria e fila de alertas (uma variante por família).
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect } from "react";
import { View } from "react-native";

import { SevStripe } from "@/components/soc";
import { Badge, Button, Card, Icon, Mono, Muted, Screen, SectionTitle, T, TopBar, sevColors } from "@/components/ui";
import { getLevel } from "@/content/levels";
import { tr } from "@/i18n";
import { getCase } from "@/engine";
import { SEV_LABEL, SEV_ORDER, hhmmss } from "@/lib/grade";
import { useApp, useColors, useProgress } from "@/lib/store";

const autoShown = new Set<number>();

export default function LevelScreen() {
  const { n } = useLocalSearchParams<{ n: string }>();
  const lv = getLevel(Number(n));
  const c = useColors();
  const { data, cidFor } = useApp();
  const p = useProgress();

  // garante que cada família tem uma variante atribuída (fora do render)
  useEffect(() => { lv?.families.forEach(f => { if (!data.familyCid[f]) cidFor(f); }); }, [lv, data.familyCid, cidFor]);

  // primeira entrada no nível → briefing (só uma vez por sessão da app)
  useFocusEffect(useCallback(() => {
    if (lv?.available && !data.briefingSeen[lv.n] && !autoShown.has(lv.n)) {
      autoShown.add(lv.n);
      router.push(`/level/${lv.n}/briefing`);
    }
  }, [lv, data.briefingSeen]));

  if (!lv) return <Screen header={<TopBar title={tr("Nível", "Level", "Level")} back />}><Muted>{tr("Nível inexistente.", "Level does not exist.", "Level existiert nicht.")}</Muted></Screen>;

  const items = lv.families
    .map(f => ({ f, cid: data.familyCid[f], kase: getCase(data.familyCid[f]) }))
    .filter(x => x.kase)
    .sort((a, b) => SEV_ORDER[a.kase!.alert.severity] - SEV_ORDER[b.kase!.alert.severity] || a.kase!.alert.ts.slice(11).localeCompare(b.kase!.alert.ts.slice(11)));
  const doneN = lv.families.filter(f => p.mastered.has(f)).length;

  return (
    <Screen header={<TopBar title={`${tr("Nível", "Level", "Level")} ${lv.n} · ${lv.title}`} sub={`${doneN}/${lv.families.length} ${tr("casos dominados", "cases mastered", "Fälle gemeistert")}`} back />}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button kind="ghost" label="Briefing" style={{ flex: 1, minHeight: 44 }} onPress={() => router.push(`/level/${lv.n}/briefing`)} />
        <Button kind="ghost" label={tr("Teoria completa", "Full theory", "Vollständige Theorie")} style={{ flex: 1, minHeight: 44 }} onPress={() => router.push(`/theory/${lv.n}`)} />
      </View>

      <SectionTitle right={<Muted style={{ fontSize: 12 }}>{tr("ordenada por severidade", "sorted by severity", "nach Schweregrad sortiert")}</Muted>}>{tr("Fila de alertas", "Alert queue", "Alarmwarteschlange")}</SectionTitle>
      {items.map(({ f, cid, kase }) => {
        const k = kase!;
        const tries = data.attempts.filter(a => a.family === f);
        const last = tries[tries.length - 1];
        const mastered = p.mastered.has(f);
        const sc = sevColors(c, k.alert.severity);
        const status = mastered ? { l: "✓ " + tr("Dominado", "Mastered", "Gemeistert"), c: c.sev.low, b: c.sevBg.low }
          : last ? { l: tr("Nova variante", "New variant", "Neue Variante"), c: c.sev.medium, b: c.sevBg.medium }
          : { l: tr("Novo", "New", "Neu"), c: c.muted, b: c.surface3 };
        return (
          <Card key={f} onPress={() => router.push(`/case/${cid}`)} style={{ padding: 0, flexDirection: "row", alignItems: "center", gap: 12, overflow: "hidden" }}>
            <SevStripe sev={k.alert.severity} />
            <View style={{ flex: 1, paddingVertical: 12, gap: 4 }}>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <Badge label={SEV_LABEL[k.alert.severity]} color={sc.color} bg={sc.bg} />
                <Badge label={status.l} color={status.c} bg={status.b} />
              </View>
              <T style={{ fontWeight: "600" }}>{k.alert.rule_description}</T>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Mono style={{ color: c.muted, fontSize: 12 }}>{k.alert.agent}</Mono>
                <Muted style={{ fontSize: 12 }}>{hhmmss(k.alert.ts)} UTC</Muted>
                {tries.length ? <Muted style={{ fontSize: 12 }}>{tries.length} {tries.length > 1 ? tr("tentativas", "attempts", "Versuche") : tr("tentativa", "attempt", "Versuch")}</Muted> : null}
              </View>
            </View>
            <View style={{ paddingRight: 12 }}><Icon name="chev" size={18} color={c.faint} /></View>
          </Card>
        );
      })}
      <Muted style={{ fontSize: 12, textAlign: "center" }}>
        {tr("Cada alerta é gerado de novo depois de o fechares: nunca repetes o mesmo caso. Há TPs e FPs misturados.", "Each alert is regenerated after you close it: you never repeat the same case. TPs and FPs are mixed.", "Jeder Alarm wird nach dem Schließen neu erzeugt: Du wiederholst nie denselben Fall. TPs und FPs sind gemischt.")}
      </Muted>
    </Screen>
  );
}

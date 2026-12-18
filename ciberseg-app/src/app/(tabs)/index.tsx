// Início: perfil, nível atual e mapa de níveis.
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Badge, Button, Card, Icon, Muted, ProgressBar, Screen, SectionTitle, T } from "@/components/ui";
import { getLevels } from "@/content/levels";
import { tr } from "@/i18n";
import { useApp, useColors, useProgress } from "@/lib/store";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data } = useApp();
  const p = useProgress();
  const LEVELS = getLevels();
  const cur = LEVELS.find(l => l.n === p.currentLevel)!;
  const done = cur.families.filter(f => p.mastered.has(f)).length;
  const m = p.metrics;
  const decided = m.tpOk + m.fpOk + m.fn + m.overEscalated + m.doubt;
  const precision = decided ? Math.round(((m.tpOk + m.fpOk) / decided) * 100) : null;

  return (
    <Screen header={
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderBottomColor: c.border }}>
        <Avatar id={data.profile?.avatar ?? "shield"} size={44} ring={c.gold} />
        <View style={{ flex: 1 }}>
          <T style={{ fontSize: 17, fontWeight: "700" }}>{tr("Olá", "Hello", "Hallo")}, {data.profile?.name}</T>
          <Muted style={{ fontSize: 12 }}>{tr("Analista SOC L1", "SOC L1 Analyst", "SOC-L1-Analyst")} · {tr("Nível", "Level", "Level")} {p.currentLevel}</Muted>
        </View>
      </View>
    }>
      <View style={{ padding: 16, borderRadius: 20, backgroundColor: c.brand, gap: 10 }}>
        <Text style={{ color: "#D7DBFF", fontSize: 12, fontWeight: "700", letterSpacing: 0.8 }}>{tr("NÍVEL", "LEVEL", "LEVEL")} {cur.n} · {tr("EM CURSO", "IN PROGRESS", "LÄUFT")}</Text>
        <Text style={{ color: c.white, fontSize: 20, fontWeight: "800" }}>{cur.title}</Text>
        <Text style={{ color: "#D7DBFF", fontSize: 13 }}>{cur.subtitle}</Text>
        <ProgressBar value={done / cur.families.length} color={c.gold} />
        <Text style={{ color: c.white, fontSize: 12.5 }}>{done} {tr("de", "of", "von")} {cur.families.length} {tr("casos dominados", "cases mastered", "Fälle gemeistert")}</Text>
        <Button kind="gold" label={done === 0 && m.total === 0 ? tr("Começar", "Start", "Starten") : tr("Continuar", "Continue", "Weiter")} onPress={() => router.push(`/level/${cur.n}`)} />
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Stat value={String(m.total)} label={tr("Casos feitos", "Cases done", "Erledigte Fälle")} />
        <Stat value={precision != null ? `${precision}%` : "—"} label={tr("Decisões certas", "Correct decisions", "Richtige Entscheidungen")} />
        <Stat value={String(m.fn)} label={tr("Ataques perdidos", "Missed attacks", "Verpasste Angriffe")} color={m.fn ? c.bad : undefined} />
      </View>

      <SectionTitle>{tr("Níveis", "Levels", "Levels")}</SectionTitle>
      {LEVELS.map(l => {
        const open = p.unlocked(l.n);
        const mastered = l.families.length > 0 && l.families.every(f => p.mastered.has(f));
        const n = l.families.filter(f => p.mastered.has(f)).length;
        return (
          <Pressable key={l.n} disabled={!open} onPress={() => router.push(`/level/${l.n}`)}>
            <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, opacity: open ? 1 : 0.55 }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: mastered ? c.ok + "33" : open ? c.brandSoft : c.surface3 }}>
                <T style={{ fontWeight: "800", color: mastered ? c.ok : open ? c.brandHi : c.faint }}>{mastered ? "✓" : String(l.n)}</T>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontWeight: "700" }}>{l.title}</T>
                <Muted style={{ fontSize: 12 }}>{l.subtitle}</Muted>
              </View>
              {!l.available ? <Badge label={tr("Em breve", "Coming soon", "Demnächst")} color={c.muted} bg={c.surface3} />
                : !open ? <Badge label={"🔒 " + tr("Bloqueado", "Locked", "Gesperrt")} color={c.muted} bg={c.surface3} />
                : <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Muted style={{ fontSize: 12 }}>{n}/{l.families.length}</Muted><Icon name="chev" size={18} color={c.faint} />
                  </View>}
            </Card>
          </Pressable>
        );
      })}
      <Muted style={{ fontSize: 12, textAlign: "center" }}>{tr("Para desbloquear o nível seguinte: cada caso com ≥80 pontos e a decisão certa.", "To unlock the next level: every case with ≥80 points and the right decision.", "Um das nächste Level freizuschalten: jeder Fall mit ≥80 Punkten und der richtigen Entscheidung.")}</Muted>
    </Screen>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <Card style={{ flex: 1, alignItems: "center", paddingVertical: 12 }}>
      <T style={{ fontSize: 22, fontWeight: "800", lineHeight: 28, color }}>{value}</T>
      <Muted style={{ fontSize: 11, textAlign: "center" }}>{label}</Muted>
    </Card>
  );
}

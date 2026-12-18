// Teoria completa do nível (mesmos cartões do briefing, com todo o detalhe).
import { useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import { Card, Muted, Screen, T, TopBar } from "@/components/ui";
import { getLevel } from "@/content/levels";
import { tr } from "@/i18n";
import { useColors } from "@/lib/store";
import { mono } from "@/theme/colors";

export default function Theory() {
  const { n, card } = useLocalSearchParams<{ n: string; card?: string }>();
  const lv = getLevel(Number(n));
  const c = useColors();
  if (!lv) return null;

  return (
    <Screen header={<TopBar title={`${tr("Teoria", "Theory", "Theorie")} · ${tr("Nível", "Level", "Level")} ${lv.n}`} sub={lv.title} back />}>
      {lv.cards.length === 0 ? <Muted>{tr("Conteúdo em preparação.", "Content in preparation.", "Inhalt in Vorbereitung.")}</Muted> : null}
      {lv.cards.map((k, i) => (
        <Card key={k.id} style={{ gap: 10, borderColor: card === k.id ? c.gold : c.border, borderWidth: card === k.id ? 2 : 1 }}>
          <Text style={{ color: c.accent, fontSize: 12, fontWeight: "700" }}>{i + 1} · {k.title.toUpperCase()}</Text>
          <T style={{ fontSize: 14.5, lineHeight: 21 }}>{k.concept}</T>
          <Section label={tr("Porque importa ao L1", "Why it matters to L1", "Warum es für L1 wichtig ist")} text={k.why} />
          {k.example ? (
            <ScrollView horizontal style={{ backgroundColor: c.codeBg, borderRadius: 10 }}>
              <Text style={{ fontFamily: mono, fontSize: 11.5, lineHeight: 18, color: c.codeText, padding: 12 }}>{k.example}</Text>
            </ScrollView>
          ) : null}
          {k.trap ? <Section label={"⚠️ " + tr("Armadilha", "Trap", "Falle")} text={k.trap} /> : null}
          <Muted style={{ fontSize: 11.5 }}>{tr("Fonte", "Source", "Quelle")}: {k.source}</Muted>
        </Card>
      ))}
    </Screen>
  );
}

function Section({ label, text }: { label: string; text: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Muted style={{ fontSize: 12, fontWeight: "700" }}>{label}</Muted>
      <T style={{ fontSize: 14, lineHeight: 20 }}>{text}</T>
    </View>
  );
}

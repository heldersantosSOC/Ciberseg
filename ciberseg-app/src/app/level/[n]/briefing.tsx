// Briefing do nível: "resumo dos resumos" em cartões + perguntas rápidas (não bloqueiam). Pode saltar.
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { Button, Card, Muted, ProgressBar, Screen, T, TopBar } from "@/components/ui";
import { getLevel } from "@/content/levels";
import { tr } from "@/i18n";
import { useApp, useColors } from "@/lib/store";
import { mono } from "@/theme/colors";

export default function Briefing() {
  const { n } = useLocalSearchParams<{ n: string }>();
  const lv = getLevel(Number(n));
  const c = useColors();
  const { markBriefing } = useApp();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  if (!lv) return null;

  const total = lv.cards.length + lv.quiz.length;
  const finish = () => { markBriefing(lv.n); router.back(); };
  const isCard = i < lv.cards.length;
  const card = isCard ? lv.cards[i] : null;
  const quiz = !isCard ? lv.quiz[i - lv.cards.length] : null;
  const last = i === total - 1;
  const next = () => { setPicked(null); if (last) finish(); else setI(i + 1); };

  return (
    <Screen
      header={<TopBar title={`Briefing · ${tr("Nível", "Level", "Level")} ${lv.n}`} sub={isCard ? tr(`Resumo ${i + 1} de ${lv.cards.length}`, `Summary ${i + 1} of ${lv.cards.length}`, `Zusammenfassung ${i + 1} von ${lv.cards.length}`) : tr("Teste rápido (não conta para a pontuação)", "Quick quiz (does not count towards the score)", "Kurzer Test (zählt nicht zur Punktzahl)")} back={finish}
        right={<Pressable onPress={finish} hitSlop={10}><Text style={{ color: c.brandHi, fontWeight: "700" }}>{tr("Saltar", "Skip", "Überspringen")}</Text></Pressable>} />}
      footer={<>
        {i > 0 ? <Button kind="ghost" label="←" style={{ flex: 0.3 }} onPress={() => { setPicked(null); setI(i - 1); }} /> : null}
        <Button kind={last ? "gold" : "primary"} label={last ? tr("Começar os casos", "Start the cases", "Mit den Fällen beginnen") : quiz && picked === null ? tr("Responde ou avança →", "Answer or move on →", "Antworte oder gehe weiter →") : tr("Seguinte →", "Next →", "Weiter →")} style={{ flex: 1 }} onPress={next} />
      </>}
    >
      <ProgressBar value={(i + 1) / total} />
      {card ? (
        <Card style={{ gap: 12, padding: 18 }}>
          <Text style={{ color: c.accent, fontSize: 12, fontWeight: "700", letterSpacing: 0.8 }}>{lv.title.toUpperCase()}</Text>
          <T style={{ fontSize: 20, fontWeight: "800", lineHeight: 26 }}>{card.title}</T>
          <T style={{ fontSize: 16, lineHeight: 23 }}>{card.summary}</T>
          {card.example ? (
            <ScrollView horizontal style={{ backgroundColor: c.codeBg, borderRadius: 10 }}>
              <Text style={{ fontFamily: mono, fontSize: 11.5, lineHeight: 18, color: c.codeText, padding: 12 }}>{card.example}</Text>
            </ScrollView>
          ) : null}
          {card.trap ? <Muted style={{ fontSize: 13.5, lineHeight: 19 }}>⚠️ {card.trap}</Muted> : null}
        </Card>
      ) : quiz ? (
        <View style={{ gap: 12 }}>
          <T style={{ fontSize: 19, fontWeight: "700", lineHeight: 25 }}>{quiz.q}</T>
          {quiz.options.map((o, k) => {
            const show = picked !== null;
            const right = k === quiz.answer;
            const tone = show ? (right ? c.ok : k === picked ? c.bad : c.border) : c.border;
            return (
              <Pressable key={k} disabled={show} onPress={() => setPicked(k)} style={{
                padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: tone,
                backgroundColor: show && (right || k === picked) ? tone + "1F" : c.surface,
              }}>
                <T style={{ fontSize: 15 }}>{show ? (right ? "✅ " : k === picked ? "❌ " : "") : ""}{o}</T>
              </Pressable>
            );
          })}
          {picked !== null ? <Card><T style={{ fontSize: 14 }}>{quiz.explain}</T></Card> : null}
        </View>
      ) : null}
    </Screen>
  );
}

// Resultado + walkthrough pós-incidente: correção, timeline, evidência ignorada, queries, relatório.
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Button, Card, Mono, Muted, Screen, SectionTitle, Segmented, T, TopBar } from "@/components/ui";
import { cardById, getLevel, PASS_SCORE } from "@/content/levels";
import { tr } from "@/i18n";
import { getCase } from "@/engine";
import { buildReport, decisionLabel, fmtVal, gradeCase, hhmmss } from "@/lib/grade";
import { useApp, useColors, useProgress } from "@/lib/store";
import { mono } from "@/theme/colors";

export default function Result() {
  const { cid } = useLocalSearchParams<{ cid: string }>();
  const kase = getCase(cid);
  const c = useColors();
  const { data } = useApp();
  const { byCid } = useProgress();
  const [rep, setRep] = useState<"truth" | "mine">("truth");
  const [copied, setCopied] = useState(false);
  const att = cid ? byCid.get(cid) : undefined;

  if (!kase || !att) return <Screen header={<TopBar title={tr("Resultado", "Result", "Ergebnis")} back />}><Muted>{tr("Sem tentativas para este caso.", "No attempts for this case.", "Keine Versuche für diesen Fall.")}</Muted></Screen>;

  const lv = getLevel(kase.level)!;
  const { results, score } = gradeCase(kase, att.answers, att.hints);
  const color = att.passed ? c.ok : score >= 60 ? c.warn : c.bad;
  const fn = att.truthDecision === "escalate_tp" && att.decision === "close_fp";
  const over = att.truthDecision === "close_fp" && att.decision === "escalate_tp";
  const verdict = att.passed ? tr("Caso dominado ✓", "Case mastered ✓", "Fall gemeistert ✓") : fn ? tr("Ataque perdido (falso negativo)", "Attack missed (false negative)", "Angriff verpasst (False Negative)") : att.decision !== att.truthDecision ? tr("Decisão errada", "Wrong decision", "Falsche Entscheidung") : tr(`Abaixo de ${PASS_SCORE} pontos`, `Below ${PASS_SCORE} points`, `Unter ${PASS_SCORE} Punkten`);
  const report = buildReport(kase, att.answers, rep === "truth");
  const toneOf = (st: string) => (st === "ok" ? c.ok : st === "part" ? c.warn : c.bad);
  const examined = new Set(att.examined);
  const timeline = kase.events.filter(e => e.relevant);
  const nextCid = data.familyCid[kase.family];

  return (
    <Screen header={<TopBar title={tr("Resultado", "Result", "Ergebnis")} sub={kase.title} back={() => router.dismissTo(`/level/${kase.level}`)} />}>
      <Card style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
        <Ring value={score} color={color} />
        <View style={{ flex: 1, gap: 4 }}>
          <T style={{ fontSize: 18, fontWeight: "700", lineHeight: 23, color: fn ? c.sev.high : c.text }}>{verdict}</T>
          <Muted>{tr("Resposta correta", "Correct answer", "Richtige Antwort")}: <Text style={{ color: c.text, fontWeight: "700" }}>{decisionLabel(att.truthDecision)}</Text></Muted>
          {kase.mitre ? <Mono style={{ color: c.faint, fontSize: 11.5 }}>{kase.mitre.technique_id} · {kase.mitre.technique_name}</Mono> : null}
          {att.hintsUsed || att.helpUsed ? <Muted style={{ fontSize: 12 }}>{tr("Pistas", "Hints", "Hinweise")}: {att.hintsUsed} · {tr("Ajudas \"?\"", "\"?\" helps", "„?“-Hilfen")}: {att.helpUsed}</Muted> : null}
        </View>
      </Card>

      {fn ? <Card style={{ borderColor: c.bad, borderWidth: 1.5 }}><T style={{ fontSize: 13.5 }}>{tr("Fechar um ataque real como FP é o erro mais grave de um L1: o atacante continua dentro e ninguém está a olhar.", "Closing a real attack as an FP is the most serious mistake an L1 can make: the attacker is still inside and nobody is watching.", "Einen echten Angriff als FP zu schließen ist der schwerste Fehler eines L1: Der Angreifer ist weiterhin drin und niemand schaut hin.")}</T></Card> : null}
      {over ? <Card style={{ borderColor: c.warn, borderWidth: 1.5 }}><T style={{ fontSize: 13.5 }}>{tr("Escalaste um falso positivo. Num SOC real isto consome tempo do L2 e gera fadiga de alertas.", "You escalated a false positive. In a real SOC this wastes L2 time and causes alert fatigue.", "Du hast einen False Positive eskaliert. In einem echten SOC kostet das L2-Zeit und erzeugt Alarmmüdigkeit.")}</T></Card> : null}

      <SectionTitle>{tr("Correção passo a passo", "Step-by-step feedback", "Auswertung Schritt für Schritt")}</SectionTitle>
      {results.map(r => {
        const card = lv.tutorials[r.key]?.card;
        return (
          <Card key={r.key} style={{ borderLeftWidth: 4, borderLeftColor: toneOf(r.status), gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <T style={{ fontWeight: "700", fontSize: 14 }}>{r.status === "ok" ? "✅" : r.status === "part" ? "🟠" : "❌"} {r.label}</T>
              <Mono style={{ color: c.muted, fontSize: 12 }}>{r.pts}/{r.max}{r.hintsUsed ? ` · ${r.hintsUsed} ${r.hintsUsed > 1 ? tr("pistas", "hints", "Hinweise") : tr("pista", "hint", "Hinweis")}` : ""}</Mono>
            </View>
            <T style={{ fontSize: 13 }}><Text style={{ color: c.muted }}>{tr("A tua resposta", "Your answer", "Deine Antwort")}: </Text>{r.yours}</T>
            {r.status !== "ok" ? <T style={{ fontSize: 13 }}><Text style={{ color: c.muted }}>{tr("Correto", "Correct", "Richtig")}: </Text>{r.expected}</T> : null}
            {r.feedback.map((f, i) => (
              <View key={i} style={{ marginTop: 6, padding: 10, borderRadius: 10, backgroundColor: c.surface2, gap: 6 }}>
                <Text style={{ color: c.fbBad, fontWeight: "700", fontSize: 13.5 }}>{f.value ? `«${fmtVal(f.value)}» — ` : ""}{f.title}</Text>
                {f.missing ? <Muted>{tr("Faltou", "Missed", "Gefehlt")}: {f.missing.map(fmtVal).join(", ")}</Muted> : null}
                <T style={{ fontSize: 13.5, lineHeight: 19 }}>{f.explanation}</T>
                <Text style={{ color: c.fbHow, fontSize: 13.5, lineHeight: 19 }}>
                  <Text style={{ fontWeight: "700", color: c.brandHi }}>✓ {tr("Como verificar", "How to check", "So prüfst du es")}: </Text>{f.how_to_check}
                </Text>
              </View>
            ))}
            {r.status !== "ok" && card ? (
              <Pressable onPress={() => router.push({ pathname: "/theory/[n]", params: { n: String(kase.level), card } })}>
                <Text style={{ color: c.brandHi, fontWeight: "600", fontSize: 13 }}>📖 {tr("Revê", "Review", "Wiederhole")}: {cardById(card)?.title}</Text>
              </Pressable>
            ) : null}
          </Card>
        );
      })}

      <SectionTitle>{tr("Linha temporal do ataque", "Attack timeline", "Zeitleiste des Angriffs")}</SectionTitle>
      <Card style={{ gap: 8 }}>
        {timeline.map(e => (
          <View key={e.id} style={{ flexDirection: "row", gap: 10 }}>
            <Mono style={{ color: c.accent, fontWeight: "600" }}>{hhmmss(e.ts)}</Mono>
            <Mono style={{ color: c.muted, width: 34 }}>{String(e.event_id ?? "")}</Mono>
            <T style={{ flex: 1, fontSize: 13 }}>{e.summary}</T>
          </View>
        ))}
      </Card>

      <SectionTitle>{tr("Evidência-chave", "Key evidence", "Schlüsselevidenz")}</SectionTitle>
      <Card style={{ gap: 8 }}>
        {kase.keyEvidence.map(k => {
          const seen = k.kind === "event" ? examined.has(k.ref) : examined.has(`lk:${k.ref}`);
          return (
            <View key={k.kind + k.ref} style={{ flexDirection: "row", gap: 8 }}>
              <T style={{ fontSize: 13.5 }}>{seen ? "✅" : "⚪"}</T>
              <T style={{ flex: 1, fontSize: 13.5, color: seen ? c.text : c.muted }}>{k.label}{seen ? "" : k.kind === "lookup" ? tr(" — não consultaste", " — you did not look it up", " — nicht nachgeschlagen") : tr(" — não interagiste", " — you did not interact", " — nicht damit interagiert")}</T>
            </View>
          );
        })}
        <Muted style={{ fontSize: 12 }}>{tr("Conta como examinado: tocar num valor do evento, abrir o JSON ou consultar na Intel.", "Counts as examined: tapping a value in the event, opening the JSON or looking it up in the Intel.", "Zählt als untersucht: auf einen Wert im Ereignis tippen, das JSON öffnen oder in der Intel nachschlagen.")}</Muted>
      </Card>

      <SectionTitle>{tr("Como pesquisarias isto numa ferramenta real", "How you would search this in a real tool", "Wie du das in einem echten Tool suchen würdest")}</SectionTitle>
      {kase.queries.map(q => (
        <View key={q.tool} style={{ gap: 4 }}>
          <Muted style={{ fontSize: 12, fontWeight: "700" }}>{q.tool}</Muted>
          <ScrollView horizontal style={{ backgroundColor: c.codeBg, borderRadius: 10 }}>
            <Text selectable style={{ fontFamily: mono, fontSize: 11.5, color: c.codeText, padding: 10 }}>{q.query}</Text>
          </ScrollView>
        </View>
      ))}

      <SectionTitle>{tr("O que aconteceu", "What happened", "Was passiert ist")}</SectionTitle>
      <Card><T style={{ fontSize: 14 }}>{kase.debrief}</T></Card>

      <SectionTitle right={
        <Pressable onPress={async () => { await Clipboard.setStringAsync(report); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
          <Text style={{ color: c.brandHi, fontWeight: "600" }}>{copied ? tr("Copiado ✓", "Copied ✓", "Kopiert ✓") : tr("Copiar", "Copy", "Kopieren")}</Text>
        </Pressable>
      }>{tr("Relatório", "Report", "Bericht")}</SectionTitle>
      <Segmented options={[["truth", tr("Modelo correto", "Model answer", "Musterlösung")], ["mine", tr("O teu", "Yours", "Deiner")]]} value={rep} onChange={setRep} />
      <ScrollView horizontal style={{ backgroundColor: c.codeBg, borderRadius: 14, borderWidth: 1, borderColor: c.border }}>
        <Text selectable style={{ fontFamily: mono, fontSize: 12, lineHeight: 19, color: c.codeText, padding: 14 }}>{report}</Text>
      </ScrollView>

      {att.passed ? (
        <View style={{ gap: 10 }}>
          <Button label={tr("Voltar ao nível", "Back to the level", "Zurück zum Level")} onPress={() => router.dismissTo(`/level/${kase.level}`)} />
          {nextCid && nextCid !== kase.id ? <Button kind="ghost" label={tr("Praticar outra variante", "Practise another variant", "Eine andere Variante üben")} onPress={() => router.replace(`/case/${nextCid}`)} /> : null}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {nextCid && nextCid !== kase.id
            ? <Button kind="gold" label={tr("Investigar nova variante →", "Investigate new variant →", "Neue Variante untersuchen →")} onPress={() => router.replace(`/case/${nextCid}`)} />
            : null}
          <Muted style={{ textAlign: "center", fontSize: 12.5 }}>{tr("Não repetes este caso: a variante é parecida mas não igual, e insiste no passo onde mais falhaste.", "You won't repeat this case: the variant is similar but not identical, and focuses on the step where you failed most.", "Du wiederholst diesen Fall nicht: Die Variante ist ähnlich, aber nicht gleich, und konzentriert sich auf den Schritt, bei dem du am meisten gescheitert bist.")}</Muted>
        </View>
      )}
    </Screen>
  );
}

function Ring({ value, color }: { value: number; color: string }) {
  const c = useColors();
  const r = 44, C = 2 * Math.PI * r;
  return (
    <View style={{ width: 104, height: 104, alignItems: "center", justifyContent: "center" }}>
      <Svg width={104} height={104} style={{ position: "absolute" }}>
        <Circle cx={52} cy={52} r={r} stroke={c.surface3} strokeWidth={10} fill="none" />
        <Circle cx={52} cy={52} r={r} stroke={color} strokeWidth={10} fill="none" strokeLinecap="round"
          strokeDasharray={`${(C * value) / 100} ${C}`} transform="rotate(-90 52 52)" />
      </Svg>
      <T style={{ fontSize: 28, fontWeight: "800", lineHeight: 32 }}>{String(value)}</T>
      <Muted style={{ fontSize: 11 }}>/ 100</Muted>
    </View>
  );
}

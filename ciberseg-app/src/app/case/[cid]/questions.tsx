// Perguntas: Decidir (decisão, severidade) → Documentar (5W + IOCs).
// "?" = tutorial do MÉTODO (grátis). "Pista" = ajuda específica do caso (custa 25% do passo).
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AlertCard, FlowBar, IntelPanel, LogsPanel, PlaybookPanel } from "@/components/soc";
import { Button, Callout, Card, Icon, IconButton, Muted, ProgressBar, Screen, Segmented, Sheet, T, TopBar } from "@/components/ui";
import { cardById, getLevel, PASS_SCORE } from "@/content/levels";
import { tr } from "@/i18n";
import { getCase } from "@/engine";
import { HINT_COST, STEPS, fmtVal, gradeCase, isAnswered, phaseLabel, stepLabel } from "@/lib/grade";
import { useApp, useColors } from "@/lib/store";
import type { ChoiceQuestion, DecisionId, Session, StepKey } from "@/lib/types";
import { mono } from "@/theme/colors";

const DEC_COLOR: Record<string, "ok" | "warn" | "bad"> = { close_fp: "ok", escalate_doubt: "warn", escalate_tp: "bad" };

export default function Questions() {
  const { cid } = useLocalSearchParams<{ cid: string }>();
  const kase = getCase(cid);
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { session, updateSession, clearSession, addAttempt, nextVariant } = useApp();
  const [n, setN] = useState(0);
  const [evidence, setEvidence] = useState<Session["tab"] | null>(null);
  const [help, setHelp] = useState(false);

  if (!kase) return null;
  const lv = getLevel(kase.level);
  const s = session(kase.id);
  const step = STEPS[n];
  const answered = isAnswered(step, s.answers);
  const last = n === STEPS.length - 1;
  const setAnswer = (v: string | string[]) => updateSession(kase.id, x => ({ ...x, answers: { ...x.answers, [step.key]: v } }));
  const picks = Array.isArray(s.answers[step.key]) ? (s.answers[step.key] as string[]) : [];
  const togglePick = (v: string) => setAnswer(picks.includes(v) ? picks.filter(p => p !== v) : [...picks, v]);
  const hintsAvail = kase.hints[step.key] ?? [];
  const hintsUsed = s.hints[step.key] ?? 0;
  const tut = lv?.tutorials[step.key];
  const helpMode = lv?.helpMode ?? "full";

  const submit = () => {
    const { score } = gradeCase(kase, s.answers, s.hints);
    const truth = kase.steps.decision.options.find(o => o.correct)!.id as DecisionId;
    const decision = (s.answers.decision as DecisionId | undefined) ?? null;
    const passed = score >= PASS_SCORE && decision === truth;
    const { results } = gradeCase(kase, s.answers, s.hints);
    const worst = results.filter(r => r.status !== "ok").sort((a, b) => a.pts / a.max - b.pts / b.max)[0]?.key as StepKey | undefined;
    addAttempt({
      cid: kase.id, family: kase.family, level: kase.level, at: new Date().toISOString(), score, answers: s.answers,
      truthDecision: truth, decision, passed,
      hintsUsed: Object.values(s.hints).reduce((a, b) => a + (b ?? 0), 0), hints: s.hints, helpUsed: s.helpUsed,
      examined: [...s.examined, ...s.lookups.map(l => `lk:${l}`)],
    });
    // o próximo acesso a esta família traz sempre um caso novo (focado no passo mais fraco se falhou)
    nextVariant(kase.family, passed ? undefined : worst);
    clearSession(kase.id);
    router.replace(`/result/${kase.id}`);
  };

  const q = kase.steps[step.key];
  const showTray = step.type === "tap" && picks.length > 0;

  return (
    <Screen
      extraBottom={showTray ? 70 : 0}
      scrollKey={String(n)}
      overlay={showTray ? <Tray picks={picks} onRemove={togglePick} bottom={insets.bottom + 86} /> : null}
      header={<>
        <TopBar title={kase.title} sub={`${phaseLabel(step.phase)} · ${n + 1} ${tr("de", "of", "von")} ${STEPS.length}`} back
          right={<IconButton icon="search" label={tr("Rever evidência", "Review evidence", "Evidenz ansehen")} onPress={() => setEvidence("logs")} />} />
        <FlowBar s={s} phase={step.phase} />
      </>}
      footer={<>
        {n > 0 ? <Button kind="ghost" label={tr("← Anterior", "← Previous", "← Zurück")} style={{ flex: 0.55 }} onPress={() => setN(n - 1)} /> : null}
        {last
          ? <Button kind="gold" label={tr("Submeter triagem", "Submit triage", "Triage abgeben")} disabled={!answered} style={{ flex: 1 }} onPress={submit} />
          : <Button label={tr("Seguinte →", "Next →", "Weiter →")} disabled={!answered} style={{ flex: 1 }} onPress={() => setN(n + 1)} />}
      </>}
    >
      <ProgressBar value={(n + (answered ? 1 : 0)) / STEPS.length} />
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.accent, fontSize: 12, fontWeight: "700", letterSpacing: 0.8 }}>{stepLabel(step.key).toUpperCase()}</Text>
          <T style={{ fontSize: 19, fontWeight: "700", lineHeight: 25 }}>{q.prompt}</T>
        </View>
        {tut && helpMode !== "none" ? (
          <IconButton icon="help" label={tr("Como identificar", "How to identify", "So erkennst du es")} onPress={() => { setHelp(true); updateSession(kase.id, x => ({ ...x, helpUsed: x.helpUsed + 1 })); }} />
        ) : null}
      </View>

      {/* pistas em escada */}
      {hintsAvail.length ? (
        <View style={{ gap: 8 }}>
          {hintsAvail.slice(0, hintsUsed).map((h, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 8, padding: 10, borderRadius: 12, backgroundColor: c.goldSoft, borderWidth: 1, borderColor: c.gold + "55" }}>
              <Icon name="bulb" size={18} color={c.accent} />
              <T style={{ flex: 1, fontSize: 13.5, lineHeight: 19 }}>{h}</T>
            </View>
          ))}
          {hintsUsed < hintsAvail.length ? (
            <Pressable onPress={() => updateSession(kase.id, x => ({ ...x, hints: { ...x.hints, [step.key]: (x.hints[step.key] ?? 0) + 1 } }))}
              style={{ alignSelf: "flex-start", flexDirection: "row", gap: 6, alignItems: "center", paddingVertical: 6, paddingHorizontal: 10, borderRadius: 999, borderWidth: 1, borderColor: c.border }}>
              <Icon name="bulb" size={16} color={c.muted} />
              <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: "600" }}>
                {hintsUsed ? tr("Outra pista", "Another hint", "Noch ein Hinweis") : tr("Pedir pista", "Ask for a hint", "Hinweis anfordern")} (−{Math.round(HINT_COST * 100)}% {tr("neste passo", "on this step", "bei diesem Schritt")})
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {step.type === "choice" ? (
        <View style={{ gap: 10 }}>
          {(q as ChoiceQuestion).options.map(o => {
            const sel = s.answers[step.key] === o.id;
            const tone = step.key === "decision" ? c[DEC_COLOR[o.id] ?? "ok"] : c.brandHi;
            return (
              <Pressable key={o.id} testID={`opt-${o.id}`} onPress={() => setAnswer(o.id)} style={{
                flexDirection: "row", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1.5,
                borderColor: sel ? tone : c.border, backgroundColor: sel ? tone + "1F" : c.surface,
              }}>
                <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: sel ? tone : c.faint, alignItems: "center", justifyContent: "center", marginTop: 1 }}>
                  {sel ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tone }} /> : null}
                </View>
                <T style={{ flex: 1, fontSize: 14.5 }}>{o.label}</T>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Callout>{tr("Toca nos valores dos logs para os selecionar. Podes selecionar mais do que um.", "Tap the values in the logs to select them. You can select more than one.", "Tippe auf die Werte in den Logs, um sie auszuwählen. Du kannst mehrere auswählen.")}</Callout>
          {step.key === "iocs" ? (
            <Pressable onPress={() => setAnswer([])} style={{
              padding: 12, borderRadius: 12, borderWidth: 1.5, alignItems: "center",
              borderStyle: Array.isArray(s.answers.iocs) && !picks.length ? "solid" : "dashed",
              borderColor: Array.isArray(s.answers.iocs) && !picks.length ? c.gold : c.border,
              backgroundColor: Array.isArray(s.answers.iocs) && !picks.length ? c.goldSoft : "transparent",
            }}>
              <Text style={{ color: Array.isArray(s.answers.iocs) && !picks.length ? c.accent : c.muted, fontWeight: "600" }}>
                {Array.isArray(s.answers.iocs) && !picks.length ? "✓ " : ""}{tr("Não há IOCs a reportar", "No IOCs to report", "Keine IOCs zu melden")}
              </Text>
            </Pressable>
          ) : null}
          <AlertCard c={kase} ctx={{ mode: "tap", picks, onPick: togglePick }} />
          <LogsPanel c={kase} ctx={{ mode: "tap", picks, onPick: togglePick }} />
        </View>
      )}

      <Sheet visible={!!evidence} onClose={() => setEvidence(null)} title={tr("Rever evidência", "Review evidence", "Evidenz ansehen")}>
        <Segmented options={[["alert", tr("Alerta", "Alert", "Alarm")], ["playbook", "Playbook"], ["logs", "Logs"], ["intel", "Intel"]]}
          value={evidence ?? "logs"} onChange={setEvidence} />
        {evidence === "alert" && <AlertCard c={kase} ctx={{ mode: "view" }} />}
        {evidence === "playbook" && <PlaybookPanel c={kase} />}
        {evidence === "logs" && <LogsPanel c={kase} ctx={{ mode: "view" }} />}
        {evidence === "intel" && <IntelPanel c={kase} />}
      </Sheet>

      <Sheet visible={help} onClose={() => setHelp(false)} title={`${tr("Como identificar", "How to identify", "So erkennst du es")}: ${stepLabel(step.key)}`}>
        {tut ? <T style={{ fontSize: 15, lineHeight: 22 }}>{helpMode === "full" ? tut.full : tut.short}</T> : null}
        <Muted style={{ fontSize: 12.5 }}>{tr("Isto explica o método, não a resposta deste caso. Não tira pontos.", "This explains the method, not this case's answer. It costs no points.", "Das erklärt die Methode, nicht die Antwort dieses Falls. Es kostet keine Punkte.")}</Muted>
        {tut?.card ? (
          <Card onPress={() => { setHelp(false); router.push({ pathname: "/theory/[n]", params: { n: String(kase.level), card: tut.card } }); }}>
            <T style={{ color: c.brandHi, fontWeight: "600" }}>{tr("Rever teoria", "Review theory", "Theorie wiederholen")}: {cardById(tut.card)?.title} →</T>
          </Card>
        ) : null}
      </Sheet>
    </Screen>
  );
}

function Tray({ picks, onRemove, bottom }: { picks: string[]; onRemove: (v: string) => void; bottom: number }) {
  const c = useColors();
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}>
      <View style={{
        position: "absolute", left: 16, right: 16, bottom, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: c.border,
        backgroundColor: c.surface2, flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center",
        shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8,
      }}>
        <Muted style={{ fontSize: 12, fontWeight: "600" }}>{tr("Selecionado", "Selected", "Ausgewählt")}:</Muted>
        {picks.map(v => (
          <Pressable key={v} onPress={() => onRemove(v)} style={{ backgroundColor: c.gold, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
            <Text style={{ fontFamily: mono, fontSize: 12, fontWeight: "700", color: c.onGold }}>{fmtVal(v)} ✕</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

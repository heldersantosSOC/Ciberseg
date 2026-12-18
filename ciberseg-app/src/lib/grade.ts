// Correção determinística: compara as respostas com o ground truth do caso.
// Nenhuma IA em tempo de execução.
import { tr } from "@/i18n";
import type { Answers, Case, ChoiceQuestion, Feedback, StepKey, TapQuestion } from "./types";

export type Phase = "decide" | "document";
export interface Step {
  key: StepKey;
  type: "choice" | "tap";
  phase: Phase;
}

export const stepLabel = (k: StepKey): string => ({
  decision: tr("Decisão", "Decision", "Entscheidung"),
  severity: tr("Severidade", "Severity", "Schweregrad"),
  who: tr("Quem", "Who", "Wer"),
  when: tr("Quando", "When", "Wann"),
  where: tr("Onde", "Where", "Wo"),
  what: tr("O quê", "What", "Was"),
  why: tr("Porquê", "Why", "Warum"),
  iocs: "IOCs",
} as Record<StepKey, string>)[k];

export const phaseLabel = (p: Phase): string =>
  p === "decide" ? tr("Decidir", "Decide", "Entscheiden") : tr("Documentar", "Document", "Dokumentieren");

/** Ordem do fluxograma: decidir (losango) e depois documentar (5W + IOCs). */
export const STEPS: Step[] = [
  { key: "decision", type: "choice", phase: "decide" },
  { key: "severity", type: "choice", phase: "decide" },
  { key: "who", type: "tap", phase: "document" },
  { key: "when", type: "tap", phase: "document" },
  { key: "where", type: "tap", phase: "document" },
  { key: "what", type: "choice", phase: "document" },
  { key: "why", type: "choice", phase: "document" },
  { key: "iocs", type: "tap", phase: "document" },
];

export const decisionLabel = (id: string): string => ({
  close_fp: tr("False Positive — fechado", "False Positive — closed", "False Positive — geschlossen"),
  escalate_doubt: tr("Dúvida — escalado", "Doubt — escalated", "Zweifel — eskaliert"),
  escalate_tp: tr("True Positive — escalado ao L2", "True Positive — escalated to L2", "True Positive — an L2 eskaliert"),
} as Record<string, string>)[id] ?? id;

export const SEV_LABEL = { critical: "Critical", high: "High", medium: "Medium", low: "Low" } as const;
export const SEV_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const;

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
export const fmtVal = (v: string) => (ISO.test(v) ? v.replace("T", " ").replace("Z", " UTC") : v);
export const fmtList = (l: string[]) => (l.length ? l.map(fmtVal).join(", ") : tr("Nenhum", "None", "Keine"));
export const hhmmss = (iso: string) => iso.slice(11, 19);

export interface FeedbackItem extends Feedback {
  value?: string;
  missing?: string[];
}

export interface StepResult {
  key: StepKey;
  label: string;
  pts: number;
  max: number;
  status: "ok" | "part" | "bad";
  yours: string;
  expected: string;
  feedback: FeedbackItem[];
  hintsUsed?: number;
}

function gradeChoice(step: Step, q: ChoiceQuestion, ans: unknown): StepResult {
  const picked = q.options.find(o => o.id === ans);
  const right = q.options.find(o => o.correct)!;
  const pts = picked ? picked.points : 0;
  return {
    key: step.key, label: stepLabel(step.key), pts, max: right.points,
    status: picked?.correct ? "ok" : pts > 0 ? "part" : "bad",
    yours: picked ? picked.label : "—",
    expected: right.label,
    feedback: picked && !picked.correct && picked.feedback ? [picked.feedback] : [],
  };
}

function gradeTap(step: Step, q: TapQuestion, ans: unknown): StepResult {
  const sel = Array.isArray(ans) ? (ans as string[]) : [];
  const exp = q.answer;
  const max = q.points;
  let pts: number;
  if (exp.length === 0) {
    pts = sel.length === 0 ? max : 0;
  } else {
    const hits = sel.filter(v => exp.includes(v)).length;
    const wrong = sel.filter(v => !exp.includes(v)).length;
    pts = Math.round((max * Math.max(0, hits - wrong)) / exp.length);
  }

  const feedback: FeedbackItem[] = [];
  let usedDefault = false;
  for (const v of sel) {
    if (exp.includes(v)) continue;
    if (q.tap_feedback[v]) feedback.push({ ...q.tap_feedback[v], value: v });
    else if (!usedDefault) { feedback.push({ ...q.default_feedback, value: v }); usedDefault = true; }
  }
  const missing = exp.filter(v => !sel.includes(v));
  if (missing.length && !usedDefault) feedback.push({ ...q.default_feedback, missing });

  return {
    key: step.key, label: stepLabel(step.key), pts, max,
    status: pts === max ? "ok" : pts > 0 ? "part" : "bad",
    yours: ans === undefined ? "—" : fmtList(sel),
    expected: fmtList(exp),
    feedback,
  };
}

/** Cada pista usada num passo retira 25% dos pontos máximos desse passo. */
export const HINT_COST = 0.25;

export function gradeCase(c: Case, answers: Answers, hints: Partial<Record<StepKey, number>> = {}) {
  const results = STEPS.map(step => {
    const q = c.steps[step.key];
    const r = step.type === "choice"
      ? gradeChoice(step, q as ChoiceQuestion, answers[step.key])
      : gradeTap(step, q as TapQuestion, answers[step.key]);
    const used = hints[step.key] ?? 0;
    if (used > 0) {
      const penalty = Math.round(r.max * HINT_COST * used);
      r.hintsUsed = used;
      r.pts = Math.max(0, r.pts - penalty);
      if (r.status === "ok" && r.pts < r.max) r.status = "part";
    }
    return r;
  });
  return { results, score: results.reduce((s, r) => s + r.pts, 0) };
}

export function isAnswered(step: Step, answers: Answers) {
  const a = answers[step.key];
  return step.type === "choice" ? typeof a === "string" : Array.isArray(a);
}

/** Relatório 5W a partir das respostas do aluno ou do ground truth. */
export function buildReport(c: Case, answers: Answers, truth: boolean) {
  const choice = (k: StepKey) => {
    const q = c.steps[k] as ChoiceQuestion;
    const id = truth ? q.options.find(o => o.correct)!.id : answers[k];
    return q.options.find(o => o.id === id);
  };
  const taps = (k: StepKey) => {
    const q = c.steps[k] as TapQuestion;
    return truth ? q.answer : ((answers[k] as string[] | undefined) ?? []);
  };
  const dec = choice("decision");
  const timeline = c.events
    .filter(e => e.relevant)
    .map(e => `  ${hhmmss(e.ts)}  ${String(e.event_id ?? "").padEnd(5)} ${e.summary}`)
    .join("\n");

  return [
    tr(`RELATÓRIO DE TRIAGEM — ${c.id.toUpperCase()}`, `TRIAGE REPORT — ${c.id.toUpperCase()}`, `TRIAGE-BERICHT — ${c.id.toUpperCase()}`),
    `${tr("Alerta ", "Alert  ", "Alarm  ")} : ${c.alert.rule_id} · ${c.alert.rule_description}`,
    `${tr("Agente ", "Agent  ", "Agent  ")} : ${c.alert.agent} · ${fmtVal(c.alert.ts)}`,
    ``,
    `${tr("Classificação", "Classification", "Klassifizierung")} : ${dec ? decisionLabel(dec.id) : "—"}`,
    `${tr("Severidade   ", "Severity      ", "Schweregrad   ")} : ${choice("severity")?.label ?? "—"}`,
    ``,
    `${tr("QUEM   ", "WHO    ", "WER    ")} : ${fmtList(taps("who"))}`,
    `${tr("QUANDO ", "WHEN   ", "WANN   ")} : ${fmtList(taps("when"))}`,
    `${tr("ONDE   ", "WHERE  ", "WO     ")} : ${fmtList(taps("where"))}`,
    `${tr("O QUÊ  ", "WHAT   ", "WAS    ")} : ${choice("what")?.label ?? "—"}`,
    `${tr("PORQUÊ ", "WHY    ", "WARUM  ")} : ${choice("why")?.label ?? "—"}`,
    `IOCs   : ${fmtList(taps("iocs"))}`,
    ...(truth ? [``, `TIMELINE (UTC):`, timeline] : []),
  ].join("\n");
}

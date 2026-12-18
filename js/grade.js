// Correção determinística: compara as respostas com o ground truth do caso.
// Nenhuma IA é usada em tempo de execução.

/** Ordem segue o fluxograma: decidir (losango) e depois documentar (5W + IOCs). */
export const STEPS = [
  { key: "decision", label: "Decisão", type: "choice", phase: "decide" },
  { key: "severity", label: "Severidade", type: "choice", phase: "decide" },
  { key: "who", label: "Quem", type: "tap", phase: "document" },
  { key: "when", label: "Quando", type: "tap", phase: "document" },
  { key: "where", label: "Onde", type: "tap", phase: "document" },
  { key: "what", label: "O quê", type: "choice", phase: "document" },
  { key: "why", label: "Porquê", type: "choice", phase: "document" },
  { key: "iocs", label: "IOCs", type: "tap", phase: "document" },
];

export const DECISION_LABEL = {
  close_fp: "False Positive — fechado",
  escalate_doubt: "Dúvida — escalado",
  escalate_tp: "True Positive — escalado ao L2",
};

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
export function fmtVal(v) {
  return ISO.test(v) ? v.replace("T", " ").replace("Z", " UTC") : v;
}
export function fmtList(list) {
  return list.length ? list.map(fmtVal).join(", ") : "Nenhum";
}

function gradeChoice(step, s, ans) {
  const picked = s.options.find(o => o.id === ans);
  const right = s.options.find(o => o.correct);
  const pts = picked ? picked.points : 0;
  return {
    key: step.key, label: step.label, pts, max: right.points,
    status: picked?.correct ? "ok" : pts > 0 ? "part" : "bad",
    yours: picked ? picked.label : "—",
    expected: right.label,
    feedback: picked && !picked.correct && picked.feedback ? [picked.feedback] : [],
  };
}

function gradeTap(step, s, ans) {
  const sel = Array.isArray(ans) ? ans : [];
  const exp = s.answer;
  const max = s.points;
  let pts;
  if (exp.length === 0) {
    pts = sel.length === 0 ? max : 0;
  } else {
    const hits = sel.filter(v => exp.includes(v)).length;
    const wrong = sel.filter(v => !exp.includes(v)).length;
    pts = Math.round((max * Math.max(0, hits - wrong)) / exp.length);
  }

  const feedback = [];
  let usedDefault = false;
  for (const v of sel) {
    if (exp.includes(v)) continue;
    if (s.tap_feedback[v]) feedback.push({ ...s.tap_feedback[v], value: v });
    else if (!usedDefault) { feedback.push({ ...s.default_feedback, value: v }); usedDefault = true; }
  }
  const missing = exp.filter(v => !sel.includes(v));
  if (missing.length && !usedDefault) {
    feedback.push({ ...s.default_feedback, missing });
  }

  return {
    key: step.key, label: step.label, pts, max,
    status: pts === max ? "ok" : pts > 0 ? "part" : "bad",
    yours: ans === undefined ? "—" : fmtList(sel),
    expected: fmtList(exp),
    feedback,
  };
}

export function gradeCase(c, answers) {
  const results = STEPS.map(step => {
    const s = c.steps[step.key];
    return step.type === "choice" ? gradeChoice(step, s, answers[step.key]) : gradeTap(step, s, answers[step.key]);
  });
  const score = results.reduce((sum, r) => sum + r.pts, 0);
  return { results, score };
}

/** Gera o relatório 5W a partir das respostas (ou do ground truth). */
export function buildReport(c, answers, truth = false) {
  const pick = key => {
    const s = c.steps[key];
    if (s.options) {
      const id = truth ? s.options.find(o => o.correct).id : answers[key];
      return s.options.find(o => o.id === id);
    }
    return truth ? s.answer : (answers[key] ?? []);
  };
  const dec = pick("decision");
  const sev = pick("severity");
  const timeline = c.events
    .filter(e => e.relevant)
    .map(e => `  ${e.ts.slice(11, 19)}  ${String(e.event_id ?? "").padEnd(5)} ${e.summary}`)
    .join("\n");

  return [
    `RELATÓRIO DE TRIAGEM — ${c.id.toUpperCase()}`,
    `Alerta : ${c.alert.rule_id} · ${c.alert.rule_description}`,
    `Agente : ${c.alert.agent} · ${fmtVal(c.alert.ts)}`,
    ``,
    `Classificação : ${dec ? DECISION_LABEL[dec.id] : "—"}`,
    `Severidade    : ${sev ? sev.label : "—"}`,
    ``,
    `QUEM   : ${fmtList(pick("who"))}`,
    `QUANDO : ${fmtList(pick("when"))}`,
    `ONDE   : ${fmtList(pick("where"))}`,
    `O QUÊ  : ${pick("what")?.label ?? "—"}`,
    `PORQUÊ : ${pick("why")?.label ?? "—"}`,
    `IOCs   : ${fmtList(pick("iocs"))}`,
    ...(truth ? [``, `TIMELINE (UTC):`, timeline] : []),
  ].join("\n");
}

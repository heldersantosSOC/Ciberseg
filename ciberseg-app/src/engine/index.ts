// Registo de famílias, geração determinística (cid = família~seed[~foco]) e validação no dispositivo.
import type { Case, StepKey } from "@/lib/types";
import { L1_FAMILIES, type GenOpts } from "./families/l1";
import { getLang } from "../i18n";
import { makeRng, newSeed } from "./rng";

export const FAMILIES = { ...L1_FAMILIES };
export type FamilyId = keyof typeof FAMILIES;

export const makeCid = (family: string, seed: number, focus?: StepKey) => [family, seed, focus].filter(Boolean).join("~");

export function parseCid(cid: string) {
  const [family, seed, focus] = cid.split("~");
  return { family, seed: Number(seed), focus: (focus || undefined) as StepKey | undefined };
}

const cache = new Map<string, Case>();

/** Gera o caso a partir do cid. A mesma seed gera sempre o mesmo caso (em cada idioma; a cache é por idioma). */
export function getCase(cid: string | undefined): Case | undefined {
  if (!cid) return undefined;
  const lang = getLang();
  const hit = cache.get(`${lang}|${cid}`);
  if (hit) return hit;
  const { family, seed, focus } = parseCid(cid);
  const fam = FAMILIES[family as FamilyId];
  if (!fam || !Number.isFinite(seed)) return undefined;
  const opts: GenOpts = { focus };
  // salvaguarda: se uma seed gerar um caso inválido, tenta a seguinte (os testes garantem que é raro)
  for (let k = 0; k < 5; k++) {
    const id = k === 0 ? cid : makeCid(family, seed + k, focus);
    const c = fam.gen(makeRng(seed + k), id, opts);
    if (validateCase(c).length === 0) {
      cache.set(`${lang}|${cid}`, c);
      if (id !== cid) cache.set(`${lang}|${id}`, c);
      return c;
    }
  }
  return undefined;
}

export const newCid = (family: string, focus?: StepKey) => makeCid(family, newSeed(), focus);

// ---------------------------------------------------------------- validação (espelha tools/validate.py)
const VALID_EVENT_IDS = new Set([4624, 4625, 4634, 4648, 4672, 4688, 4720, 4723, 4724, 4740, 4767]);
const VALID_LOGON = new Set(["2", "3", "4", "5", "7", "8", "9", "10", "11"]);
const VALID_SUB = new Set(["0xC000006A", "0xC0000064", "0xC0000072", "0xC0000234", "0xC000006F", "0xC0000070", "0xC0000071", "0xC0000193"]);
const WINDOW_MS = 30 * 60 * 1000;

export function tappable(c: Case): Set<string> {
  const v = new Set<string>([c.alert.ts, c.alert.agent, ...Object.values(c.alert.fields)]);
  for (const e of c.events) {
    v.add(e.ts);
    for (const k of e.visible) if (e.fields[k] !== undefined) v.add(e.fields[k]);
  }
  return v;
}

export function validateCase(c: Case): string[] {
  const err: string[] = [];
  const taps = tappable(c);
  const alertMs = Date.parse(c.alert.ts);
  let prev = "";
  const ids = new Set<string>();
  for (const e of c.events) {
    if (ids.has(e.id)) err.push(`${e.id}: id duplicado`);
    ids.add(e.id);
    if (prev && e.ts < prev) err.push(`${e.id}: fora de ordem`);
    prev = e.ts;
    for (const k of e.visible) if (!(k in e.fields)) err.push(`${e.id}: campo visível ${k} inexistente`);
    if (e.source === "windows_security" && e.event_id && !VALID_EVENT_IDS.has(e.event_id)) err.push(`${e.id}: event_id ${e.event_id}`);
    const lt = e.fields.LogonType;
    if (lt !== undefined && !VALID_LOGON.has(lt)) err.push(`${e.id}: LogonType ${lt}`);
    const ss = e.fields.SubStatus;
    if (ss !== undefined && !VALID_SUB.has(ss)) err.push(`${e.id}: SubStatus ${ss}`);
    if (e.event_id === 4624 && lt === "10" && e.fields.LogonProcessName !== "User32") err.push(`${e.id}: RDP sem User32`);
    if (e.relevant && Math.abs(Date.parse(e.ts) - alertMs) > WINDOW_MS) err.push(`${e.id}: relevante fora de ±30 min`);
  }

  let total = 0;
  for (const k of ["decision", "severity", "what", "why"] as const) {
    const opts = c.steps[k].options;
    const right = opts.filter(o => o.correct);
    if (right.length !== 1) { err.push(`${k}: ${right.length} corretas`); continue; }
    total += right[0].points;
    for (const o of opts) if (!o.correct) {
      if (!o.feedback) err.push(`${k}.${o.id}: sem feedback`);
      if (o.points >= right[0].points) err.push(`${k}.${o.id}: errada vale >= certa`);
    }
  }
  for (const k of ["who", "when", "where", "iocs"] as const) {
    const q = c.steps[k];
    total += q.points;
    for (const v of q.answer) if (!taps.has(v)) err.push(`${k}: resposta '${v}' não tocável`);
    for (const v of Object.keys(q.tap_feedback)) {
      if (!taps.has(v)) err.push(`${k}: feedback para '${v}' não tocável`);
      if (q.answer.includes(v)) err.push(`${k}: '${v}' é certa e tem feedback de erro`);
    }
  }
  if (total !== 100) err.push(`pontuação total ${total}`);

  const dec = c.steps.decision.options.find(o => o.correct)?.id;
  const iocs = c.steps.iocs.answer;
  if (dec === "escalate_tp" && !iocs.length) err.push("TP sem IOCs");
  if (dec === "close_fp" && iocs.length) err.push("FP com IOCs");
  const rel = new Set(c.events.filter(e => e.relevant).flatMap(e => Object.values(e.fields)));
  for (const v of iocs) if (!rel.has(v)) err.push(`IOC ${v} fora de eventos relevantes`);

  const enrichText = JSON.stringify(c.enrichment.map(e => e.data));
  for (const en of c.enrichment) if (!taps.has(en.key) && !enrichText.includes(en.key)) err.push(`enrichment ${en.key} inalcançável`);
  for (const ke of c.keyEvidence) if (ke.kind === "event" && !ids.has(ke.ref)) err.push(`keyEvidence ${ke.ref} inexistente`);
  return err;
}

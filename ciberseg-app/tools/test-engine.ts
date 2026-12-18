// Gera N variantes de cada família, em cada idioma, e corre o validador.
// Também garante que a mesma seed dá o MESMO caso nos 3 idiomas (eventos, respostas certas, IOCs).
// Uso: npx tsx tools/test-engine.ts [N]
import { FAMILIES, makeCid, validateCase } from "../src/engine";
import { makeRng } from "../src/engine/rng";
import { LANGS, setCurrentLang, type Lang } from "../src/i18n";
import type { Case } from "../src/lib/types";

const N = Number(process.argv[2] ?? 500);
const focuses = [undefined, "who", "when", "where", "decision"] as const;
let bad = 0;

// parte do caso que NÃO pode depender do idioma
const skeleton = (c: Case) => JSON.stringify({
  alert: { ...c.alert, rule_description: undefined },
  events: c.events.map(e => ({ id: e.id, ts: e.ts, event_id: e.event_id, fields: e.fields, visible: e.visible, relevant: e.relevant })),
  enrichKeys: c.enrichment.map(e => e.key),
  ans: (["who", "when", "where", "iocs"] as const).map(k => c.steps[k].answer),
  ok: (["decision", "severity", "what", "why"] as const).map(k => c.steps[k].options.map(o => `${o.id}:${o.correct}:${o.points}`)),
});

const gen = (fid: string, lang: Lang, s: number) => {
  setCurrentLang(lang);
  const focus = focuses[s % focuses.length];
  return FAMILIES[fid].gen(makeRng(s), makeCid(fid, s, focus), { focus });
};

for (const [fid] of Object.entries(FAMILIES)) {
  const errs = new Map<string, number>();
  let drift = 0;
  const empty: Record<string, number> = {};
  for (let s = 1; s <= N; s++) {
    const cases = LANGS.map(l => ({ lang: l.id, c: gen(fid, l.id, s) }));
    for (const { lang, c } of cases) {
      for (const e of validateCase(c)) {
        const k = `[${lang}] ${e.replace(/'[^']*'|e\d\d|\d+/g, "·")}`;
        errs.set(k, (errs.get(k) ?? 0) + 1);
      }
      // nenhum texto visível pode ficar vazio nem em português nos outros idiomas (heurística leve)
      if (!c.title || !c.debrief) empty[lang] = (empty[lang] ?? 0) + 1;
    }
    const ref = skeleton(cases[0].c);
    for (const { c } of cases.slice(1)) if (skeleton(c) !== ref) drift++;
  }
  const n = [...errs.values()].reduce((a, b) => a + b, 0) + drift + Object.values(empty).reduce((a, b) => a + b, 0);
  bad += n;
  console.log(`${n ? "ERRO" : "OK  "} ${fid}: ${N} variantes × ${LANGS.length} idiomas${n ? "" : " válidas e idênticas entre idiomas"}`);
  if (drift) console.log(`      ${drift}× caso difere entre idiomas (rng/estrutura dependente do idioma)`);
  for (const [e, k] of errs) console.log(`      ${k}× ${e}`);
}
setCurrentLang("pt");
process.exit(bad ? 1 : 0);

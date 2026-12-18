// =====================================================================
// Ciberseg — app principal (SPA com hash routing, sem dependências)
// =====================================================================
import { store } from "./store.js";
import { STEPS, DECISION_LABEL, gradeCase, buildReport, fmtVal } from "./grade.js";

const $app = document.getElementById("app");
const $sheet = document.getElementById("sheet-root");
const $toast = document.getElementById("toast");

const SEV_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };
const SEV_LABEL = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };
const CATEGORY = {
  brute_force: "Brute force",
  phishing: "Phishing",
  malware_hash: "Hash malicioso",
  powershell: "PowerShell suspeito",
  anomalous_login: "Login anómalo",
};
const PROVIDER = {
  threat_intel: "Threat Intel (simulado)",
  asset_inventory: "Inventário de ativos",
  identity: "Identidade / AD",
  helpdesk: "Helpdesk",
};
const PIVOT_FIELDS = ["IpAddress", "TargetUserName", "SubjectUserName", "WorkstationName", "CallerComputerName"];
const FLOW = ["Priorizar", "Atribuir", "Ler alerta", "Playbook", "Investigar", "Decidir", "Documentar"];

let CASES = [];
const byId = id => CASES.find(c => c.id === id);

// ---------------------------------------------------------------- utils
const esc = s => String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const hhmmss = iso => iso.slice(11, 19);

const ICON = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
  queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.5-6.9A2 2 0 0016.7 4H7.3a2 2 0 00-1.8 1.1z"/></svg>',
  review: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
  guide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>',
  evidence: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
};

function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $toast.classList.remove("show"), 1800);
}

// ---------------------------------------------------------------- tema
const THEME_KEY = "ciberseg.theme";
const mqLight = matchMedia("(prefers-color-scheme: light)");
function themePref() { try { return localStorage.getItem(THEME_KEY) || "system"; } catch { return "system"; } }
function isLight() { const p = themePref(); return p === "light" || (p === "system" && mqLight.matches); }
function applyTheme() {
  const light = isLight();
  if (light) document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]').content = light ? "#FFFFFF" : "#000000";
}
function setTheme(pref) {
  try { localStorage.setItem(THEME_KEY, pref); } catch { /* ignore */ }
  applyTheme();
}
mqLight.addEventListener?.("change", () => { if (themePref() === "system") { applyTheme(); rerender(); } });

function themeButton() {
  return `<button class="icon-btn theme-btn" data-act="theme-sheet" aria-label="Aparência">${isLight() ? ICON.moon : ICON.sun}</button>`;
}
function themeSheet() {
  const p = themePref();
  const opt = (v, l) => `<button class="${p === v ? "active" : ""}" data-act="set-theme" data-v="${v}">${l}</button>`;
  openSheet(`<h3>Aparência</h3>
    <div class="muted" style="font-size:13px">Escolhe o fundo da app. "Sistema" segue o modo do telemóvel.</div>
    <div class="seg">${opt("light", "Claro")}${opt("dark", "Escuro")}${opt("system", "Sistema")}</div>`);
}

function openSheet(html) {
  $sheet.innerHTML = `<div class="sheet-backdrop" data-act="close-sheet"></div>
    <div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
}
function closeSheet() { $sheet.innerHTML = ""; }

function topbar({ title, sub = "", back = null, right = "" }) {
  return `<header class="topbar">
    ${back ? `<a class="icon-btn" href="${back}" aria-label="Voltar">${ICON.back}</a>` : `<img class="logo" src="assets/logo.svg" alt="">`}
    <h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ""}</h1>
    ${right}
  </header>`;
}

function bottomNav(active) {
  const pending = store.stats().pending;
  const item = (href, key, label, icon, dot = "") =>
    `<a href="${href}" class="${active === key ? "active" : ""}">${icon}${label}${dot}</a>`;
  return `<nav class="bottom-nav">
    ${item("#/", "queue", "Fila", ICON.queue)}
    ${item("#/review", "review", "Revisão", ICON.review, pending ? `<span class="dot">${pending}</span>` : "")}
    ${item("#/guide", "guide", "Guia", ICON.guide)}
  </nav>`;
}

// ---------------------------------------------------------------- data
async function loadCases() {
  const index = await (await fetch("data/index.json")).json();
  CASES = await Promise.all(index.cases.map(async f => (await fetch(`data/cases/${f}`)).json()));
}

// ================================================================= VIEWS
// ---------------------------------------------------------------- fila
function viewQueue() {
  const st = store.stats();
  const sorted = [...CASES].sort((a, b) =>
    SEV_ORDER[a.alert.severity] - SEV_ORDER[b.alert.severity] || a.alert.ts.localeCompare(b.alert.ts));
  const open = CASES.filter(c => !store.last(c.id)).length;

  const items = sorted.map(c => {
    const last = store.last(c.id);
    const status = last
      ? `<span class="badge done">${last.score}/100</span>`
      : `<span class="badge neutral">Novo</span>`;
    return `<a class="card alert-item" href="#/case/${c.id}" style="text-decoration:none;color:inherit">
      <span class="bar sev-${c.alert.severity}"></span>
      <div>
        <div style="display:flex;gap:6px;align-items:center;margin-bottom:4px">
          <span class="badge sev-${c.alert.severity}">${SEV_LABEL[c.alert.severity]}</span>${status}
        </div>
        <h3>${esc(c.alert.rule_description)}</h3>
        <div class="meta"><span class="mono">${esc(c.alert.agent)}</span><span>${hhmmss(c.alert.ts)} UTC</span><span>#${esc(c.id)}</span></div>
      </div>
      <span class="chev">${ICON.chev}</span>
    </a>`;
  }).join("");

  return `${topbar({ title: "Turno SOC L1", sub: "Fila de alertas", right: themeButton() })}
  <main class="content has-nav">
    <section class="card hero">
      <img src="assets/logo.svg" alt="">
      <div><h2>${open ? `${open} alerta${open > 1 ? "s" : ""} por triar` : "Fila limpa"}</h2>
      <p>Prioriza pela severidade, atribui e investiga. Evidência, não suposição.</p></div>
    </section>
    <section class="stats">
      <div class="stat"><b>${st.solved}</b><span>Casos feitos</span></div>
      <div class="stat"><b>${st.accuracy ?? "—"}${st.accuracy != null ? "%" : ""}</b><span>Precisão</span></div>
      <div class="stat"><b style="color:${st.pending ? "var(--bad)" : "inherit"}">${st.pending}</b><span>Por rever</span></div>
    </section>
    <div class="section-title">Fila <small>ordenada por severidade</small></div>
    <section class="queue">${items}</section>
  </main>${bottomNav("queue")}`;
}

// ---------------------------------------------------------------- caso
function flowBar(s, phase) {
  const done = new Set(["Priorizar"]);
  if (s.assigned) done.add("Atribuir");
  if (s.visited.includes("alert") && s.assigned) done.add("Ler alerta");
  if (s.visited.includes("playbook")) done.add("Playbook");
  if (s.visited.includes("logs") || s.visited.includes("intel")) done.add("Investigar");
  const now = phase || (!s.assigned ? "Atribuir" : { alert: "Ler alerta", playbook: "Playbook", logs: "Investigar", intel: "Investigar" }[s.tab]);
  if (phase === "Documentar") done.add("Decidir");
  return `<div class="flow">${FLOW.map(f =>
    `<span class="${f === now ? "now" : done.has(f) ? "done" : ""}">${f}</span>`).join("")}</div>`;
}

function alertCard(c, mode = "view", picks = []) {
  const a = c.alert;
  const rows = Object.entries(a.fields).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${valueBtn(v, mode, picks)}</dd>`).join("");
  return `<section class="card alert-card" style="border-left-color:var(--${a.severity === "critical" ? "crit" : a.severity === "high" ? "bad" : a.severity === "medium" ? "warn" : "ok"})">
    <div class="head">
      <div><div class="muted mono" style="font-size:12px">Regra ${esc(a.rule_id)} · nível ${a.rule_level}</div>
      <h2>${esc(a.rule_description)}</h2></div>
      <span class="badge sev-${a.severity}">${SEV_LABEL[a.severity]}</span>
    </div>
    <dl class="kv">
      <dt>timestamp</dt><dd>${valueBtn(a.ts, mode, picks)}</dd>
      <dt>agent</dt><dd>${valueBtn(a.agent, mode, picks)}</dd>
      ${rows}
    </dl>
  </section>`;
}

/** Um valor de log. mode: view (só texto) · pivot (abre ações) · tap (seleção de resposta). */
function valueBtn(v, mode, picks = []) {
  const shown = esc(fmtVal(v));
  if (mode === "view") return shown;
  if (mode === "pivot") return `<button class="val pivot" data-act="pivot" data-v="${esc(v)}">${shown}</button>`;
  return `<button class="val tap ${picks.includes(v) ? "picked" : ""}" data-act="pick" data-v="${esc(v)}">${shown}</button>`;
}

function eventCard(e, mode, picks, openRaw) {
  const fields = e.visible.map(k => `<dt>${esc(k)}</dt><dd>${valueBtn(e.fields[k], mode, picks)}</dd>`).join("");
  const raw = openRaw
    ? `<pre>${esc(JSON.stringify({ "@timestamp": e.ts, source: e.source, event_id: e.event_id, ...e.fields }, null, 2))}</pre>`
    : "";
  return `<article class="card event">
    <div class="ev-head">
      <span class="time">${mode === "view" ? hhmmss(e.ts) : `<button class="val ${mode === "tap" ? "tap" : "pivot"} ${picks.includes(e.ts) ? "picked" : ""}" data-act="${mode === "tap" ? "pick" : "pivot"}" data-v="${esc(e.ts)}">${hhmmss(e.ts)}</button>`}</span>
      <span class="muted" style="font-size:11.5px">${esc(e.source.replace("_", " "))}</span>
      ${e.event_id ? `<span class="eid">${e.event_id}</span>` : "<span></span>"}
      <div class="summary">${esc(e.summary)}</div>
    </div>
    <dl class="fields">${fields}</dl>
    <button class="raw-toggle" data-act="raw" data-id="${e.id}">${openRaw ? "Esconder log completo" : "Ver log completo (JSON)"}</button>
    ${raw}
  </article>`;
}

function pivotValues(c) {
  const vals = new Set([c.alert.agent]);
  for (const e of c.events) for (const k of PIVOT_FIELDS) if (e.fields[k] && e.fields[k] !== "-") vals.add(e.fields[k]);
  return [...vals];
}

function logsPanel(c, s, mode = "pivot", picks = []) {
  const chipVals = [...new Set(c.events.flatMap(e => ["IpAddress", "TargetUserName"].map(k => e.fields[k]).filter(Boolean)))];
  const chips = `<div class="chips">
    <button class="chip ${!s.filter ? "active" : ""}" data-act="filter" data-v="">Todos (${c.events.length})</button>
    ${chipVals.map(v => `<button class="chip ${s.filter === v ? "active" : ""}" data-act="filter" data-v="${esc(v)}">${esc(v)}</button>`).join("")}
  </div>`;
  const evs = c.events.filter(e => !s.filter || Object.values(e.fields).includes(s.filter));
  const openRaw = new Set(s.raw || []);
  return `${chips}
    <div class="faint" style="font-size:12px">Janela: alerta ±30 min · ${evs.length} evento${evs.length !== 1 ? "s" : ""}${mode === "pivot" ? " · toca num valor para pivotar" : ""}</div>
    <section class="timeline">${evs.map(e => eventCard(e, mode, picks, openRaw.has(e.id))).join("")}</section>`;
}

function intelPanel(c, s) {
  const hits = (s.lookups || []).map(k => {
    const en = c.enrichment.filter(x => x.key === k);
    if (!en.length) return `<div class="card tight"><div class="intel-card"><div class="provider">Sem resultados</div>
      <div class="key">${esc(k)}</div><div class="muted" style="font-size:13px">Nenhuma fonte tem dados sobre este valor.</div></div></div>`;
    return en.map(x => `<div class="card intel-card">
      <div class="provider">${PROVIDER[x.provider] || x.provider}</div>
      <div class="key">${esc(x.key)}</div>
      <dl class="kv">${Object.entries(x.data).map(([kk, vv]) =>
        `<dt style="font-family:var(--font)">${esc(kk)}</dt><dd class="${kk === "Reputação" && /malic/i.test(vv) ? "rep-bad" : ""}" style="font-family:var(--font)">${esc(vv)}</dd>`).join("")}</dl>
    </div>`).join("");
  }).reverse().join("");
  return `<form class="search" data-form="lookup">
      <input name="q" placeholder="IP, hash, utilizador, host…" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button class="icon-btn" aria-label="Consultar" style="width:48px;height:48px">${ICON.evidence}</button>
    </form>
    <div class="chips">${pivotValues(c).map(v => `<button class="chip" data-act="lookup" data-v="${esc(v)}">${esc(v)}</button>`).join("")}</div>
    ${hits || `<div class="empty"><img src="assets/logo.svg" alt=""><div>Consulta reputação de IPs, inventário de ativos, identidade e tickets.</div></div>`}`;
}

function playbookPanel(c) {
  const t = c.theory;
  return `<section class="card playbook">
      <div class="badge gold" style="margin-bottom:8px">Playbook · ${CATEGORY[c.category] || c.category}</div>
      <p class="lead">${esc(t.summary)}</p>
      <ul>${t.key_points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>
    </section>
    <section class="card">
      <div class="section-title">Event IDs deste caso</div>
      <div class="eid-table">${Object.entries(t.event_ids).map(([k, v]) => `<b>${esc(k)}</b><span>${esc(v)}</span>`).join("")}</div>
    </section>
    <div class="callout gold">Responde às 3 perguntas do losango: <b>esta pessoa? esta máquina? esta hora?</b></div>`;
}

function viewCase(id) {
  const c = byId(id);
  if (!c) return viewNotFound();
  const s = store.session(id);
  if (!s.visited.includes(s.tab)) { s.visited.push(s.tab); store.saveSession(id, s); }

  if (!s.assigned) {
    return `${topbar({ title: `Caso #${c.id}`, sub: "Por atribuir", back: "#/" })}
    ${flowBar(s)}
    <main class="content has-cta">
      ${alertCard(c)}
      <div class="callout info">Este alerta está na fila sem dono. Atribui-o a ti antes de investigar — num SOC real evita que dois analistas trabalhem o mesmo caso.</div>
    </main>
    <div class="cta"><button class="btn btn-gold" data-act="assign">Atribuir a mim</button></div>`;
  }

  const tabs = [["alert", "Alerta"], ["playbook", "Playbook"], ["logs", "Logs"], ["intel", "Intel"]];
  const body = {
    alert: () => alertCard(c, "pivot"),
    playbook: () => playbookPanel(c),
    logs: () => logsPanel(c, s),
    intel: () => intelPanel(c, s),
  }[s.tab]();

  return `${topbar({ title: `Caso #${c.id}`, sub: "Atribuído a ti · em investigação", back: "#/" })}
  ${flowBar(s)}
  <main class="content has-cta">
    <nav class="tabs">${tabs.map(([k, l]) => `<button class="${s.tab === k ? "active" : ""}" data-act="tab" data-v="${k}">${l}</button>`).join("")}</nav>
    ${body}
  </main>
  <div class="cta"><a class="btn btn-primary" href="#/case/${c.id}/q/0" style="text-decoration:none">Classificar o caso →</a></div>`;
}

// ---------------------------------------------------------------- perguntas
function viewQuestion(id, n) {
  const c = byId(id);
  if (!c) return viewNotFound();
  const s = store.session(id);
  if (!s.assigned) { location.hash = `#/case/${id}`; return ""; }
  n = Math.max(0, Math.min(STEPS.length - 1, n));
  const step = STEPS[n];
  const q = c.steps[step.key];
  const ans = s.answers[step.key];
  const last = n === STEPS.length - 1;
  const answered = step.type === "choice" ? !!ans : Array.isArray(ans);

  let body;
  if (step.type === "choice") {
    body = `<section class="options">${q.options.map(o => `
      <button class="option ${step.key === "decision" ? `dec-${o.id}` : ""} ${ans === o.id ? "selected" : ""}" data-act="choose" data-v="${esc(o.id)}">
        <span class="radio"></span><span>${esc(o.label)}</span>
      </button>`).join("")}</section>`;
  } else {
    const picks = Array.isArray(ans) ? ans : [];
    const noneBtn = step.key === "iocs"
      ? `<button class="none-btn ${Array.isArray(ans) && ans.length === 0 ? "selected" : ""}" data-act="none">${Array.isArray(ans) && ans.length === 0 ? "✓ " : ""}Não há IOCs a reportar</button>` : "";
    body = `<div class="callout info" style="font-size:13px">Toca nos valores dos logs para os selecionar. Podes selecionar mais do que um.</div>
      ${noneBtn}
      ${alertCard(c, "tap", picks)}
      ${logsPanel(c, s, "tap", picks)}`;
  }

  const picks = Array.isArray(ans) ? ans : [];
  const tray = step.type === "tap" && picks.length
    ? `<div class="tray"><span class="lbl">Selecionado:</span>${picks.map(v =>
      `<button class="pick" data-act="pick" data-v="${esc(v)}">${esc(fmtVal(v))} ✕</button>`).join("")}</div>` : "";

  const phase = step.phase === "decide" ? "Decidir" : "Documentar";
  return `${topbar({
    title: `Caso #${c.id}`, sub: `${phase} · ${n + 1} de ${STEPS.length}`, back: `#/case/${id}`,
    right: `<button class="icon-btn" data-act="evidence" aria-label="Rever evidência">${ICON.evidence}</button>`,
  })}
  ${flowBar(s, phase)}
  <main class="content has-cta" style="${tray ? "padding-bottom:170px" : ""}">
    <div class="q-progress"><i style="width:${((n + (answered ? 1 : 0)) / STEPS.length) * 100}%"></i></div>
    <div><div class="q-label">${esc(step.label)}</div><h2 class="q-title">${esc(q.prompt)}</h2></div>
    ${body}
  </main>
  ${tray}
  <div class="cta">
    ${n > 0 ? `<a class="btn btn-ghost" href="#/case/${id}/q/${n - 1}" style="text-decoration:none;flex:0 0 34%">← Anterior</a>` : ""}
    ${last
      ? `<button class="btn btn-gold" data-act="submit" ${answered ? "" : "disabled"}>Submeter triagem</button>`
      : `<a class="btn btn-primary" href="#/case/${id}/q/${n + 1}" style="text-decoration:none;${answered ? "" : "pointer-events:none;background:var(--surface-3);color:var(--faint)"}">Seguinte →</a>`}
  </div>`;
}

// ---------------------------------------------------------------- resultado
function viewResult(id) {
  const c = byId(id);
  const att = store.last(id);
  if (!c || !att) return viewNotFound();
  const { results, score } = gradeCase(c, att.answers);
  const color = score >= 85 ? "var(--ok)" : score >= 60 ? "var(--warn)" : "var(--bad)";
  const decRight = results[0].status === "ok";
  const verdict = score === 100 ? "Triagem perfeita"
    : decRight ? "Decisão certa — afina a documentação" : "Decisão errada — revê o raciocínio";
  const truthDec = c.steps.decision.options.find(o => o.correct).id;

  const cards = results.map(r => `<article class="card rv ${r.status}">
    <div class="rv-head"><h3>${r.status === "ok" ? "✅" : r.status === "part" ? "🟠" : "❌"} ${esc(r.label)}</h3><span class="pts">${r.pts}/${r.max}</span></div>
    <div class="ans">
      <span><b>A tua resposta:</b> ${esc(r.yours)}</span>
      ${r.status !== "ok" ? `<span><b>Correto:</b> ${esc(r.expected)}</span>` : ""}
    </div>
    ${r.feedback.map(f => `<div class="fb">
      <strong>${f.value ? `«${esc(fmtVal(f.value))}» — ` : ""}${esc(f.title)}</strong>
      ${f.missing ? `<span class="muted">Faltou: ${esc(f.missing.map(fmtVal).join(", "))}</span>` : ""}
      <span>${esc(f.explanation)}</span>
      <span class="how">${esc(f.how_to_check)}</span>
    </div>`).join("")}
  </article>`).join("");

  const twin = byId(c.twin_id);
  return `${topbar({ title: "Resultado", sub: `Caso #${c.id}`, back: "#/" })}
  <main class="content">
    <section class="card score">
      <div class="ring" style="--p:${score};--c:${color}"><div><div><b>${score}</b><br><span>/ 100</span></div></div></div>
      <div class="verdict"><h2>${verdict}</h2>
        <p class="muted" style="font-size:13px;margin-top:4px">Resposta correta: <b style="color:var(--text)">${DECISION_LABEL[truthDec]}</b></p>
        ${c.mitre ? `<p class="mono faint" style="margin-top:6px">${esc(c.mitre.technique_id)} · ${esc(c.mitre.technique_name)}</p>` : ""}
      </div>
    </section>
    <div class="section-title">Correção passo a passo</div>
    <section class="review">${cards}</section>
    <div class="section-title">O que aconteceu</div>
    <section class="card"><p style="font-size:14px">${esc(c.debrief)}</p></section>
    <div class="section-title">Relatório <small><button class="link" data-act="copy-report">Copiar</button></small></div>
    <div class="tabs" style="grid-template-columns:1fr 1fr;position:static">
      <button class="active" data-act="report" data-v="truth">Modelo correto</button>
      <button data-act="report" data-v="mine">O teu</button>
    </div>
    <pre class="report" id="report">${esc(buildReport(c, att.answers, true))}</pre>
    <div class="btn-row">
      <button class="btn btn-ghost" data-act="retry">Repetir</button>
      ${twin ? `<a class="btn btn-primary" href="#/case/${twin.id}" style="text-decoration:none">Caso gémeo →</a>` : `<a class="btn btn-primary" href="#/">Fila</a>`}
    </div>
    ${twin ? `<p class="faint" style="font-size:12.5px;text-align:center">O caso gémeo começa com o mesmo alerta mas tem a decisão oposta.</p>` : ""}
  </main>`;
}

// ---------------------------------------------------------------- revisão
function viewReview() {
  const all = store.attempts();
  const lastBy = new Map();
  for (const a of all) lastBy.set(a.caseId, a);
  const pending = [...lastBy.values()].filter(a => a.score < 100 && byId(a.caseId));

  const freq = {};
  for (const a of all) {
    const c = byId(a.caseId); if (!c) continue;
    for (const r of gradeCase(c, a.answers).results) if (r.status !== "ok") freq[r.label] = (freq[r.label] || 0) + 1;
  }
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 4);

  const list = pending.map(a => {
    const c = byId(a.caseId);
    const wrong = gradeCase(c, a.answers).results.filter(r => r.status !== "ok");
    return `<article class="card">
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:center">
        <div><div class="mono faint">#${esc(c.id)} · ${esc(CATEGORY[c.category])}</div><h3 style="font-size:15px">${esc(c.title)}</h3></div>
        <span class="badge ${a.score >= 60 ? "sev-medium" : "sev-high"}">${a.score}/100</span>
      </div>
      <div class="chips" style="margin:10px 0;flex-wrap:wrap">${wrong.map(r => `<span class="chip" style="font-family:var(--font)">${r.status === "part" ? "🟠" : "❌"} ${esc(r.label)}</span>`).join("")}</div>
      <div class="btn-row">
        <a class="btn btn-ghost" href="#/result/${c.id}" style="text-decoration:none;min-height:44px">Ver correção</a>
        <button class="btn btn-primary" style="min-height:44px" data-act="retry" data-id="${c.id}">Refazer</button>
      </div>
    </article>`;
  }).join("");

  return `${topbar({ title: "Revisão de erros", sub: "Aprende com o que falhaste", right: themeButton() })}
  <main class="content has-nav">
    ${top.length ? `<section class="card"><div class="section-title">Onde falhas mais</div>
      <div style="display:grid;gap:8px;margin-top:10px">${top.map(([l, n]) => `
        <div style="display:grid;grid-template-columns:90px 1fr 24px;gap:10px;align-items:center;font-size:13px">
          <span>${esc(l)}</span><div class="q-progress"><i style="width:${(n / top[0][1]) * 100}%;background:var(--bad)"></i></div><b class="mono">${n}</b></div>`).join("")}
      </div></section>` : ""}
    ${list || `<div class="empty"><img src="assets/logo.svg" alt=""><b style="color:var(--text)">Nada para rever</b><div>Os casos que não acertares a 100% aparecem aqui.</div></div>`}
  </main>${bottomNav("review")}`;
}

// ---------------------------------------------------------------- guia
function viewGuide() {
  const cats = [...new Set(CASES.map(c => c.category))];
  const playbooks = cats.map(cat => {
    const cs = CASES.filter(c => c.category === cat);
    const points = [...new Set(cs.flatMap(c => c.theory.key_points))];
    const eids = Object.assign({}, ...cs.map(c => c.theory.event_ids));
    return `<details class="card"><summary style="font-weight:700;cursor:pointer">${esc(CATEGORY[cat] || cat)} <span class="faint" style="font-weight:500">· ${cs.length} casos</span></summary>
      <ul style="margin:12px 0 0;padding-left:18px;display:grid;gap:8px;font-size:14px">${points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>
      <div class="eid-table" style="margin-top:12px">${Object.entries(eids).sort().map(([k, v]) => `<b>${k}</b><span>${esc(v)}</span>`).join("")}</div>
    </details>`;
  }).join("");

  const logon = [["2", "Interativo (consola)"], ["3", "Rede (SMB, falhas RDP com NLA)"], ["4", "Batch / tarefa agendada"], ["5", "Serviço"], ["7", "Desbloqueio"], ["8", "Rede, texto claro"], ["9", "NewCredentials (runas /netonly)"], ["10", "Remoto interativo (RDP)"], ["11", "Cache (offline)"]];
  const subs = [["0xC000006A", "Password errada"], ["0xC0000064", "Utilizador não existe"], ["0xC0000234", "Conta bloqueada"], ["0xC0000072", "Conta desativada"], ["0xC000006F", "Fora do horário permitido"], ["0xC0000071", "Password expirada"]];

  return `${topbar({ title: "Guia L1", sub: "Fluxo, playbooks e referência", right: themeButton() })}
  <main class="content has-nav">
    <section class="card"><div class="section-title">Fluxo de triagem</div>
      <div class="flow-mini" style="margin-top:10px">
        <div><span><b>Priorizar</b> — Critical › High › Medium › Low</span></div>
        <div><span><b>Atribuir</b> — o caso passa a ser teu</span></div>
        <div><span><b>Ler o alerta</b> — hora UTC, utilizador, host, IP, hash</span></div>
        <div><span><b>Playbook</b> — o procedimento deste tipo de alerta</span></div>
        <div><span><b>Investigar</b> — logs ±30 min, enriquecimento</span></div>
        <div><span><b>É normal?</b> Sim → FP, fechar · Dúvida → escalar · Não → TP, escalar L2</span></div>
        <div><span><b>Documentar</b> — 5W + timeline + IOCs</span></div>
      </div>
    </section>
    <section class="stats">
      <div class="stat" style="text-align:left"><b style="font-size:13px;color:var(--accent)">5W</b><span>Quem? O quê? Quando? Onde? Porquê?</span></div>
      <div class="stat" style="text-align:left"><b style="font-size:13px;color:var(--accent)">Na dúvida</b><span>escala — mas só com dúvida real</span></div>
      <div class="stat" style="text-align:left"><b style="font-size:13px;color:var(--accent)">Evidência</b><span>não suposição</span></div>
    </section>
    <div class="section-title">Playbooks</div>
    ${playbooks}
    <div class="section-title">Referência rápida</div>
    <details class="card"><summary style="font-weight:700;cursor:pointer">LogonType (4624 / 4625)</summary>
      <div class="eid-table" style="margin-top:10px">${logon.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join("")}</div></details>
    <details class="card"><summary style="font-weight:700;cursor:pointer">SubStatus de falha (4625)</summary>
      <div class="eid-table" style="margin-top:10px">${subs.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join("")}</div></details>
  </main>${bottomNav("guide")}`;
}

function viewNotFound() {
  return `${topbar({ title: "Não encontrado", back: "#/" })}<main class="content"><div class="empty">Este caso não existe.</div></main>`;
}

// ================================================================= ROUTER
let current = { name: "", id: null, n: 0 };

function route() {
  closeSheet();
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  let html;
  if (!parts.length) { current = { name: "queue" }; html = viewQueue(); }
  else if (parts[0] === "review") { current = { name: "review" }; html = viewReview(); }
  else if (parts[0] === "guide") { current = { name: "guide" }; html = viewGuide(); }
  else if (parts[0] === "case" && parts[2] === "q") { current = { name: "question", id: parts[1], n: +parts[3] || 0 }; html = viewQuestion(parts[1], current.n); }
  else if (parts[0] === "case") { current = { name: "case", id: parts[1] }; html = viewCase(parts[1]); }
  else if (parts[0] === "result") { current = { name: "result", id: parts[1] }; html = viewResult(parts[1]); }
  else html = viewNotFound();
  if (html) $app.innerHTML = html;
}

function rerender(keepScroll = true) {
  const y = window.scrollY;
  route();
  if (keepScroll) window.scrollTo(0, y);
}

window.addEventListener("hashchange", () => { route(); window.scrollTo(0, 0); });

// ================================================================= EVENTOS
function updateSession(fn) {
  const s = store.session(current.id);
  fn(s);
  store.saveSession(current.id, s);
}

document.addEventListener("click", ev => {
  const el = ev.target.closest("[data-act]");
  if (!el) return;
  const act = el.dataset.act;
  const v = el.dataset.v;
  const c = current.id ? byId(current.id) : null;

  switch (act) {
    case "close-sheet": closeSheet(); break;
    case "theme-sheet": themeSheet(); break;
    case "set-theme": setTheme(v); rerender(); themeSheet(); break;

    case "assign":
      updateSession(s => { s.assigned = true; s.tab = "alert"; });
      toast("Caso atribuído a ti");
      rerender(false);
      break;

    case "tab":
      updateSession(s => { s.tab = v; if (!s.visited.includes(v)) s.visited.push(v); });
      rerender(false);
      break;

    case "filter":
      updateSession(s => { s.filter = v || null; });
      if ($sheet.innerHTML) renderEvidence("logs"); else rerender();
      break;

    case "raw":
      updateSession(s => {
        s.raw = s.raw || [];
        s.raw = s.raw.includes(el.dataset.id) ? s.raw.filter(x => x !== el.dataset.id) : [...s.raw, el.dataset.id];
      });
      if ($sheet.innerHTML) renderEvidence("logs"); else rerender();
      break;

    case "pivot":
      openSheet(`<h3>Valor selecionado</h3>
        <div class="card tight mono" style="font-size:14px;overflow-wrap:anywhere">${esc(fmtVal(v))}</div>
        <button class="btn btn-ghost" data-act="filter-pivot" data-v="${esc(v)}">Filtrar logs por este valor</button>
        <button class="btn btn-primary" data-act="lookup-pivot" data-v="${esc(v)}">Consultar Intel</button>`);
      break;

    case "filter-pivot":
      updateSession(s => { s.filter = v; s.tab = "logs"; if (!s.visited.includes("logs")) s.visited.push("logs"); });
      closeSheet(); rerender(false);
      break;

    case "lookup-pivot":
    case "lookup":
      doLookup(v);
      if (act === "lookup-pivot" || $sheet.innerHTML) {
        if (current.name === "question") renderEvidence("intel");
        else { updateSession(s => { s.tab = "intel"; }); closeSheet(); rerender(false); }
      } else rerender();
      break;

    case "evidence": renderEvidence("logs"); break;
    case "ev-tab": renderEvidence(v); break;

    case "choose": {
      const key = STEPS[current.n].key;
      updateSession(s => { s.answers[key] = v; });
      rerender();
      break;
    }
    case "pick": {
      const key = STEPS[current.n].key;
      updateSession(s => {
        const cur = Array.isArray(s.answers[key]) ? s.answers[key] : [];
        s.answers[key] = cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v];
      });
      rerender();
      break;
    }
    case "none":
      updateSession(s => { s.answers.iocs = []; });
      rerender();
      break;

    case "submit": {
      const s = store.session(current.id);
      const { score } = gradeCase(c, s.answers);
      store.addAttempt({ caseId: c.id, at: new Date().toISOString(), score, answers: s.answers });
      store.clearSession(c.id);
      location.hash = `#/result/${c.id}`;
      break;
    }

    case "retry": {
      const id = el.dataset.id || current.id;
      store.clearSession(id);
      location.hash = `#/case/${id}`;
      break;
    }

    case "report": {
      const att = store.last(current.id);
      document.getElementById("report").textContent = buildReport(c, att.answers, v === "truth");
      el.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("active", b === el));
      break;
    }
    case "copy-report":
      navigator.clipboard?.writeText(document.getElementById("report").textContent)
        .then(() => toast("Relatório copiado"), () => toast("Não foi possível copiar"));
      break;
  }
});

document.addEventListener("submit", ev => {
  const form = ev.target.closest("[data-form=lookup]");
  if (!form) return;
  ev.preventDefault();
  const q = new FormData(form).get("q").toString().trim();
  if (!q) return;
  doLookup(q);
  if ($sheet.innerHTML) renderEvidence("intel"); else rerender();
});

function doLookup(value) {
  updateSession(s => {
    s.lookups = (s.lookups || []).filter(x => x !== value);
    s.lookups.push(value);
    if (!s.visited.includes("intel")) s.visited.push("intel");
  });
}

/** Folha "Rever evidência" usada durante as perguntas (não perde respostas). */
function renderEvidence(tab) {
  const c = byId(current.id);
  const s = store.session(current.id);
  const tabs = [["alert", "Alerta"], ["playbook", "Playbook"], ["logs", "Logs"], ["intel", "Intel"]];
  const body = { alert: () => alertCard(c, "view"), playbook: () => playbookPanel(c), logs: () => logsPanel(c, s, "view"), intel: () => intelPanel(c, s) }[tab]();
  const html = `<div style="display:flex;justify-content:space-between;align-items:center"><h3>Rever evidência</h3>
      <button class="link" data-act="close-sheet">Fechar</button></div>
    <nav class="tabs" style="position:static">${tabs.map(([k, l]) => `<button class="${tab === k ? "active" : ""}" data-act="ev-tab" data-v="${k}">${l}</button>`).join("")}</nav>
    ${body}`;
  const sheet = $sheet.querySelector(".sheet");
  if (sheet) { sheet.innerHTML = `<div class="grab"></div>${html}`; }
  else openSheet(html);
}

// ================================================================= ARRANQUE
(async function init() {
  try {
    await loadCases();
    route();
  } catch (err) {
    $app.innerHTML = `<main class="content"><div class="empty"><b style="color:var(--text)">Não foi possível carregar os casos.</b>
      <div>Abre a app através de um servidor (ex.: <code>python -m http.server</code>) e não diretamente pelo ficheiro.</div></div></main>`;
    console.error(err);
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();

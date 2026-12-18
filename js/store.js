// Persistência local (sem servidor, sem custos).
// localStorage = histórico de tentativas; sessionStorage = caso em curso.
const KEY = "ciberseg.v1";
const SKEY = "ciberseg.session.";

function read(storage, key, fallback) {
  try { return JSON.parse(storage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function write(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* modo privado / quota */ }
}

export const store = {
  attempts() { return read(localStorage, KEY, { attempts: [] }).attempts; },

  addAttempt(attempt) {
    const db = read(localStorage, KEY, { attempts: [] });
    db.attempts.push(attempt);
    write(localStorage, KEY, db);
  },

  last(caseId) {
    const list = this.attempts().filter(a => a.caseId === caseId);
    return list[list.length - 1] ?? null;
  },

  stats() {
    const lastByCase = new Map();
    for (const a of this.attempts()) lastByCase.set(a.caseId, a);
    const lasts = [...lastByCase.values()];
    const avg = lasts.length ? Math.round(lasts.reduce((s, a) => s + a.score, 0) / lasts.length) : null;
    return {
      solved: lasts.length,
      accuracy: avg,
      pending: lasts.filter(a => a.score < 100).length,
    };
  },

  session(caseId) {
    return read(sessionStorage, SKEY + caseId, null) ?? {
      assigned: false, tab: "alert", visited: [], answers: {}, filter: null, lookups: [],
    };
  },
  saveSession(caseId, s) { write(sessionStorage, SKEY + caseId, s); },
  clearSession(caseId) { try { sessionStorage.removeItem(SKEY + caseId); } catch { /* ignore */ } },
};

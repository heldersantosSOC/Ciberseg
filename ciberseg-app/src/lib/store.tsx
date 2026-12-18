// Estado global. Sem servidor: tudo fica no telemóvel (AsyncStorage).
//  persistente: perfil, tentativas, caso atual de cada família, briefings vistos, tema
//  memória:     sessões (caso em curso)
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";

import { getLevels } from "@/content/levels";
import { newCid } from "@/engine";
import { detectLang, isLang, setCurrentLang, tr, type Lang } from "@/i18n";
import { dark, light, type Colors } from "@/theme/colors";
import type { Attempt, Profile, Session, StepKey } from "./types";

const K_DATA = "ciberseg.data.v2";
const K_THEME = "ciberseg.theme";
const K_LANG = "ciberseg.lang";

export type ThemePref = "system" | "light" | "dark";

interface Data {
  profile: Profile | null;
  attempts: Attempt[];
  familyCid: Record<string, string>; // caso atual (variante) de cada família
  briefingSeen: Record<string, boolean>;
}
const EMPTY: Data = { profile: null, attempts: [], familyCid: {}, briefingSeen: {} };

export const newSession = (): Session => ({
  assigned: false, tab: "alert", visited: [], answers: {}, filter: null, lookups: [], raw: [], examined: [], hints: {}, helpUsed: 0,
});

interface Ctx {
  ready: boolean;
  colors: Colors;
  lang: Lang;
  setLang: (l: Lang) => void;
  themePref: ThemePref;
  setThemePref: (p: ThemePref) => void;
  data: Data;
  setProfile: (p: Profile) => void;
  addAttempt: (a: Attempt) => void;
  /** cid atual de uma família (cria se não existir) */
  cidFor: (family: string) => string;
  /** troca a família para uma nova variante (opcionalmente focada num passo) */
  nextVariant: (family: string, focus?: StepKey) => string;
  markBriefing: (level: number) => void;
  resetProgress: () => void;
  exportData: () => string;
  importData: (json: string) => string | null;
  session: (cid: string) => Session;
  updateSession: (cid: string, fn: (s: Session) => Session) => void;
  clearSession: (cid: string) => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [ready, setReady] = useState(false);
  const [themePref, setPref] = useState<ThemePref>("system");
  const [lang, setLangState] = useState<Lang>(() => detectLang());
  // o idioma tem de estar certo ANTES de os filhos renderizarem
  setCurrentLang(lang);
  const [data, setData] = useState<Data>(EMPTY);
  const [sessions, setSessions] = useState<Record<string, Session>>({});

  useEffect(() => {
    (async () => {
      try {
        const [d, t, l] = await Promise.all([AsyncStorage.getItem(K_DATA), AsyncStorage.getItem(K_THEME), AsyncStorage.getItem(K_LANG)]);
        if (d) setData({ ...EMPTY, ...JSON.parse(d) });
        if (t === "light" || t === "dark" || t === "system") setPref(t);
        if (isLang(l)) { setCurrentLang(l); setLangState(l); }
      } catch { /* começa vazio */ }
      setReady(true);
    })();
  }, []);

  const persist = useCallback((fn: (d: Data) => Data) => {
    setData(prev => {
      const next = fn(prev);
      AsyncStorage.setItem(K_DATA, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const setLang = useCallback((l: Lang) => { setCurrentLang(l); setLangState(l); AsyncStorage.setItem(K_LANG, l).catch(() => {}); }, []);
  const setThemePref = useCallback((p: ThemePref) => { setPref(p); AsyncStorage.setItem(K_THEME, p).catch(() => {}); }, []);
  const setProfile = useCallback((p: Profile) => persist(d => ({ ...d, profile: p })), [persist]);
  const addAttempt = useCallback((a: Attempt) => persist(d => ({ ...d, attempts: [...d.attempts, a] })), [persist]);
  const markBriefing = useCallback((level: number) => persist(d => ({ ...d, briefingSeen: { ...d.briefingSeen, [level]: true } })), [persist]);

  const cidFor = useCallback((family: string) => {
    const existing = data.familyCid[family];
    if (existing) return existing;
    const cid = newCid(family);
    persist(d => (d.familyCid[family] ? d : { ...d, familyCid: { ...d.familyCid, [family]: cid } }));
    return cid;
  }, [data.familyCid, persist]);

  const nextVariant = useCallback((family: string, focus?: StepKey) => {
    const cid = newCid(family, focus);
    persist(d => ({ ...d, familyCid: { ...d.familyCid, [family]: cid } }));
    return cid;
  }, [persist]);

  const resetProgress = useCallback(() => {
    setSessions({});
    persist(d => ({ ...EMPTY, profile: d.profile }));
  }, [persist]);

  const exportData = useCallback(() => JSON.stringify({ app: "ciberseg", v: 2, exportedAt: new Date().toISOString(), ...data }), [data]);
  const importData = useCallback((json: string) => {
    try {
      const o = JSON.parse(json);
      if (o?.app !== "ciberseg" || !Array.isArray(o.attempts)) return tr("Ficheiro inválido: não é um backup do Ciberseg.", "Invalid file: this is not a Ciberseg backup.", "Ungültige Datei: Das ist kein Ciberseg-Backup.");
      persist(() => ({ profile: o.profile ?? null, attempts: o.attempts, familyCid: o.familyCid ?? {}, briefingSeen: o.briefingSeen ?? {} }));
      return null;
    } catch { return tr("Texto inválido: cola o backup completo.", "Invalid text: paste the full backup.", "Ungültiger Text: Füge das vollständige Backup ein."); }
  }, [persist]);

  const session = useCallback((cid: string) => sessions[cid] ?? newSession(), [sessions]);
  const updateSession = useCallback((cid: string, fn: (s: Session) => Session) => {
    setSessions(prev => ({ ...prev, [cid]: fn(prev[cid] ?? newSession()) }));
  }, []);
  const clearSession = useCallback((cid: string) => setSessions(prev => { const n = { ...prev }; delete n[cid]; return n; }), []);

  const isLight = themePref === "light" || (themePref === "system" && system === "light");
  const colors = isLight ? light : dark;

  const value = useMemo<Ctx>(() => ({
    ready, colors, lang, setLang, themePref, setThemePref, data, setProfile, addAttempt, cidFor, nextVariant, markBriefing,
    resetProgress, exportData, importData, session, updateSession, clearSession,
  }), [ready, colors, lang, setLang, themePref, setThemePref, data, setProfile, addAttempt, cidFor, nextVariant, markBriefing,
    resetProgress, exportData, importData, session, updateSession, clearSession]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}
export const useColors = () => useApp().colors;

/** Progresso: domínio por família, desbloqueio de níveis, métricas de precisão. */
export function useProgress() {
  const { data } = useApp();
  return useMemo(() => {
    const byCid = new Map<string, Attempt>();
    const mastered = new Set<string>();
    for (const a of data.attempts) {
      byCid.set(a.cid, a);
      if (a.passed) mastered.add(a.family);
    }
    const unlocked = (n: number) => {
      const lv = getLevels().find(l => l.n === n);
      if (!lv?.available) return false;
      if (n === 1) return true;
      const prev = getLevels().find(l => l.n === n - 1);
      return !!prev && prev.families.length > 0 && prev.families.every(f => mastered.has(f));
    };
    const currentLevel = [...getLevels()].reverse().find(l => unlocked(l.n))?.n ?? 1;

    // matriz de precisão sobre todas as tentativas
    const m = { tpOk: 0, fpOk: 0, fn: 0, overEscalated: 0, doubt: 0, total: data.attempts.length, hints: 0, help: 0 };
    for (const a of data.attempts) {
      m.hints += a.hintsUsed; m.help += a.helpUsed;
      if (a.truthDecision === "escalate_tp") {
        if (a.decision === "escalate_tp") m.tpOk++;
        else if (a.decision === "close_fp") m.fn++;
        else m.doubt++;
      } else {
        if (a.decision === "close_fp") m.fpOk++;
        else if (a.decision === "escalate_tp") m.overEscalated++;
        else m.doubt++;
      }
    }
    const pendingFamilies = getLevels().flatMap(l => l.families).filter(f => {
      const tries = data.attempts.filter(a => a.family === f);
      return tries.length > 0 && !tries[tries.length - 1].passed;
    });
    return { byCid, mastered, unlocked, currentLevel, metrics: m, pendingFamilies };
  }, [data.attempts]);
}

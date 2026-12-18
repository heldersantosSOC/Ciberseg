// Idiomas: português (pt), inglês (en) e alemão (de).
// Módulo puro (sem React Native) para também funcionar no motor de casos e nos testes em Node.
//
// Uso: tr("texto pt", "english text", "deutscher Text").
// O idioma atual vive numa variável de módulo; o AppProvider atualiza-a antes de cada render
// e força a re-renderização dos ecrãs quando o utilizador troca de idioma.

export type Lang = "pt" | "en" | "de";
export const LANGS: { id: Lang; label: string; locale: string }[] = [
  { id: "pt", label: "Português", locale: "pt-PT" },
  { id: "en", label: "English", locale: "en-GB" },
  { id: "de", label: "Deutsch", locale: "de-DE" },
];

let current: Lang = "pt";
export const getLang = (): Lang => current;
export const setCurrentLang = (l: Lang) => { current = l; };
export const isLang = (v: unknown): v is Lang => v === "pt" || v === "en" || v === "de";
export const localeOf = (l: Lang = current) => LANGS.find(x => x.id === l)!.locale;

/** Escolhe o texto do idioma atual. Argumentos: pt, en, de. */
export const tr = (pt: string, en: string, de: string): string => (current === "en" ? en : current === "de" ? de : pt);

/** Idioma sugerido a partir do idioma do telemóvel (pt → pt, de → de, resto → en). */
export function detectLang(): Lang {
  try {
    const loc = (Intl.DateTimeFormat().resolvedOptions().locale || "").toLowerCase();
    if (loc.startsWith("pt")) return "pt";
    if (loc.startsWith("de")) return "de";
    return "en";
  } catch {
    return "pt";
  }
}

/** Constrói conteúdo estático uma vez por idioma (teoria, níveis…). */
export function perLang<T>(build: () => T): () => T {
  const cache: Partial<Record<Lang, T>> = {};
  return () => (cache[current] ??= build());
}

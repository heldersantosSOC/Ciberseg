import { Platform } from "react-native";

// Cores da marca: azul #2A35E8 · dourado #FFD100 / #A6871A
const shared = {
  brand: "#2A35E8",
  gold: "#FFD100",
  goldDark: "#A6871A",
  onGold: "#1A1400",
  ok: "#22C55E",
  warn: "#F59E0B",
  bad: "#EF4444",
  crit: "#E11D48",
  white: "#FFFFFF",
};

export const dark = {
  ...shared,
  scheme: "dark" as "dark" | "light",
  bg: "#000000",
  surface: "#111113",
  surface2: "#1A1A1D",
  surface3: "#26262B",
  border: "#2C2C32",
  text: "#F2F3F7",
  muted: "#9A9CA8",
  faint: "#66687A",
  brandHi: "#6E78FF",
  accent: "#FFD100", // dourado para texto
  codeBg: "#08080A",
  codeText: "#C4C8D8",
  sev: { low: "#4ADE80", medium: "#FBBF24", high: "#F87171", critical: "#FB7185" },
  sevBg: { low: "rgba(34,197,94,0.14)", medium: "rgba(245,158,11,0.16)", high: "rgba(239,68,68,0.16)", critical: "rgba(225,29,72,0.22)" },
  fbBad: "#FCA5A5",
  fbHow: "#BAC2FF",
  brandSoft: "rgba(42,53,232,0.16)",
  goldSoft: "rgba(255,209,0,0.12)",
  backdrop: "rgba(0,0,0,0.6)",
};

export type Colors = typeof dark;

export const light: Colors = {
  ...shared,
  scheme: "light",
  bg: "#FFFFFF",
  surface: "#F5F6F9",
  surface2: "#ECEEF3",
  surface3: "#DFE2EA",
  border: "#E1E4EC",
  text: "#0D0F18",
  muted: "#555B70",
  faint: "#8A90A3",
  brandHi: "#2A35E8",
  accent: "#8A6D00", // dourado escuro, legível sobre branco
  codeBg: "#0D0F18",
  codeText: "#D6DAE8",
  sev: { low: "#15803D", medium: "#B45309", high: "#B91C1C", critical: "#BE123C" },
  sevBg: { low: "rgba(34,197,94,0.14)", medium: "rgba(245,158,11,0.18)", high: "rgba(239,68,68,0.14)", critical: "rgba(225,29,72,0.14)" },
  fbBad: "#B91C1C",
  fbHow: "#2A35E8",
  brandSoft: "rgba(42,53,232,0.10)",
  goldSoft: "rgba(255,209,0,0.18)",
  backdrop: "rgba(13,15,24,0.45)",
};

export const mono = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });
export const radius = { sm: 8, md: 14, lg: 20 };

// Avatares originais com tema SOC (desenho próprio, sem personagens de terceiros).
import { tr } from "@/i18n";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

export const AVATARS: { id: string; label: string; bg: string; fg: string; paths: string[] }[] = [
  { id: "shield", label: "Guardião", bg: "#2A35E8", fg: "#FFD100", paths: ["M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z", "M9 12l2 2 4-4"] },
  { id: "terminal", label: "Operador", bg: "#111827", fg: "#4ADE80", paths: ["M4 5h16v14H4z", "M7 10l3 2-3 2", "M12 15h5"] },
  { id: "radar", label: "Sentinela", bg: "#0E7490", fg: "#E0F2FE", paths: ["M12 12L18 6", "M12 3a9 9 0 109 9", "M12 7a5 5 0 105 5"] },
  { id: "key", label: "Guardião de chaves", bg: "#A6871A", fg: "#FFFFFF", paths: ["M14 10a4 4 0 11-4-4 4 4 0 014 4z", "M13 13l7 7", "M17 17l2-2", "M19 19l1.5-1.5"] },
  { id: "eye", label: "Observador", bg: "#7C3AED", fg: "#F5F3FF", paths: ["M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z", "M12 9a3 3 0 110 6 3 3 0 010-6z"] },
  { id: "lock", label: "Defensor", bg: "#BE123C", fg: "#FFE4E6", paths: ["M6 11h12v9H6z", "M8.5 11V8a3.5 3.5 0 017 0v3", "M12 15v2"] },
  { id: "bug", label: "Caçador", bg: "#15803D", fg: "#DCFCE7", paths: ["M9 8a3 3 0 016 0v1H9z", "M7 10h10v5a5 5 0 01-10 0z", "M12 10v10", "M4 13h3M17 13h3M5 8l2 2M19 8l-2 2M5 19l2-2M19 19l-2-2"] },
  { id: "network", label: "Analista de rede", bg: "#EA580C", fg: "#FFF7ED", paths: ["M12 5v5M7 14l3.5-3M17 14l-3.5-3", "M12 3a2 2 0 110 4 2 2 0 010-4z", "M6 14a2 2 0 110 4 2 2 0 010-4z", "M18 14a2 2 0 110 4 2 2 0 010-4z"] },
];

export const avatarLabel = (id: string): string => ({
  shield: tr("Guardião", "Guardian", "Wächter"),
  terminal: tr("Operador", "Operator", "Operator"),
  radar: tr("Sentinela", "Sentinel", "Wachposten"),
  key: tr("Guardião de chaves", "Keykeeper", "Schlüsselhüter"),
  eye: tr("Observador", "Observer", "Beobachter"),
  lock: tr("Defensor", "Defender", "Verteidiger"),
  bug: tr("Caçador", "Hunter", "Jäger"),
  network: tr("Analista de rede", "Network analyst", "Netzwerkanalyst"),
} as Record<string, string>)[id] ?? id;

export function Avatar({ id, size = 48, ring }: { id: string; size?: number; ring?: string }) {
  const a = AVATARS.find(x => x.id === id) ?? AVATARS[0];
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {ring ? <Circle cx={24} cy={24} r={23} fill="none" stroke={ring} strokeWidth={2} /> : null}
      <Circle cx={24} cy={24} r={ring ? 20 : 24} fill={a.bg} />
      <G transform={`translate(${ring ? 12.5 : 11} ${ring ? 12.5 : 11}) scale(${ring ? 0.96 : 1.08})`} fill="none" stroke={a.fg} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        {a.paths.map((d, i) => <Path key={i} d={d} />)}
      </G>
      <Rect width={0} height={0} />
    </Svg>
  );
}

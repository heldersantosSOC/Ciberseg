// Componentes base (design system Ciberseg).
import { router } from "expo-router";
import type { ReactNode } from "react";
import {
  Modal, Pressable, ScrollView, StyleSheet, Text, View,
  type StyleProp, type TextStyle, type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from "react-native-svg";

import { tr } from "@/i18n";
import { useColors } from "@/lib/store";
import { mono, radius, type Colors } from "@/theme/colors";

// ---------------------------------------------------------------- logo (só o escudo)
export function Logo({ size = 28, gap }: { size?: number; gap?: string }) {
  const c = useColors();
  const stripe = gap ?? c.bg;
  return (
    <Svg width={(size * 291) / 384} height={size} viewBox="0 0 291 384">
      <Defs>
        <ClipPath id="shield">
          <Path d="M0 0H291V197C291 290 220 350 145.5 384C71 350 0 290 0 197Z" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#shield)">
        <Rect width={145.5} height={384} fill={c.goldDark} />
        <Rect x={145.5} width={145.5} height={384} fill={c.gold} />
        <G fill="none" stroke={stripe} strokeWidth={12}>
          <Path d="M-6 99Q145.5 125 297 99" />
          <Path d="M-6 167Q145.5 191 297 167" />
          <Path d="M-6 230Q145.5 252 297 230" />
          <Path d="M35 295Q145.5 317 256 295" strokeLinecap="round" />
        </G>
      </G>
    </Svg>
  );
}

// ---------------------------------------------------------------- ícones (traço)
const ICONS: Record<string, string[]> = {
  back: ["M15 18l-6-6 6-6"],
  chev: ["M9 6l6 6-6 6"],
  queue: ["M22 12h-6l-2 3h-4l-2-3H2", "M5.5 5.1L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.5-6.9A2 2 0 0016.7 4H7.3a2 2 0 00-1.8 1.1z"],
  review: ["M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8", "M3 3v5h5", "M12 7v5l3 2"],
  guide: ["M4 19.5A2.5 2.5 0 016.5 17H20", "M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"],
  settings: ["M4 21v-7", "M4 10V3", "M12 21v-9", "M12 8V3", "M20 21v-5", "M20 12V3", "M1 14h6", "M9 8h6", "M17 16h6"],
  search: ["M21 21l-4.3-4.3"],
  copy: ["M8 4h10a2 2 0 012 2v12", "M4 8h10a2 2 0 012 2v10H6a2 2 0 01-2-2z"],
  close: ["M18 6L6 18", "M6 6l12 12"],
  download: ["M12 3v12", "M7 10l5 5 5-5", "M5 21h14"],
  help: ["M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3", "M12 17h.01"],
  bulb: ["M9 18h6", "M10 22h4", "M12 2a7 7 0 00-4 12.7V16h8v-1.3A7 7 0 0012 2z"],
};
export function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const c = useColors();
  const col = color ?? c.text;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {name === "search" && <Circle cx={11} cy={11} r={7} />}
      {name === "help" && <Circle cx={12} cy={12} r={10} />}
      {(ICONS[name] ?? []).map((d, i) => <Path key={i} d={d} />)}
    </Svg>
  );
}

// ---------------------------------------------------------------- texto
type TProps = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number; selectable?: boolean };
export function T({ children, style, numberOfLines, selectable }: TProps) {
  const c = useColors();
  return <Text selectable={selectable} numberOfLines={numberOfLines} style={[{ color: c.text, fontSize: 15, lineHeight: 21 }, style]}>{children}</Text>;
}
export function Muted({ children, style }: TProps) {
  const c = useColors();
  return <T style={[{ color: c.muted, fontSize: 13, lineHeight: 18 }, style]}>{children}</T>;
}
export function Mono({ children, style, selectable }: TProps) {
  return <T selectable={selectable} style={[{ fontFamily: mono, fontSize: 12.5, lineHeight: 18 }, style]}>{children}</T>;
}
export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Text style={{ color: c.muted, fontSize: 12.5, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" }}>{children}</Text>
      {right}
    </View>
  );
}

// ---------------------------------------------------------------- superfícies
export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const c = useColors();
  const base: ViewStyle = { backgroundColor: c.surface, borderColor: c.border, borderWidth: 1, borderRadius: radius.md, padding: 14 };
  if (onPress) {
    return <Pressable onPress={onPress} style={({ pressed }) => [base, pressed && { backgroundColor: c.surface2 }, style]}>{children}</Pressable>;
  }
  return <View style={[base, style]}>{children}</View>;
}

export function Badge({ label, color, bg, style }: { label: string; color: string; bg: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: "flex-start" }, style]}>
      <Text style={{ color, fontSize: 11, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}

type BtnKind = "primary" | "gold" | "ghost";
export function Button({ label, onPress, kind = "primary", disabled, style }: {
  label: string; onPress: () => void; kind?: BtnKind; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg = disabled ? c.surface3 : kind === "primary" ? c.brand : kind === "gold" ? c.gold : c.surface;
  const fg = disabled ? c.faint : kind === "gold" ? c.onGold : kind === "primary" ? c.white : c.text;
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{
        minHeight: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 18,
        backgroundColor: bg, opacity: pressed ? 0.85 : 1,
        borderWidth: kind === "ghost" ? 1 : 0, borderColor: c.border,
      }, style]}
    >
      <Text style={{ color: fg, fontWeight: "700", fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label }: { icon: string; onPress: () => void; label: string }) {
  const c = useColors();
  return (
    <Pressable accessibilityLabel={label} onPress={onPress} hitSlop={6}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center",
        backgroundColor: pressed ? c.surface2 : c.surface, borderWidth: 1, borderColor: c.border })}>
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

export function Chip({ label, active, onPress, monoFont = true }: { label: string; active?: boolean; onPress?: () => void; monoFont?: boolean }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} style={{
      paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
      borderColor: active ? c.brandHi : c.border, backgroundColor: active ? c.brandSoft : c.surface,
    }}>
      <Text style={{ fontSize: 12, fontFamily: monoFont ? mono : undefined, color: active ? c.text : c.muted }}>{label}</Text>
    </Pressable>
  );
}

export function Callout({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "gold" }) {
  const c = useColors();
  return (
    <View style={{
      borderRadius: radius.md, padding: 12, borderWidth: 1,
      backgroundColor: tone === "info" ? c.brandSoft : c.goldSoft,
      borderColor: tone === "info" ? c.brandHi + "55" : c.gold + "66",
    }}>
      {typeof children === "string" ? <T style={{ fontSize: 13.5, lineHeight: 19 }}>{children}</T> : children}
    </View>
  );
}

/** Lista chave → valor. */
export function KV({ rows, monoKeys = true }: { rows: [string, ReactNode][]; monoKeys?: boolean }) {
  const c = useColors();
  return (
    <View style={{ gap: 6, marginTop: 10 }}>
      {rows.map(([k, v], i) => (
        <View key={k + i} style={{ flexDirection: "row", gap: 10 }}>
          <Text style={{ width: "38%", color: c.muted, fontFamily: monoKeys ? mono : undefined, fontSize: 12 }}>{k}</Text>
          <View style={{ flex: 1 }}>{typeof v === "string" ? <Mono>{v}</Mono> : v}</View>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- estrutura do ecrã
export function TopBar({ title, sub, back, right }: { title: string; sub?: string; back?: boolean | (() => void); right?: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const onBack = typeof back === "function" ? back : () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <View style={{
      paddingTop: insets.top + 10, paddingBottom: 10, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 12,
      backgroundColor: c.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border,
    }}>
      {back ? <IconButton icon="back" label={tr("Voltar", "Back", "Zurück")} onPress={onBack} /> : <Logo size={30} />}
      <View style={{ flex: 1 }}>
        <T numberOfLines={1} style={{ fontSize: 17, fontWeight: "700" }}>{title}</T>
        {sub ? <Muted numberOfLines={1} style={{ fontSize: 12 }}>{sub}</Muted> : null}
      </View>
      {right}
    </View>
  );
}

export function Screen({ children, footer, header, overlay, scroll = true, extraBottom = 0, scrollKey }: {
  children: ReactNode; footer?: ReactNode; header?: ReactNode; overlay?: ReactNode; scroll?: boolean; extraBottom?: number; scrollKey?: string;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const padBottom = (footer ? 96 + insets.bottom : 24) + extraBottom;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {header}
      {scroll ? (
        <ScrollView key={scrollKey} contentContainerStyle={{ padding: 16, paddingBottom: padBottom, gap: 14 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : <View style={{ flex: 1, padding: 16, gap: 14 }}>{children}</View>}
      {footer ? (
        <View style={{
          position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12,
          paddingBottom: insets.bottom + 12, backgroundColor: c.bg, flexDirection: "row", gap: 10,
          borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border,
        }}>{footer}</View>
      ) : null}
      {overlay}
    </View>
  );
}

/** Folha inferior (bottom sheet) simples. */
export function Sheet({ visible, onClose, children, title }: { visible: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: c.backdrop }} onPress={onClose} />
      <View style={{
        maxHeight: "88%", backgroundColor: c.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22,
        borderWidth: 1, borderColor: c.border, paddingTop: 10, paddingBottom: insets.bottom + 16,
      }}>
        <View style={{ width: 40, height: 4, borderRadius: 4, backgroundColor: c.surface3, alignSelf: "center", marginBottom: 6 }} />
        {title ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 6 }}>
            <T style={{ fontSize: 16, fontWeight: "700" }}>{title}</T>
            <Pressable onPress={onClose} hitSlop={10}><Text style={{ color: c.brandHi, fontWeight: "600" }}>{tr("Fechar", "Close", "Schließen")}</Text></Pressable>
          </View>
        ) : null}
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 12 }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}

export function Segmented<V extends string>({ options, value, onChange }: {
  options: [V, string][]; value: V; onChange: (v: V) => void;
}) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", padding: 4, gap: 4, backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.border }}>
      {options.map(([v, l]) => (
        <Pressable key={v} onPress={() => onChange(v)} style={{
          flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: "center", backgroundColor: value === v ? c.brand : "transparent",
        }}>
          <Text style={{ fontSize: 13, fontWeight: "600", color: value === v ? c.white : c.muted }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ProgressBar({ value, color }: { value: number; color?: string }) {
  const c = useColors();
  return (
    <View style={{ height: 4, borderRadius: 4, backgroundColor: c.surface3, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: "100%", backgroundColor: color ?? c.gold, borderRadius: 4 }} />
    </View>
  );
}

export const sevColors = (c: Colors, s: keyof Colors["sev"]) => ({ color: c.sev[s], bg: c.sevBg[s] });

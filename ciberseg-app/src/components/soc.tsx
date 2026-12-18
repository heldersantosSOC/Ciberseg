// Componentes do domínio SOC: alerta, eventos, logs, intel, playbook, fluxo.
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { router } from "expo-router";

import { getLevel } from "@/content/levels";
import { BAD_REP, providerLabel, repKey } from "@/content/labels";
import { tr } from "@/i18n";
import { SEV_LABEL, fmtVal, hhmmss, type Phase } from "@/lib/grade";
import { useApp, useColors } from "@/lib/store";
import type { Case, LogEvent, Session } from "@/lib/types";
import { mono, radius } from "@/theme/colors";
import { Badge, Callout, Card, Chip, Icon, Mono, Muted, T, sevColors } from "./ui";

export type ValMode = "view" | "pivot" | "tap";
export interface ValCtx {
  mode: ValMode;
  picks?: string[];
  onPick?: (v: string) => void;
  onPivot?: (v: string) => void;
}

// ---------------------------------------------------------------- valor de log
export function Val({ v, ctx, small }: { v: string; ctx: ValCtx; small?: boolean }) {
  const c = useColors();
  const text = fmtVal(v);
  const fs = small ? 12 : 12.5;
  if (ctx.mode === "view") return <Mono style={{ fontSize: fs }}>{text}</Mono>;
  const picked = ctx.mode === "tap" && ctx.picks?.includes(v);
  return (
    <Pressable
      testID={ctx.mode === "tap" ? "tapval" : "pivotval"}
      onPress={() => (ctx.mode === "tap" ? ctx.onPick?.(v) : ctx.onPivot?.(v))}
      hitSlop={4}
      style={({ pressed }) => ({
        alignSelf: "flex-start", paddingHorizontal: 5, paddingVertical: 1, marginLeft: -5, borderRadius: 5,
        backgroundColor: picked ? c.gold : ctx.mode === "tap" ? (pressed ? c.brandSoft : c.brandSoft) : pressed ? c.surface3 : "transparent",
        borderWidth: ctx.mode === "tap" ? 1 : 0, borderStyle: picked ? "solid" : "dashed",
        borderColor: picked ? c.gold : c.brandHi + "77",
      })}
    >
      <Text style={{
        fontFamily: mono, fontSize: fs, color: picked ? c.onGold : c.text, fontWeight: picked ? "700" : "400",
        textDecorationLine: ctx.mode === "pivot" ? "underline" : "none", textDecorationStyle: "dotted", textDecorationColor: c.faint,
      }}>{text}</Text>
    </Pressable>
  );
}

function FieldRows({ rows, ctx }: { rows: [string, string][]; ctx: ValCtx }) {
  const c = useColors();
  return (
    <View style={{ gap: 5 }}>
      {rows.map(([k, v]) => (
        <View key={k} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
          <Text style={{ width: "40%", color: c.muted, fontFamily: mono, fontSize: 11.5, paddingTop: 2 }}>{k}</Text>
          <View style={{ flex: 1 }}><Val v={v} ctx={ctx} /></View>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- alerta
export function AlertCard({ c: kase, ctx }: { c: Case; ctx: ValCtx }) {
  const c = useColors();
  const a = kase.alert;
  const sc = sevColors(c, a.severity);
  return (
    <Card style={{ borderLeftWidth: 4, borderLeftColor: sc.color, gap: 10 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Mono style={{ color: c.muted, fontSize: 11.5 }}>{tr("Regra", "Rule", "Regel")} {a.rule_id} · {tr("nível", "level", "Stufe")} {a.rule_level}</Mono>
          <T style={{ fontSize: 17, fontWeight: "700" }}>{a.rule_description}</T>
        </View>
        <Badge label={SEV_LABEL[a.severity]} color={sc.color} bg={sc.bg} />
      </View>
      <FieldRows ctx={ctx} rows={[["timestamp", a.ts], ["agent", a.agent], ...Object.entries(a.fields)]} />
    </Card>
  );
}

// ---------------------------------------------------------------- evento
export function EventCard({ e, ctx: baseCtx, raw, onToggleRaw, onExamine }: {
  e: LogEvent; ctx: ValCtx; raw: boolean; onToggleRaw: () => void; onExamine?: () => void;
}) {
  const c = useColors();
  const ctx: ValCtx = {
    ...baseCtx,
    onPivot: v => { onExamine?.(); baseCtx.onPivot?.(v); },
    onPick: v => { onExamine?.(); baseCtx.onPick?.(v); },
  };
  const tsCtx = ctx;
  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <View style={{ padding: 14, paddingBottom: 8, gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {ctx.mode === "view"
            ? <Mono style={{ color: c.accent, fontWeight: "600", fontSize: 12 }}>{hhmmss(e.ts)}</Mono>
            : <TsVal ts={e.ts} ctx={tsCtx} />}
          <Muted style={{ flex: 1, fontSize: 11.5 }}>{e.source.replace("_", " ")}</Muted>
          {e.event_id ? (
            <View style={{ backgroundColor: c.surface3, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Mono style={{ fontSize: 11, fontWeight: "700" }}>{String(e.event_id)}</Mono>
            </View>
          ) : null}
        </View>
        <T style={{ fontSize: 14, fontWeight: "600" }}>{e.summary}</T>
      </View>
      <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
        <FieldRows ctx={ctx} rows={e.visible.map(k => [k, e.fields[k]] as [string, string])} />
      </View>
      <Pressable onPress={() => { onExamine?.(); onToggleRaw(); }} style={{ borderTopWidth: 1, borderTopColor: c.border, paddingHorizontal: 14, paddingVertical: 10 }}>
        <Text style={{ color: c.brandHi, fontSize: 12.5, fontWeight: "600" }}>{raw ? tr("Esconder log completo", "Hide full log", "Vollständiges Log ausblenden") : tr("Ver log completo (JSON)", "View full log (JSON)", "Vollständiges Log anzeigen (JSON)")}</Text>
      </Pressable>
      {raw ? (
        <ScrollView horizontal style={{ backgroundColor: c.codeBg, borderTopWidth: 1, borderTopColor: c.border }}>
          <Text selectable style={{ fontFamily: mono, fontSize: 11.5, lineHeight: 17, color: c.codeText, padding: 12 }}>
            {JSON.stringify({ "@timestamp": e.ts, source: e.source, event_id: e.event_id, ...e.fields }, null, 2)}
          </Text>
        </ScrollView>
      ) : null}
    </Card>
  );
}

/** Timestamp tocável, mostrado curto (HH:MM:SS) mas com o valor ISO completo. */
function TsVal({ ts, ctx }: { ts: string; ctx: ValCtx }) {
  const c = useColors();
  const picked = ctx.mode === "tap" && ctx.picks?.includes(ts);
  return (
    <Pressable onPress={() => (ctx.mode === "tap" ? ctx.onPick?.(ts) : ctx.onPivot?.(ts))} hitSlop={4} style={{
      paddingHorizontal: 5, paddingVertical: 1, borderRadius: 5,
      backgroundColor: picked ? c.gold : ctx.mode === "tap" ? c.brandSoft : "transparent",
      borderWidth: ctx.mode === "tap" ? 1 : 0, borderStyle: picked ? "solid" : "dashed", borderColor: picked ? c.gold : c.brandHi + "77",
    }}>
      <Text style={{ fontFamily: mono, fontSize: 12, fontWeight: "600", color: picked ? c.onGold : c.accent }}>{hhmmss(ts)}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------- logs
export function LogsPanel({ c: kase, ctx }: { c: Case; ctx: ValCtx }) {
  const { session, updateSession } = useApp();
  const s = session(kase.id);
  const chipVals = [...new Set(kase.events.flatMap(e => ["IpAddress", "TargetUserName"].map(k => e.fields[k]).filter(Boolean)))];
  const evs = kase.events.filter(e => !s.filter || Object.values(e.fields).includes(s.filter));
  const setFilter = (v: string | null) => updateSession(kase.id, x => ({ ...x, filter: v }));
  const toggleRaw = (id: string) => updateSession(kase.id, x => ({ ...x, raw: x.raw.includes(id) ? x.raw.filter(r => r !== id) : [...x.raw, id] }));
  const examine = (id: string) => updateSession(kase.id, x => (x.examined.includes(id) ? x : { ...x, examined: [...x.examined, id] }));
  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        <Chip label={`${tr("Todos", "All", "Alle")} (${kase.events.length})`} active={!s.filter} onPress={() => setFilter(null)} />
        {chipVals.map(v => <Chip key={v} label={v} active={s.filter === v} onPress={() => setFilter(v)} />)}
      </ScrollView>
      <Muted style={{ fontSize: 12 }}>
        {tr("Janela: alerta ±30 min", "Window: alert ±30 min", "Fenster: Alarm ±30 Min.")} · {evs.length} {evs.length !== 1 ? tr("eventos", "events", "Ereignisse") : tr("evento", "event", "Ereignis")}{ctx.mode === "pivot" ? tr(" · toca num valor para pivotar", " · tap a value to pivot", " · tippe auf einen Wert zum Pivotieren") : ""}
      </Muted>
      {evs.map(e => <EventCard key={e.id} e={e} ctx={ctx} raw={s.raw.includes(e.id)} onToggleRaw={() => toggleRaw(e.id)} onExamine={() => examine(e.id)} />)}
    </View>
  );
}

// ---------------------------------------------------------------- intel
const PIVOT_FIELDS = ["IpAddress", "TargetUserName", "SubjectUserName", "WorkstationName", "CallerComputerName"];

export function lookup(s: Session, value: string): Session {
  return { ...s, lookups: [...s.lookups.filter(x => x !== value), value], visited: s.visited.includes("intel") ? s.visited : [...s.visited, "intel"] };
}

export function IntelPanel({ c: kase }: { c: Case }) {
  const c = useColors();
  const { session, updateSession } = useApp();
  const s = session(kase.id);
  const [q, setQ] = useState("");
  const suggestions = [...new Set([kase.alert.agent, ...kase.events.flatMap(e => PIVOT_FIELDS.map(k => e.fields[k]).filter(v => v && v !== "-"))])];
  const run = (v: string) => { const t = v.trim(); if (t) updateSession(kase.id, x => lookup(x, t)); setQ(""); };

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          value={q} onChangeText={setQ} onSubmitEditing={() => run(q)} returnKeyType="search"
          placeholder={tr("IP, hash, utilizador, host…", "IP, hash, user, host…", "IP, Hash, Benutzer, Host…")} placeholderTextColor={c.faint}
          autoCapitalize="none" autoCorrect={false}
          style={{ flex: 1, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: c.text, fontFamily: mono, fontSize: 13 }}
        />
        <Pressable onPress={() => run(q)} style={{ width: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
          <Icon name="search" size={20} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {suggestions.map(v => <Chip key={v} label={v} onPress={() => run(v)} />)}
      </ScrollView>
      {s.lookups.length === 0 ? (
        <Muted style={{ textAlign: "center", paddingVertical: 24 }}>{tr("Consulta reputação de IPs, inventário de ativos, identidade e tickets.", "Look up IP reputation, asset inventory, identity and tickets.", "Frage IP-Reputation, Asset-Inventar, Identität und Tickets ab.")}</Muted>
      ) : [...s.lookups].reverse().map(k => {
        const hits = kase.enrichment.filter(x => x.key === k);
        if (!hits.length) return (
          <Card key={k} style={{ gap: 2 }}>
            <Text style={{ color: c.faint, fontSize: 11, fontWeight: "700", letterSpacing: 0.6 }}>{tr("SEM RESULTADOS", "NO RESULTS", "KEINE ERGEBNISSE")}</Text>
            <Mono style={{ fontSize: 15, fontWeight: "700" }}>{k}</Mono>
            <Muted>{tr("Nenhuma fonte tem dados sobre este valor.", "No source has data on this value.", "Keine Quelle hat Daten zu diesem Wert.")}</Muted>
          </Card>
        );
        return hits.map((x, i) => (
          <Card key={k + i} style={{ gap: 2 }}>
            <Text style={{ color: c.accent, fontSize: 11, fontWeight: "700", letterSpacing: 0.6 }}>{providerLabel(x.provider).toUpperCase()}</Text>
            <Mono style={{ fontSize: 15, fontWeight: "700" }}>{x.key}</Mono>
            <View style={{ gap: 6, marginTop: 8 }}>
              {Object.entries(x.data).map(([kk, vv]) => (
                <View key={kk} style={{ flexDirection: "row", gap: 10 }}>
                  <Muted style={{ width: "38%" }}>{kk}</Muted>
                  <T style={{ flex: 1, fontSize: 13.5, color: kk === repKey() && BAD_REP.test(vv) ? c.sev.high : c.text, fontWeight: kk === repKey() ? "700" : "400" }}>{vv}</T>
                </View>
              ))}
            </View>
          </Card>
        ));
      })}
    </View>
  );
}

// ---------------------------------------------------------------- playbook (teoria do nível, resumida)
export function PlaybookPanel({ c: kase }: { c: Case }) {
  const c = useColors();
  const lv = getLevel(kase.level);
  if (!lv) return null;
  return (
    <View style={{ gap: 10 }}>
      <Badge label={`Playbook · ${tr("Nível", "Level", "Level")} ${lv.n} — ${lv.title}`} color={c.accent} bg={c.goldSoft} />
      {lv.cards.map(card => (
        <Card key={card.id} style={{ gap: 6 }}>
          <T style={{ fontWeight: "700", fontSize: 14.5 }}>{card.title}</T>
          <T style={{ fontSize: 13.5, lineHeight: 19 }}>{card.summary}</T>
        </Card>
      ))}
      <Callout tone="gold">{tr("Responde às 3 perguntas do losango: esta pessoa? esta máquina? esta hora?", "Answer the diamond's 3 questions: this person? this machine? this time?", "Beantworte die 3 Fragen der Raute: diese Person? dieser Rechner? diese Zeit?")}</Callout>
      <Pressable onPress={() => router.push(`/theory/${lv.n}`)}>
        <Text style={{ color: c.brandHi, fontWeight: "600", textAlign: "center", paddingVertical: 6 }}>{tr("Ver teoria completa do nível →", "View the level's full theory →", "Vollständige Theorie des Levels ansehen →")}</Text>
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------- fluxo
type FlowId = "prioritize" | "assign" | "read" | "playbook" | "investigate" | "decide" | "document";
const FLOW: FlowId[] = ["prioritize", "assign", "read", "playbook", "investigate", "decide", "document"];
const flowLabel = (f: FlowId): string => ({
  prioritize: tr("Priorizar", "Prioritise", "Priorisieren"),
  assign: tr("Atribuir", "Assign", "Zuweisen"),
  read: tr("Ler alerta", "Read alert", "Alarm lesen"),
  playbook: "Playbook",
  investigate: tr("Investigar", "Investigate", "Untersuchen"),
  decide: tr("Decidir", "Decide", "Entscheiden"),
  document: tr("Documentar", "Document", "Dokumentieren"),
} as Record<FlowId, string>)[f];

export function FlowBar({ s, phase }: { s: Session; phase?: Phase }) {
  const c = useColors();
  const done = new Set<FlowId>(["prioritize"]);
  if (s.assigned) { done.add("assign"); done.add("read"); }
  if (s.visited.includes("playbook")) done.add("playbook");
  if (s.visited.includes("logs") || s.visited.includes("intel")) done.add("investigate");
  if (phase === "document") done.add("decide");
  const now: FlowId = phase ?? (!s.assigned ? "assign" : ({ alert: "read", playbook: "playbook", logs: "investigate", intel: "investigate" } as const)[s.tab]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, borderBottomWidth: 1, borderBottomColor: c.border, backgroundColor: c.bg }}
      contentContainerStyle={{ gap: 4, paddingHorizontal: 16, paddingVertical: 10 }}>
      {FLOW.map(f => {
        const isNow = f === now, isDone = done.has(f) && !isNow;
        return (
          <View key={f} style={{
            paddingHorizontal: 9, paddingVertical: 5, borderRadius: 999, borderWidth: 1,
            backgroundColor: isNow ? c.gold : c.surface, borderColor: isNow ? c.gold : isDone ? c.brandHi + "55" : c.border,
          }}>
            <Text style={{ fontSize: 11, fontWeight: "600", color: isNow ? c.onGold : isDone ? c.brandHi : c.faint }}>{flowLabel(f)}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

export function SevStripe({ sev }: { sev: Case["alert"]["severity"] }) {
  const c = useColors();
  return <View style={{ width: 4, alignSelf: "stretch", borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: c.sev[sev] }} />;
}

export const cardRadius = radius.md;

// Definições: aparência, atualizações (EAS Update) e dados.
import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import { router } from "expo-router";
import * as Updates from "expo-updates";
import { useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Button, Card, Logo, Muted, Screen, SectionTitle, Segmented, T, TopBar } from "@/components/ui";
import { getLevels } from "@/content/levels";
import { LANGS, localeOf, tr } from "@/i18n";
import { useApp, useColors, type ThemePref } from "@/lib/store";
import type { Lang } from "@/i18n";

const TEAM = ["Hélder Santos", "Nelson Sousa", "Rania Fortes"];

type UpdState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "downloading" }
  | { kind: "ready" }
  | { kind: "uptodate" }
  | { kind: "unavailable" }
  | { kind: "error"; msg: string };

export default function Settings() {
  const c = useColors();
  const { themePref, setThemePref, lang, setLang, data, resetProgress, exportData, importData } = useApp();
  const LEVELS = getLevels();
  const attempts = data.attempts;
  const [dataMsg, setDataMsg] = useState<string | null>(null);
  const [upd, setUpd] = useState<UpdState>({ kind: "idle" });
  const [confirmReset, setConfirmReset] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? "—";
  const updatesActive = Platform.OS !== "web" && !__DEV__ && Updates.isEnabled;

  async function checkUpdates() {
    // Em Expo Go / desenvolvimento a API de updates não existe: o código vem direto do PC.
    if (!updatesActive) { setUpd({ kind: "unavailable" }); return; }
    try {
      setUpd({ kind: "checking" });
      const res = await Updates.checkForUpdateAsync();
      if (!res.isAvailable) { setUpd({ kind: "uptodate" }); return; }
      setUpd({ kind: "downloading" });
      await Updates.fetchUpdateAsync();
      setUpd({ kind: "ready" });
    } catch (e) {
      setUpd({ kind: "error", msg: e instanceof Error ? e.message : String(e) });
    }
  }

  const status: Record<UpdState["kind"], string> = {
    idle: "",
    checking: tr("A procurar…", "Checking…", "Suche läuft…"),
    downloading: tr("Nova versão encontrada. A descarregar…", "New version found. Downloading…", "Neue Version gefunden. Wird heruntergeladen…"),
    ready: tr("Atualização descarregada. Reinicia para aplicar.", "Update downloaded. Restart to apply.", "Update heruntergeladen. Zum Anwenden neu starten."),
    uptodate: tr("Já tens a versão mais recente.", "You already have the latest version.", "Du hast bereits die neueste Version."),
    unavailable: tr("Estás no Expo Go / modo de desenvolvimento: o código vem diretamente do PC e já está sempre atualizado. Esta opção funciona no APK instalado.", "You're in Expo Go / development mode: the code comes straight from your PC and is always up to date. This option works in the installed APK.", "Du bist in Expo Go / im Entwicklungsmodus: Der Code kommt direkt vom PC und ist immer aktuell. Diese Option funktioniert in der installierten APK."),
    error: upd.kind === "error" ? tr(`Não foi possível verificar (${upd.msg}). Confirma a ligação à internet.`, `Could not check (${upd.msg}). Check your internet connection.`, `Prüfung nicht möglich (${upd.msg}). Prüfe deine Internetverbindung.`) : "",
  };

  return (
    <Screen header={<TopBar title={tr("Definições", "Settings", "Einstellungen")} sub={tr("Perfil, idioma, aparência, atualizações e dados", "Profile, language, appearance, updates and data", "Profil, Sprache, Darstellung, Updates und Daten")} />}>
      <SectionTitle>{tr("Perfil", "Profile", "Profil")}</SectionTitle>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar id={data.profile?.avatar ?? "shield"} size={52} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: "700", fontSize: 16 }}>{data.profile?.name}</T>
          <Muted style={{ fontSize: 12 }}>{tr("Desde", "Since", "Seit")} {data.profile ? new Date(data.profile.createdAt).toLocaleDateString(localeOf(lang)) : "—"}</Muted>
        </View>
        <Button kind="ghost" label={tr("Editar", "Edit", "Bearbeiten")} style={{ minHeight: 40 }} onPress={() => router.push({ pathname: "/onboarding", params: { edit: "1" } })} />
      </Card>

      <SectionTitle>{tr("Idioma", "Language", "Sprache")}</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Muted>{tr("Escolhe o idioma da app, incluindo os casos e a teoria.", "Choose the app language, including the cases and theory.", "Wähle die Sprache der App, einschließlich der Fälle und der Theorie.")}</Muted>
        <Segmented<Lang> options={LANGS.map(l => [l.id, l.label] as [Lang, string])} value={lang} onChange={setLang} />
      </Card>

      <SectionTitle>{tr("Aparência", "Appearance", "Darstellung")}</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Muted>{tr("Escolhe o fundo da app. \"Sistema\" segue o modo do telemóvel.", "Choose the app background. \"System\" follows the phone's mode.", "Wähle den Hintergrund der App. „System“ folgt dem Modus des Telefons.")}</Muted>
        <Segmented<ThemePref> options={[["light", tr("Claro", "Light", "Hell")], ["dark", tr("Escuro", "Dark", "Dunkel")], ["system", tr("Sistema", "System", "System")]]} value={themePref} onChange={setThemePref} />
      </Card>

      <SectionTitle>{tr("Atualizações", "Updates", "Updates")}</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Row k={tr("Versão da app", "App version", "App-Version")} v={appVersion} />
        <Row k="Runtime" v={Updates.runtimeVersion || "—"} />
        <Row k={tr("Canal", "Channel", "Kanal")} v={Updates.channel || "—"} />
        <Row k={tr("Pacote atual", "Current bundle", "Aktuelles Paket")} v={updatesActive ? (Updates.isEmbeddedLaunch ? tr("Original do APK", "Original from the APK", "Original aus der APK") : `Update ${Updates.updateId?.slice(0, 8) ?? ""}`) : tr("Desenvolvimento", "Development", "Entwicklung")} />
        <Row k={tr("Níveis disponíveis", "Levels available", "Verfügbare Levels")} v={`${LEVELS.filter(l => l.available).length} ${tr("de", "of", "von")} ${LEVELS.length}`} />

        {upd.kind === "ready"
          ? <Button kind="gold" label={tr("Reiniciar e aplicar", "Restart and apply", "Neu starten und anwenden")} onPress={() => Updates.reloadAsync()} />
          : <Button label={tr("Procurar atualizações", "Check for updates", "Nach Updates suchen")} disabled={upd.kind === "checking" || upd.kind === "downloading"} onPress={checkUpdates} />}

        {upd.kind === "checking" || upd.kind === "downloading" ? <ActivityIndicator color={c.brandHi} /> : null}
        {status[upd.kind] ? (
          <T style={{ fontSize: 13.5, lineHeight: 19, color: upd.kind === "error" ? c.sev.high : upd.kind === "uptodate" || upd.kind === "ready" ? c.sev.low : c.muted }}>
            {status[upd.kind]}
          </T>
        ) : null}
        <Muted style={{ fontSize: 12 }}>{tr("Casos novos e melhorias chegam por aqui, sem reinstalar a app.", "New cases and improvements arrive here, without reinstalling the app.", "Neue Fälle und Verbesserungen kommen hierüber, ohne die App neu zu installieren.")}</Muted>
      </Card>

      <SectionTitle>{tr("Dados", "Data", "Daten")}</SectionTitle>
      <Card style={{ gap: 10 }}>
        <T style={{ fontSize: 14 }}>{tr("O teu progresso fica guardado apenas neste telemóvel. Não há contas nem servidor — se desinstalares a app, perde-se.", "Your progress is stored only on this phone. There are no accounts or server — if you uninstall the app, it is lost.", "Dein Fortschritt wird nur auf diesem Telefon gespeichert. Es gibt weder Konten noch Server — wenn du die App deinstallierst, geht er verloren.")}</T>
        <Row k={tr("Tentativas guardadas", "Saved attempts", "Gespeicherte Versuche")} v={String(attempts.length)} />
        <Button kind="ghost" label={tr("Exportar progresso (copiar)", "Export progress (copy)", "Fortschritt exportieren (kopieren)")} onPress={async () => {
          await Clipboard.setStringAsync(exportData());
          setDataMsg(tr("Backup copiado. Cola-o num sítio seguro (ex.: notas, email para ti próprio).", "Backup copied. Paste it somewhere safe (e.g. notes, an email to yourself).", "Backup kopiert. Füge es an einem sicheren Ort ein (z. B. Notizen, E-Mail an dich selbst)."));
        }} />
        <Button kind="ghost" label={tr("Importar progresso (colar)", "Import progress (paste)", "Fortschritt importieren (einfügen)")} onPress={async () => {
          const txt = await Clipboard.getStringAsync();
          const err = importData(txt);
          setDataMsg(err ?? tr("Progresso importado.", "Progress imported.", "Fortschritt importiert."));
        }} />
        {dataMsg ? <Muted style={{ fontSize: 12.5 }}>{dataMsg}</Muted> : null}
        {confirmReset ? (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button kind="ghost" label={tr("Cancelar", "Cancel", "Abbrechen")} style={{ flex: 1 }} onPress={() => setConfirmReset(false)} />
            <Button label={tr("Apagar tudo", "Delete everything", "Alles löschen")} style={{ flex: 1, backgroundColor: c.bad }} onPress={() => { resetProgress(); setConfirmReset(false); }} />
          </View>
        ) : (
          <Button kind="ghost" label={tr("Apagar progresso", "Delete progress", "Fortschritt löschen")} disabled={!attempts.length} onPress={() => setConfirmReset(true)} />
        )}
        {confirmReset ? <Muted>{tr("Apaga todas as tentativas e níveis desbloqueados (o perfil mantém-se). Não pode ser desfeito.", "Deletes all attempts and unlocked levels (the profile stays). This cannot be undone.", "Löscht alle Versuche und freigeschalteten Levels (das Profil bleibt erhalten). Das kann nicht rückgängig gemacht werden.")}</Muted> : null}
      </Card>

      <SectionTitle>{tr("Sobre", "About", "Über")}</SectionTitle>
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Logo size={44} />
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: "800", fontSize: 17 }}>Ciberseg</T>
            <Muted style={{ fontSize: 12 }}>{tr("Treino prático de triagem SOC Level 1", "Hands-on SOC Level 1 triage training", "Praktisches SOC-Level-1-Triage-Training")} · v{appVersion}</Muted>
          </View>
        </View>
        <T style={{ fontSize: 13.5, lineHeight: 19 }}>
          {tr("Simulador de casos SOC L1 com logs realistas, variantes geradas a cada tentativa e correção explicada passo a passo. Todos os dados dos casos são fictícios.", "SOC L1 case simulator with realistic logs, variants generated on every attempt and step-by-step explained feedback. All case data is fictional.", "SOC-L1-Fallsimulator mit realistischen Logs, bei jedem Versuch neu erzeugten Varianten und Schritt für Schritt erklärter Auswertung. Alle Falldaten sind fiktiv.")}
        </T>
        <View style={{ gap: 6 }}>
          <Muted style={{ fontSize: 12, fontWeight: "700" }}>{tr("DESENVOLVIDO POR", "DEVELOPED BY", "ENTWICKELT VON")}</Muted>
          {TEAM.map(n => <T key={n} style={{ fontSize: 14.5, fontWeight: "600" }}>{n}</T>)}
          <Muted style={{ fontSize: 12.5 }}>{tr("Todos funcionários da Ciberseg.", "All Ciberseg employees.", "Alle Mitarbeiter von Ciberseg.")}</Muted>
        </View>
      </Card>
    </Screen>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <Muted style={{ fontSize: 13.5 }}>{k}</Muted>
      <T style={{ fontSize: 13.5, fontWeight: "600", flexShrink: 1, textAlign: "right" }}>{v}</T>
    </View>
  );
}

// Primeira entrada: criar utilizador (só nome + avatar, sem login). Também usado para editar o perfil.
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AVATARS, Avatar, avatarLabel } from "@/components/Avatar";
import { Button, Logo, Muted, Segmented, T } from "@/components/ui";
import { LANGS, tr, type Lang } from "@/i18n";
import { useApp, useColors } from "@/lib/store";

export default function Onboarding() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { data, setProfile, lang, setLang } = useApp();
  const [name, setName] = useState(data.profile?.name ?? "");
  const [avatar, setAvatar] = useState(data.profile?.avatar ?? AVATARS[0].id);
  const valid = name.trim().length >= 2;

  const save = () => {
    setProfile({ name: name.trim().slice(0, 24), avatar, createdAt: data.profile?.createdAt ?? new Date().toISOString() });
    if (edit) router.back(); else router.replace("/");
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 24, gap: 20 }} keyboardShouldPersistTaps="handled">
        <Segmented<Lang> options={LANGS.map(l => [l.id, l.label] as [Lang, string])} value={lang} onChange={setLang} />

        <View style={{ alignItems: "center", gap: 10 }}>
          <Logo size={64} />
          <T style={{ fontSize: 24, fontWeight: "800" }}>{edit ? tr("Editar perfil", "Edit profile", "Profil bearbeiten") : tr("Bem-vindo ao Ciberseg", "Welcome to Ciberseg", "Willkommen bei Ciberseg")}</T>
          <Muted style={{ textAlign: "center", fontSize: 14, lineHeight: 20 }}>
            {edit ? tr("Muda o teu nome ou personagem.", "Change your name or character.", "Ändere deinen Namen oder deine Figur.") : tr("Treino prático de triagem SOC L1. Erra, percebe porquê e volta a tentar com um caso novo.", "Hands-on SOC L1 triage training. Get it wrong, understand why and try again with a new case.", "Praktisches SOC-L1-Triage-Training. Mach Fehler, versteh warum und versuche es mit einem neuen Fall erneut.")}
          </Muted>
        </View>

        <View style={{ gap: 8 }}>
          <T style={{ fontWeight: "700" }}>{tr("Como te chamas?", "What's your name?", "Wie heißt du?")}</T>
          <TextInput
            value={name} onChangeText={setName} placeholder={tr("O teu nome de analista", "Your analyst name", "Dein Analystenname")} placeholderTextColor={c.faint}
            maxLength={24} autoCapitalize="words"
            style={{ backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: 14, padding: 14, fontSize: 16, color: c.text }}
          />
          <Muted style={{ fontSize: 12 }}>{tr("Sem conta nem password: fica guardado só neste telemóvel.", "No account or password: it's stored only on this phone.", "Kein Konto und kein Kennwort: Es wird nur auf diesem Telefon gespeichert.")}</Muted>
        </View>

        <View style={{ gap: 10 }}>
          <T style={{ fontWeight: "700" }}>{tr("Escolhe a tua personagem", "Choose your character", "Wähle deine Figur")}</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "space-between" }}>
            {AVATARS.map(a => {
              const sel = a.id === avatar;
              return (
                <Pressable key={a.id} onPress={() => setAvatar(a.id)} style={{
                  width: "22%", alignItems: "center", gap: 6, paddingVertical: 10, borderRadius: 14, borderWidth: 2,
                  borderColor: sel ? c.gold : "transparent", backgroundColor: sel ? c.goldSoft : c.surface,
                }}>
                  <Avatar id={a.id} size={52} />
                  <Text numberOfLines={1} style={{ fontSize: 10.5, color: sel ? c.text : c.muted, fontWeight: sel ? "700" : "400" }}>{avatarLabel(a.id)}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Button kind="gold" label={edit ? tr("Guardar", "Save", "Speichern") : tr("Começar o turno", "Start the shift", "Schicht beginnen")} disabled={!valid} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

import { Redirect } from "expo-router";
import Tabs from "expo-router/js-tabs";

import { Icon } from "@/components/ui";
import { tr } from "@/i18n";
import { useApp, useColors, useProgress } from "@/lib/store";

export default function TabsLayout() {
  const c = useColors();
  const { data } = useApp();
  const { pendingFamilies } = useProgress();

  if (!data.profile) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.bg },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.faint,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: tr("Início", "Home", "Start"), tabBarIcon: ({ color }) => <Icon name="queue" color={String(color)} /> }} />
      <Tabs.Screen
        name="review"
        options={{
          title: tr("Revisão", "Review", "Auswertung"),
          tabBarIcon: ({ color }) => <Icon name="review" color={String(color)} />,
          tabBarBadge: pendingFamilies.length ? pendingFamilies.length : undefined,
          tabBarBadgeStyle: { backgroundColor: c.bad, color: c.white, fontSize: 10 },
        }}
      />
      <Tabs.Screen name="guide" options={{ title: tr("Guia", "Guide", "Leitfaden"), tabBarIcon: ({ color }) => <Icon name="guide" color={String(color)} /> }} />
      <Tabs.Screen name="settings" options={{ title: tr("Definições", "Settings", "Einstellungen"), tabBarIcon: ({ color }) => <Icon name="settings" color={String(color)} /> }} />
    </Tabs>
  );
}

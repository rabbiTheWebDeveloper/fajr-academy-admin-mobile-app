import React, { useMemo, useState } from "react";
import { View } from "react-native";
import Constants from "expo-constants";

import { useAuth } from "@/auth/AuthContext";
import { usePermissions } from "@/auth/PermissionContext";
import { tapFeedback } from "@/lib/device";
import { titleCase } from "@/lib/format";
import { visibleMenu } from "@/navigation/menu";
import { ModuleGrid } from "@/screens/core/HomeScreen";
import { useTheme, type ThemeMode } from "@/theme/ThemeContext";
import { Avatar, Badge, Button, Card, EmptyState, Row, Screen, SearchBar, Segmented, T, confirmAsync, type IconName } from "@/ui";

const THEME_OPTIONS: { value: ThemeMode; label: string; icon: IconName }[] = [
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
  { value: "system", label: "Auto", icon: "smartphone" },
];

/** The Menu tab: the account, every module the role may open (searchable), appearance and sign-out */
export default function MenuScreen() {
  const { mode, setMode } = useTheme();
  const { user, signOut, refreshUser } = useAuth();
  const { can, isSuperAdmin } = usePermissions();
  const [query, setQuery] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = visibleMenu(can);
    if (!q) return all;
    return all
      .map((group) => ({ ...group, items: group.items.filter((item) => `${item.label} ${item.keywords ?? ""} ${group.group}`.toLowerCase().includes(q)) }))
      .filter((group) => group.items.length > 0);
    // `can` changes identity with the user's permissions
  }, [can, query]);

  const handleSignOut = async () => {
    const yes = await confirmAsync({ title: "Log out?", message: "You will need your password to sign in again.", confirmText: "Log out", destructive: true });
    if (!yes) return;
    setSigningOut(true);
    await signOut();
  };

  const refresh = async () => {
    setRefreshing(true);
    await refreshUser();
    setRefreshing(false);
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Card padding={14}>
        <Row gap={14}>
          <Avatar uri={user?.avatar} name={user?.fullName} size={52} square />
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <T variant="title" numberOfLines={1}>
              {user?.fullName || "Admin"}
            </T>
            {user?.email ? (
              <T variant="small" color="muted" numberOfLines={1}>
                {user.email}
              </T>
            ) : null}
            <Row gap={6} wrap>
              <Badge label={user?.role ? titleCase(user.role.replace(/-/g, " ")) : "Admin"} tone="warning" />
              {isSuperAdmin ? <Badge label="Full access" tone="success" icon="shield" /> : null}
            </Row>
          </View>
        </Row>
      </Card>

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search modules" />

      {groups.length === 0 ? (
        <EmptyState compact icon="search" title="No module matches" message={query ? `Nothing is called "${query.trim()}".` : "Your role has no modules yet. Ask an administrator."} />
      ) : (
        groups.map((group) => (
          <View key={group.group} style={{ gap: 10 }}>
            <T variant="label" color="faint">
              {group.group}
            </T>
            <ModuleGrid items={group.items} />
          </View>
        ))
      )}

      <View style={{ gap: 8 }}>
        <T variant="label" color="faint">
          Appearance
        </T>
        <Segmented
          value={mode}
          onChange={(next) => {
            tapFeedback();
            setMode(next);
          }}
          options={THEME_OPTIONS}
        />
      </View>

      <Button title={signingOut ? "Signing out…" : "Log Out"} icon="log-out" variant="dangerSoft" size="lg" block loading={signingOut} onPress={() => void handleSignOut()} />

      <T variant="caption" color="faint" center>
        Fajr Admin · version {Constants.expoConfig?.version ?? "1.0.0"}
      </T>
    </Screen>
  );
}

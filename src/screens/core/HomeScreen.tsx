import React, { useLayoutEffect } from "react";
import { Pressable, Text, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation, type ParamListBase } from "@react-navigation/native";

import { useAuth } from "@/auth/AuthContext";
import { usePermissions } from "@/auth/PermissionContext";
import { tapFeedback } from "@/lib/device";
import { titleCase } from "@/lib/format";
import { AppHeader } from "@/navigation/AppHeader";
import { visibleMenu, type MenuItem } from "@/navigation/menu";
import { useNav } from "@/navigation/nav";
import DashboardScreen from "@/screens/dashboard/DashboardScreen";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { GradientCard, Screen, T } from "@/ui";

/** A module tile: icon on top, name underneath. Used by the launcher here and by the Menu tab. */
export function ModuleTile({ item, onPress }: { item: MenuItem; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      android_ripple={{ color: c.border }}
      style={{ flex: 1, minHeight: 86, justifyContent: "space-between", padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}
    >
      <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: c.primarySoft, alignItems: "center", justifyContent: "center" }}>
        {item.mIcon ? <MaterialCommunityIcons name={item.mIcon} size={19} color={c.primary} /> : <Feather name={item.icon ?? "circle"} size={18} color={c.primary} />}
      </View>
      <Text numberOfLines={2} style={{ color: c.text, fontSize: 13, fontWeight: "600", lineHeight: 17 }}>
        {item.label}
      </Text>
    </Pressable>
  );
}

/** Tiles in rows of two (an odd last tile keeps its half width) */
export function ModuleGrid({ items }: { items: MenuItem[] }) {
  const nav = useNav();
  const rows: MenuItem[][] = [];
  for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  return (
    <View style={{ gap: 10 }}>
      {rows.map((row) => (
        <View key={row[0].route} style={{ flexDirection: "row", gap: 10 }}>
          {row.map((item) => (
            <ModuleTile key={item.route} item={item} onPress={() => nav.go(item.route)} />
          ))}
          {row.length === 1 ? <View style={{ flex: 1 }} /> : null}
        </View>
      ))}
    </View>
  );
}

/** What a role without the main dashboard sees on Home: a welcome card and the modules it may open */
function Launcher() {
  const { user } = useAuth();
  const { can } = usePermissions();
  const groups = visibleMenu(can);
  const firstName = (user?.fullName || "").trim().split(/\s+/)[0] || "there";

  return (
    <Screen>
      <GradientCard gradient="navy" padding={18}>
        <T variant="label" color="gold">
          {user?.role ? titleCase(user.role.replace(/-/g, " ")) : "Welcome"}
        </T>
        <T variant="h1" color="onDark" style={{ marginTop: 4 }}>
          Assalamu alaikum, {firstName}
        </T>
        <T color="onDarkMuted" style={{ marginTop: 4 }}>
          Choose a module to get started.
        </T>
      </GradientCard>
      {groups.map((group) => (
        <View key={group.group} style={{ gap: 10 }}>
          <T variant="label" color="faint">
            {group.group}
          </T>
          <ModuleGrid items={group.items} />
        </View>
      ))}
    </Screen>
  );
}

/** The Home tab: the main dashboard for roles that may see it, otherwise a launcher of the role's own modules */
export default function HomeScreen() {
  const { can } = usePermissions();
  const navigation = useNavigation<BottomTabNavigationProp<ParamListBase>>();
  const showDashboard = can("dashboard");

  // The tab's app bar takes the route's neutral "Home" title; only say "Dashboard" when the dashboard is what shows.
  // A layout effect so the bar never paints the wrong title first.
  useLayoutEffect(() => {
    const title = showDashboard ? "Dashboard" : "Home";
    navigation.setOptions({ header: () => <AppHeader title={title} /> });
  }, [navigation, showDashboard]);

  return showDashboard ? <DashboardScreen /> : <Launcher />;
}

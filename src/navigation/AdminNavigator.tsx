import React, { useMemo } from "react";
import { Text, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { createBottomTabNavigator, type BottomTabNavigationOptions } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccessDenied, usePermissions } from "@/auth/PermissionContext";
import { tapFeedback } from "@/lib/device";
import { AppHeader } from "@/navigation/AppHeader";
import { ALL_MENU_ITEMS, tabRoutesFor } from "@/navigation/menu";
import { TabNamesContext } from "@/navigation/nav";
import { ROUTES } from "@/navigation/registry";
import { TABS_HOST, setRouteTable, type RouteDef } from "@/navigation/route-table";
import { useTheme } from "@/theme/ThemeContext";
import type { Palette } from "@/theme/palette";
import { InTabsContext, Screen, type IconName } from "@/ui";

setRouteTable(ROUTES);

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const OPEN_TO_ALL = new Set(ALL_MENU_ITEMS.filter((item) => item.openToAll).map((item) => item.route));

/** Every screen is wrapped once: the permission check the website's layout does, and the "inside tabs" flag */
function buildScreen(route: RouteDef, inTabs: boolean): React.ComponentType {
  const Component = route.component;
  function Guarded() {
    const { can } = usePermissions();
    const allowed = !route.permission || OPEN_TO_ALL.has(route.name) || can(route.permission);
    const body = allowed ? (
      <Component />
    ) : (
      <Screen>
        <AccessDenied featureName={route.title} style={{ marginTop: 40 }} />
      </Screen>
    );
    return inTabs ? <InTabsContext.Provider value={true}>{body}</InTabsContext.Provider> : body;
  }
  Guarded.displayName = `${inTabs ? "Tab" : "Page"}(${route.name})`;
  return Guarded;
}

// Built once: a component per route for the stack, and one for when the same route sits in the tab bar
const STACK_SCREENS = new Map(ROUTES.map((route) => [route.name, buildScreen(route, false)]));
const TAB_SCREENS = new Map(ROUTES.map((route) => [route.name, buildScreen(route, true)]));

function tabBarOptions(c: Palette, isDark: boolean, bottomInset: number): BottomTabNavigationOptions {
  return {
    tabBarActiveTintColor: isDark ? c.gold : c.navy,
    tabBarInactiveTintColor: c.textFaint,
    // Room for the icon pill and the label, plus the phone's gesture bar underneath
    tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, borderTopWidth: 1, elevation: 12, height: 64 + bottomInset, paddingTop: 6, paddingBottom: bottomInset + 6 },
    tabBarHideOnKeyboard: true,
    sceneStyle: { backgroundColor: c.bg },
  };
}

function tabOptions(title: string, icon: IconName, label: string, isDark: boolean): BottomTabNavigationOptions {
  return {
    title: label,
    header: () => <AppHeader title={title} />,
    tabBarAccessibilityLabel: title,
    tabBarIcon: ({ focused, color }) => (
      <View style={{ width: 46, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: focused ? (isDark ? "rgba(223,183,108,0.14)" : "rgba(11,26,69,0.08)") : "transparent" }}>
        <Feather name={icon} size={20} color={color} />
      </View>
    ),
    tabBarLabel: ({ color, children }) => (
      <Text numberOfLines={1} style={{ color, fontSize: 10.5, fontWeight: "700" }}>
        {children}
      </Text>
    ),
  };
}

interface TabSpec {
  route: string;
  label: string;
  icon: IconName;
}

function AdminTabs({ tabs }: { tabs: TabSpec[] }) {
  const { c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator screenOptions={tabBarOptions(c, isDark, insets.bottom)} screenListeners={{ tabPress: () => tapFeedback() }} backBehavior="firstRoute">
      {tabs.map((tab) => {
        const route = ROUTES.find((r) => r.name === tab.route);
        const component = TAB_SCREENS.get(tab.route);
        if (!route || !component) return null;
        return <Tab.Screen key={tab.route} name={tab.route} component={component} options={tabOptions(route.title, tab.icon, tab.label, isDark)} />;
      })}
    </Tab.Navigator>
  );
}

/**
 * The signed-in app: a bottom tab bar (Home, up to three modules the role may open, Menu) with every other
 * page pushed on top of it. Pages are listed in each area's routes.tsx and collected in registry.ts.
 */
export default function AdminNavigator() {
  const { c } = useTheme();
  const { can, user } = usePermissions();

  // The tab bar depends on the role's permissions, which the server can change while the app is open
  const permissionKey = (user?.permissions ?? []).join("|") + user?.role;
  const tabs = useMemo<TabSpec[]>(
    () => [{ route: "Home", label: "Home", icon: "home" }, ...tabRoutesFor(can), { route: "Menu", label: "Menu", icon: "grid" }],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permissionKey]
  );
  const tabNames = useMemo(() => tabs.map((tab) => tab.route), [tabs]);
  const TabsHost = useMemo(() => {
    function Host() {
      return <AdminTabs tabs={tabs} />;
    }
    return Host;
  }, [tabs]);

  return (
    <TabNamesContext.Provider value={tabNames}>
      <Stack.Navigator screenOptions={{ contentStyle: { backgroundColor: c.bg }, animation: "slide_from_right" }}>
        <Stack.Screen name={TABS_HOST} component={TabsHost} options={{ headerShown: false }} />
        {ROUTES.filter((route) => !tabNames.includes(route.name)).map((route) => (
          <Stack.Screen
            key={route.name}
            name={route.name}
            component={STACK_SCREENS.get(route.name) as React.ComponentType}
            options={({ route: current }) => ({
              header: () => <AppHeader title={String((current.params as { __title?: string } | undefined)?.__title || route.title)} canGoBack hideBell={route.name === "Notifications"} />,
            })}
          />
        ))}
      </Stack.Navigator>
    </TabNamesContext.Provider>
  );
}

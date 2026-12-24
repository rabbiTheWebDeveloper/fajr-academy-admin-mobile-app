import type { RouteDef } from "@/navigation/route-table";
import AdminAppUpdateScreen from "@/screens/system/AdminAppUpdateScreen";
import AuditLogsScreen from "@/screens/system/AuditLogsScreen";
import RolesScreen from "@/screens/system/RolesScreen";
import SettingsScreen from "@/screens/system/SettingsScreen";
import SystemHealthScreen from "@/screens/system/SystemHealthScreen";
import VisitorStatsScreen from "@/screens/system/VisitorStatsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Roles", title: "Role & Permission", path: "/roles", permission: "roles-permissions", component: RolesScreen },
  { name: "Settings", title: "Settings", path: "/settings", permission: "settings", component: SettingsScreen },
  { name: "SystemHealth", title: "System Health", path: "/system-health", permission: "system-health", component: SystemHealthScreen },
  { name: "AuditLogs", title: "Audit Logs", path: "/audit-logs", permission: "audit-logs", component: AuditLogsScreen },
  { name: "VisitorStats", title: "Visitor Stats", path: "/visitor-stats", permission: "visitor-stats", component: VisitorStatsScreen },
  { name: "AdminAppUpdate", title: "Admin Mobile App", path: "/admin-app-update", permission: "dashboard", component: AdminAppUpdateScreen },
];

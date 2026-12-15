import React from "react";
import { Pressable, View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { usePermissions } from "@/auth/PermissionContext";
import { tapFeedback } from "@/lib/device";
import { formatNumber, titleCase } from "@/lib/format";
import { useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { radius, type Tone } from "@/theme/palette";
import { money } from "@/screens/dashboard/parts/shared";
import type { DashboardStats } from "@/screens/dashboard/parts/useDashboardStats";
import { ErrorState, GradientCard, IconButton, IconChip, Row, SkeletonTiles, StatTile, T, TileGrid, type IconName, type MIconName } from "@/ui";

/** The page heading: the website's "Operations & Administration Hub" bar with its Refresh button */
export function HubHeader({ onRefresh, refreshing }: { onRefresh: () => void; refreshing: boolean }) {
  const { user } = useAuth();
  return (
    <GradientCard gradient="navy" padding={18}>
      <Row align="flex-start" gap={12}>
        <View style={{ flex: 1 }}>
          <T variant="label" color="gold">
            {user?.role ? titleCase(user.role) : "Dashboard"}
          </T>
          <T variant="h2" color="onDark" style={{ marginTop: 4 }} accessibilityRole="header">
            Operations & Administration Hub
          </T>
          <T variant="small" color="onDarkMuted" style={{ marginTop: 4 }}>
            Control center for all Fajr Academy ERP modules, schedules and operations.
          </T>
        </View>
        <IconButton icon="refresh-cw" color="#ffffff" background="rgba(255,255,255,0.16)" onPress={onRefresh} disabled={refreshing} accessibilityLabel="Refresh statistics" />
      </Row>
    </GradientCard>
  );
}

/**
 * The four headline numbers; each opens its page, as the website's cards link there. A tile only opens its page
 * for a role that may view it (the module each page's route checks), so nobody lands on "Access restricted";
 * the number itself still shows.
 */
export function KpiTiles({ stats }: { stats: DashboardStats }) {
  const nav = useNav();
  const { can } = usePermissions();
  const { kpis, loading, error, retry } = stats;

  if (loading && !kpis) return <SkeletonTiles count={4} />;
  if (!kpis) return <ErrorState compact title="Could not load the dashboard numbers" message={error} onRetry={retry} />;

  const linkTo = (module: string, path: string) => (can(module) ? () => nav.openPath(path) : undefined);
  const rating = kpis.avgTeacherRating && kpis.avgTeacherRating !== "N/A" ? `${kpis.avgTeacherRating}/5` : "N/A";
  return (
    <TileGrid>
      <KpiTile label="Active Students" value={formatNumber(kpis.activeStudents ?? 0)} sub={`of ${formatNumber(kpis.totalStudents ?? 0)} total`} icon="users" gradient="blue" onPress={linkTo("student-crm", "/students")} hint="Opens the student list" />
      <KpiTile label="Total Teachers" value={formatNumber(kpis.totalTeachers ?? 0)} sub={`${formatNumber(kpis.activeTeachers ?? 0)} active`} mIcon="school-outline" gradient="violet" onPress={linkTo("teacher-management", "/teachers")} hint="Opens the teacher list" />
      <KpiTile label="Monthly Revenue" value={money(kpis.monthlyRevenue)} sub="Completed this month" mIcon="cash-multiple" gradient="emerald" onPress={linkTo("finance-billing", "/finance")} hint="Opens Finance & Billing" />
      <KpiTile label="Avg Rating" value={rating} sub="Teacher average" icon="star" gradient="rose" onPress={linkTo("teacher-management", "/teachers")} hint="Opens the teacher list" />
    </TileGrid>
  );
}

/**
 * A KPI tile that may open a page. The kit's StatTile makes a bare Pressable with no role or label, so a screen
 * reader did not announce the tile as a button; a tile that opens a page is wrapped here in a Pressable that has
 * both. A labelled button is read by its label alone, so the label carries the number and its line too.
 */
function KpiTile({ onPress, hint, ...tile }: React.ComponentProps<typeof StatTile> & { hint: string }) {
  if (!onPress) return <StatTile {...tile} />;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[tile.label, String(tile.value), tile.sub].filter(Boolean).join(", ")}
      accessibilityHint={hint}
      style={({ pressed }) => (pressed ? { opacity: 0.9 } : null)}
    >
      <StatTile {...tile} />
    </Pressable>
  );
}

interface Shortcut {
  key: string;
  label: string;
  path: string;
  icon?: IconName;
  mIcon?: MIconName;
  tone: Tone;
  /** Module the role needs (the website's hasPerm); none means everyone sees it */
  permission?: string;
  /**
   * The action on that module, when more than read. The add forms save only for roles with create (the website's
   * Students and Teachers lists gate their Add buttons with it), so their shortcuts ask for it too.
   */
  action?: "create";
  /** Module the target screen's route checks, when it differs from `permission`, so nobody lands on "Access restricted" */
  screen?: string;
}

// The website's "Quick Launchpad", in its order and with its permission checks
const SHORTCUTS: Shortcut[] = [
  { key: "tasks", label: "Tasks Hub", path: "/tasks", icon: "check-square", tone: "violet" },
  { key: "student", label: "New Student", path: "/students/add", icon: "user-plus", tone: "primary", permission: "student-crm", action: "create" },
  { key: "teacher", label: "Add Teacher", path: "/teachers/add", mIcon: "school-outline", tone: "violet", permission: "teacher-management", action: "create" },
  { key: "classes", label: "Live Classes", path: "/classes", icon: "calendar", tone: "success", permission: "classrooms" },
  { key: "courses", label: "Courses", path: "/courses", icon: "book-open", tone: "info", permission: "course-management" },
  { key: "staff", label: "Staff HR", path: "/staff-management", icon: "user-check", tone: "primary", permission: "staff-management" },
  { key: "finance", label: "Finance", path: "/finance", icon: "dollar-sign", tone: "warning", permission: "finance-billing" },
  { key: "salary", label: "Salary Reports", path: "/salary-reports/monthly", icon: "file-text", tone: "success", permission: "salary-report" },
  { key: "support", label: "Support", path: "/support", icon: "message-square", tone: "danger", permission: "support-tickets" },
  { key: "notices", label: "Notices", path: "/notices", icon: "bell", tone: "warning", permission: "notice-board" },
  { key: "emails", label: "Emails", path: "/emails", icon: "mail", tone: "info", permission: "email-management" },
  // can() treats "bulk-sms" and "sms" as one module, as the website's two checks do
  { key: "sms", label: "Bulk SMS", path: "/sms", icon: "message-circle", tone: "primary", permission: "bulk-sms" },
  { key: "ceo", label: "CEO Requests", path: "/ceo-requests", mIcon: "crown", tone: "violet", permission: "ceo-requests" },
  // The website shows this one to roles with "system-logs"; the System Health page itself checks "system-health", so both are needed
  { key: "health", label: "System Health", path: "/system-health", icon: "server", tone: "neutral", permission: "system-logs", screen: "system-health" },
];

const COLUMNS = 3;

export function QuickLaunchpad() {
  const { c } = useTheme();
  const nav = useNav();
  const { can } = usePermissions();
  const shown = SHORTCUTS.filter((item) => (!item.permission || can(item.permission, item.action ?? "read")) && (!item.screen || can(item.screen)));

  const rows: Shortcut[][] = [];
  for (let i = 0; i < shown.length; i += COLUMNS) rows.push(shown.slice(i, i + COLUMNS));

  return (
    <View style={{ gap: 10 }}>
      <Row justify="space-between">
        <T variant="label" color="faint">
          Quick Launchpad
        </T>
        <T variant="caption" color="faint">
          Instant shortcuts
        </T>
      </Row>
      {/* Each column is a bare flex:1 cell with the tile inside it. A tile's own padding and border would count
          towards its share of the row, so a short last row (tiles beside empty fillers) came out wider than the rows above. */}
      {rows.map((row) => (
        <View key={row[0].key} style={{ flexDirection: "row", gap: 10 }}>
          {row.map((item) => (
            <View key={item.key} style={{ flex: 1 }}>
              <Pressable
                onPress={() => {
                  tapFeedback();
                  nav.openPath(item.path);
                }}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                android_ripple={{ color: c.border }}
                style={{ flexGrow: 1, minHeight: 84, alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 6, paddingVertical: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: "hidden" }}
              >
                <IconChip icon={item.icon} mIcon={item.mIcon} tone={item.tone} size={36} />
                <T variant="caption" weight="700" center numberOfLines={2}>
                  {item.label}
                </T>
              </Pressable>
            </View>
          ))}
          {row.length < COLUMNS ? Array.from({ length: COLUMNS - row.length }, (_, i) => <View key={`pad-${i}`} style={{ flex: 1 }} />) : null}
        </View>
      ))}
    </View>
  );
}

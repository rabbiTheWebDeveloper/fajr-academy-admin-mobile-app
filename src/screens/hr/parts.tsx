// The small pieces every HR screen shares: the website's components/hr/* (badges, stat tile, detail rows, list
// heading) and the status badges of the attendance and E-Application pages, in the app's kit.
import React from "react";
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";

import { formatClock, formatDate } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius, type GradientName } from "@/theme/palette";
import { Badge, Button, Icon, Row, StatTile, T, type IconName } from "@/ui";
import { APPLICATION_STATUS_LABELS, type ApplicationStatus } from "@/screens/hr/lib/application-config";
import { STATE_LABELS, type AttendanceSource, type AttendanceState } from "@/screens/hr/lib/attendance-config";
import { isAdminRole, roleLabel } from "@/screens/hr/lib/hr-config";

/* ───────────────────────── Dates as the website writes them ───────────────────────── */

/** "Nov 5, 2026" (the website's lead-format formatDate), in academy time */
export const mediumDate = (value: string | null | undefined) => formatDate(value, "medium");

/** "Nov 5, 2026, 2:30 PM" (the website's lead-format formatDateTime), in academy time */
export const mediumDateTime = (value: string | null | undefined) => (value ? `${formatDate(value, "medium")}, ${formatClock(value)}` : "—");

/** The website's formatRelativeTime: "Never", "Just now", "5m ago", "3h ago", "4d ago", then "Nov 5" after a month */
export function relativeTime(value: string | null | undefined, now: number = Date.now()): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const diffMin = Math.floor((now - date.getTime()) / 60_000);
  const diffHour = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHour / 24);
  if (diffDays > 30) return formatDate(date, "medium").replace(/, \d{4}$/, "");
  if (diffDays > 0) return `${diffDays}d ago`;
  if (diffHour > 0) return `${diffHour}h ago`;
  if (diffMin > 0) return `${diffMin}m ago`;
  return "Just now";
}

/* ───────────────────────── Badges ───────────────────────── */

export function RoleBadge({ role }: { role: string }) {
  return <Badge label={roleLabel(role)} tone={isAdminRole(role) ? "violet" : "primary"} />;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge label={active ? "Active" : "Inactive"} tone={active ? "success" : "neutral"} icon={active ? "check-circle" : "slash"} />;
}

const STATE_TONES = { working: "primary", completed: "success", "missing-checkout": "warning" } as const;

export function StateBadge({ state }: { state: AttendanceState }) {
  return <Badge label={STATE_LABELS[state]} tone={STATE_TONES[state]} />;
}

/** What a record's source means in words: HR added the whole day, or HR corrected an employee's own record. */
export const SOURCE_LABELS: Record<Exclude<AttendanceSource, "employee">, string> = {
  "hr-added": "Added by HR",
  "hr-edited": "Edited by HR",
};

/** "HR" next to a record that HR added or corrected, so nobody takes it for the employee's own check-in. Nothing for the employee's own record. */
export function HrBadge({ source }: { source: AttendanceSource }) {
  if (source === "employee") return null;
  return (
    <View accessible accessibilityLabel={SOURCE_LABELS[source]}>
      <Badge label="HR" tone="violet" />
    </View>
  );
}

const APPLICATION_TONES = { pending: "warning", approved: "success", rejected: "danger" } as const;

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge label={APPLICATION_STATUS_LABELS[status]} tone={APPLICATION_TONES[status]} />;
}

/** A small mono pill for an employee ID */
export function IdPill({ value }: { value: string }) {
  const { c } = useTheme();
  return (
    <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: c.primarySoft }}>
      <T variant="mono" color="primary" style={{ fontSize: 10.5 }}>
        {value}
      </T>
    </View>
  );
}

/* ───────────────────────── KPI tile that filters ───────────────────────── */

interface FilterTileProps {
  label: string;
  value: string | number | undefined;
  sub?: string;
  icon: IconName;
  gradient: GradientName;
  /** Tiles that filter the list are buttons; the others only show a number */
  active?: boolean;
  onPress?: () => void;
}

/** The website's components/hr/stat-tile: a gradient number tile, with a ring while it is the filter in force */
export function FilterTile({ label, value, sub, icon, gradient, active, onPress }: FilterTileProps) {
  const { c } = useTheme();
  return (
    <View
      accessibilityState={onPress ? { selected: !!active } : undefined}
      style={{ borderRadius: radius.lg + 3, borderWidth: 2, borderColor: active ? c.text : "transparent", padding: 1 }}
    >
      <StatTile label={label} value={value ?? "—"} sub={sub} icon={icon} gradient={gradient} onPress={onPress} />
    </View>
  );
}

/* ───────────────────────── Detail rows ───────────────────────── */

/** A titled block of label/value rows inside a detail sheet (the website's DetailSection) */
export function DetailSection({ title, children, style }: { title: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 10 }, style]}>
      <T variant="label" color="faint" style={{ marginBottom: 2 }}>
        {title}
      </T>
      {children}
    </View>
  );
}

interface DetailRowProps {
  icon: IconName;
  label: string;
  /** Plain text, or any content */
  children: React.ReactNode;
  /** Makes the value a link (call, mail, map) */
  onPress?: () => void;
  /** A small action at the end of the row (copy, WhatsApp) */
  right?: React.ReactNode;
}

/** One label/value line with an icon (the website's DetailRow) */
export function DetailRow({ icon, label, children, onPress, right }: DetailRowProps) {
  const { c } = useTheme();
  const value =
    typeof children === "string" || typeof children === "number" ? (
      <T variant="bodyStrong" color={onPress ? "primary" : "text"} selectable={!onPress}>
        {children}
      </T>
    ) : (
      children
    );
  return (
    <Row align="flex-start" gap={12} style={{ paddingVertical: 8 }}>
      <Icon name={icon} size={16} color={c.textFaint} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="caption" color="muted">
          {label}
        </T>
        {onPress ? (
          <Pressable onPress={onPress} accessibilityRole="link" hitSlop={6} style={{ minHeight: 24, justifyContent: "center" }}>
            {value}
          </Pressable>
        ) : (
          value
        )}
      </View>
      {right}
    </Row>
  );
}

/* ───────────────────────── List heading ───────────────────────── */

interface ListHeadingProps {
  title: string;
  pagination?: { page: number; totalPages: number; total: number };
  /** The count without any filter, shown as "(3 of 19)" while filtering */
  overallTotal?: number;
  /** A new page or filter is loading while the last answer stays on screen */
  busy?: boolean;
}

/** "Employees (3 of 19) · Page 1 of 2" above a list (the website's ListPanel heading), with a spinner while the next answer loads */
export function ListHeading({ title, pagination, overallTotal, busy }: ListHeadingProps) {
  const { c } = useTheme();
  return (
    <Row justify="space-between" gap={8}>
      <Row gap={8} style={{ flexShrink: 1 }}>
        <T variant="title" style={{ flexShrink: 1 }}>
          {title}{" "}
          {pagination ? (
            <T variant="body" color="muted">
              ({pagination.total}
              {overallTotal !== undefined ? ` of ${overallTotal}` : ""})
            </T>
          ) : null}
        </T>
        {busy ? <ActivityIndicator size="small" color={c.primary} accessibilityLabel="Loading" /> : null}
      </Row>
      {pagination && pagination.totalPages > 1 ? (
        <T variant="small" color="muted">
          Page {pagination.page} of {pagination.totalPages}
        </T>
      ) : null}
    </Row>
  );
}

/**
 * The rows of a list. While the next page or filter loads, the last answer stays on screen dimmed, as the website's
 * ListPanel does, so nobody takes the old rows for the new ones.
 */
export function BusyBlock({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return <View accessibilityState={{ busy }} style={{ gap: 16, opacity: busy ? 0.6 : 1 }}>{children}</View>;
}

interface ListPagerProps {
  pagination: { page: number; totalPages: number; total: number };
  onChange: (page: number) => void;
  /** Previous and Next wait while a page is loading (the website's list-footer) */
  busy?: boolean;
}

/** The kit's Pagination, but held while the next page loads so a second tap cannot skip past it */
export function ListPager({ pagination, onChange, busy }: ListPagerProps) {
  const { page, totalPages, total } = pagination;
  if (totalPages <= 1) return null;
  return (
    <Row justify="space-between">
      <Button title="Previous" icon="chevron-left" variant="secondary" size="sm" disabled={page <= 1 || !!busy} onPress={() => onChange(page - 1)} />
      <T variant="smallStrong" color="muted">
        Page {page} of {totalPages} · {total} total
      </T>
      <Button title="Next" iconRight="chevron-right" variant="secondary" size="sm" disabled={page >= totalPages || !!busy} onPress={() => onChange(page + 1)} />
    </Row>
  );
}

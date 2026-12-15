import React from "react";
import { Pressable, View } from "react-native";

import { absoluteUrl } from "@/api/client";
import { formatNumber } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Avatar, Icon, Row, SectionHeader, T, type IconName } from "@/ui";

/** The staff fields the list routes populate onto attendance, leave, payroll, report and activity records */
export interface StaffRef {
  _id: string;
  fullName?: string;
  department?: string;
  designation?: string;
  avatar?: string;
  staffId?: string;
  basicSalary?: number;
  /** Read by the payroll exports; the payroll route does not populate it (see the report) */
  paymentInfo?: { bankName?: string; branchName?: string; accountNumber?: string; routingNumber?: string };
}

/** The paging fields every /api/staff/* list route adds to its reply */
export interface PagedReply {
  success?: boolean;
  total?: number;
  page?: number;
  totalPages?: number;
}

/** The website's `৳${(n || 0).toLocaleString()}`: grouped digits, up to three decimals */
export function taka(n: number | null | undefined): string {
  return `৳${formatNumber(n || 0, 3)}`;
}

/** "after-sales" -> "after sales" (the website shows it with CSS capitalize; pair with titleCase for that) */
export function dashToSpace(value?: string | null): string {
  return (value ?? "").replace(/-/g, " ");
}

/** "on-leave" -> "On-leave": the website's charAt(0).toUpperCase() + slice(1) */
export function capFirst(value?: string | null): string {
  if (!value) return "";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Profile pictures may be stored as site paths ("/uploads/…") or full URLs */
export function photoUrl(uri?: string | null): string | undefined {
  if (!uri) return undefined;
  return uri.startsWith("/") ? absoluteUrl(uri) : uri;
}

/** The website's client-side search on these pages: staff name or department contains the text */
export function staffMatches(staff: StaffRef | null | undefined, search: string): boolean {
  if (!search) return true;
  const q = search.toLowerCase();
  return !!(staff?.fullName?.toLowerCase().includes(q) || staff?.department?.toLowerCase().includes(q));
}

/** totalPages from the routes is Math.ceil(total / limit), which is 0 for an empty list */
export function pageCount(totalPages?: number): number {
  return Math.max(1, totalPages || 1);
}

/** A tappable summary tile that doubles as a filter (the website's coloured count buttons) */
export const CountTile = React.memo(function CountTile({ label, value, tone, icon, selected, onPress }: { label: string; value: number | string; tone: Tone; icon?: IconName; selected?: boolean; onPress?: () => void }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => ({
        minHeight: 78,
        borderRadius: radius.lg,
        paddingVertical: 10,
        paddingHorizontal: 6,
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        backgroundColor: t.bg,
        borderWidth: 2,
        borderColor: selected ? c.primary : "transparent",
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {icon ? <Icon name={icon} size={15} color={t.fg} /> : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.solid }} />}
      <T variant="h2" color={t.fg}>
        {value}
      </T>
      <T variant="caption" color="muted" numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
});

/**
 * Avatar + name + a muted second line: the start of most staff cards.
 * `meta` goes under that line, for facts that must never be cut off (a report's date) and so cannot share
 * the single truncated `sub` line with a long designation.
 */
export function StaffLine({ staff, sub, size = 40, right, meta }: { staff?: StaffRef | null; sub?: string; size?: number; right?: React.ReactNode; meta?: React.ReactNode }) {
  return (
    <Row gap={12} align="center">
      <Avatar uri={photoUrl(staff?.avatar)} name={staff?.fullName} size={size} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="bodyStrong" numberOfLines={1}>
          {staff?.fullName || "—"}
        </T>
        {sub ? (
          <T variant="small" color="muted" numberOfLines={1}>
            {sub}
          </T>
        ) : null}
        {meta}
      </View>
      {right}
    </Row>
  );
}

/** "Records — November 2026 (12)" with "Page 1 of 3" on the right */
export function ListHeading({ title, count, page, totalPages }: { title: string; count: number; page?: number; totalPages?: number }) {
  return (
    <SectionHeader
      title={`${title} (${count})`}
      action={
        page && totalPages ? (
          <T variant="caption" color="faint">
            Page {page} of {totalPages}
          </T>
        ) : undefined
      }
    />
  );
}

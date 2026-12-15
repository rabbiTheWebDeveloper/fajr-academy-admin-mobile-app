import { MONTH_NAMES, MONTH_SHORT, academyMonthKey, formatMoney, shiftMonthKey } from "@/lib/format";
import type { Tone } from "@/theme/palette";

/** A month the dashboard's filters offer */
export interface MonthOption {
  /** "2026-9": year and month number without zero-padding, the form the fee-trend API uses for its keys */
  value: string;
  month: number;
  year: number;
  /** "Sep 2026" */
  short: string;
  /** "September 2026" */
  long: string;
  isCurrent: boolean;
}

/**
 * This month and the ones before it, newest first. "This month" is the academy's month (Bangladesh time),
 * so the list is right whatever time zone the phone is set to.
 */
export function recentMonths(count = 3, now: Date = new Date()): MonthOption[] {
  const current = academyMonthKey(now);
  return Array.from({ length: count }, (_, index) => {
    const [year, month] = shiftMonthKey(current, -index).split("-").map(Number);
    return {
      value: `${year}-${month}`,
      month,
      year,
      short: `${MONTH_SHORT[month - 1]} ${year}`,
      long: `${MONTH_NAMES[month - 1]} ${year}`,
      isCurrent: index === 0,
    };
  });
}

export type Period = "weekly" | "monthly";

export const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

/** Money as the dashboard shows it: "৳12,500" */
export function money(value: number | null | undefined): string {
  return formatMoney(Number(value) || 0);
}

/** "42.5": the share of a whole as a percentage with one decimal ("0" when there is no whole) */
export function shareOf(part: number, whole: number): string {
  return whole > 0 ? ((part / whole) * 100).toFixed(1) : "0";
}

/** Mirrors calculatePercentage in the website's SalesTargetSection: achievement as a % of target, one decimal */
export function calculatePercentage(achievement: number | string, target: number | string): number {
  const achieved = typeof achievement === "string" ? parseFloat(achievement.replace(/,/g, "")) : Number(achievement);
  const goal = typeof target === "string" ? parseFloat(target.replace(/,/g, "")) : Number(target);
  if (Number.isNaN(achieved) || Number.isNaN(goal) || goal <= 0) return 0;
  return Number(((achieved / goal) * 100).toFixed(1));
}

/** The website's colour bands for progress against a target: under 30 red, under 60 amber, under 80 green, then blue */
export function targetTone(percentage: number): Tone {
  if (percentage < 30) return "danger";
  if (percentage < 60) return "warning";
  if (percentage < 80) return "success";
  return "primary";
}

/** A reply that came back 200 but says it failed carries its reason in `message` */
export function replyError(reply: { success?: boolean; message?: string } | null, fetchError: string, fallback: string): string {
  if (fetchError) return fetchError;
  if (reply && reply.success === false) return reply.message || fallback;
  return "";
}

/**
 * Slice colours of the "New Sales Report" donut, copied from CRM_PIE_COLORS in the website's
 * src/app/(dashboard)/admin/page.tsx so each CRM keeps the colour it has there. They are mid-tone,
 * so they read on both the light and the dark card.
 */
export const CRM_PIE_COLORS = ["#2563eb", "#7c3aed", "#059669", "#d97706", "#db2777", "#0891b2", "#4f46e5", "#ea580c", "#65a30d", "#9333ea", "#64748b"] as const;

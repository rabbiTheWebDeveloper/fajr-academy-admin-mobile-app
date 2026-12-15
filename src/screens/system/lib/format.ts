/**
 * Small formatters shared by the system screens. They mirror the helper functions at the top of the
 * website's settings, system-health and audit-logs pages, but read the clock in academy time (UTC+6)
 * instead of the browser's time zone.
 */
import { MONTH_SHORT, academyClock, minutesToTime12 } from "@/lib/format";

const pad2 = (n: number) => String(n).padStart(2, "0");

function toDate(value: Date | string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "05 Nov 2026, 14:30:05": the audit trail's timestamp, to the second */
export function formatStamp(value: Date | string | number | null | undefined, fallback = "—"): string {
  const date = toDate(value);
  if (!date) return fallback;
  const d = academyClock(date);
  return `${pad2(d.getUTCDate())} ${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`;
}

/** "2:30:05 PM": a clock time with seconds, for "last refreshed" lines */
export function formatClockSeconds(value: Date | string | number | null | undefined, fallback = "—"): string {
  const date = toDate(value);
  if (!date) return fallback;
  const d = academyClock(date);
  const [time, meridiem] = minutesToTime12(d.getUTCHours() * 60 + d.getUTCMinutes()).split(" ");
  return `${time}:${pad2(d.getUTCSeconds())} ${meridiem}`;
}

/** 93784 seconds -> "1d 2h 3m" (system-health page) */
export function formatUptime(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds || 0));
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

/** "just now", "5m ago", "3h ago", "2d ago" (system-health page) */
export function shortAgo(value: Date | string | number | null | undefined): string {
  const date = toDate(value);
  if (!date) return "";
  const mins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
}

/** "Just now", "5m ago", "3h ago", "2d ago", then "Nov 5, 2026" after a week (settings page) */
export function relativeTime(value: Date | string | number | null | undefined): string {
  const date = toDate(value);
  if (!date) return "N/A";
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  const d = academyClock(date);
  return `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** "super-admin" -> "Super Admin", "admin" -> "Administrator", "head-of-sales" -> "Head Of Sales" (settings page) */
export function formatRoleName(role?: string | null): string {
  if (!role) return "Administrator";
  if (role === "super-admin") return "Super Admin";
  if (role === "admin") return "Administrator";
  return role
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** A share of a total as a whole percentage (0 when there is no total) */
export function percentOf(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

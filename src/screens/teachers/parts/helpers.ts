import { absoluteUrl } from "@/api/client";
import type { SessionUser } from "@/api/session";
import { MONTH_NAMES, MONTH_SHORT, academyClock, formatNumber } from "@/lib/format";
import type { Tone } from "@/theme/palette";
import type { Option } from "@/ui";

import type { StampUser, Teacher } from "@/screens/teachers/parts/types";

/** The Teachers area and its module id in the permission list */
export const MODULE = "teacher-management";

export const STATUS_OPTIONS: Option[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "on-leave", label: "On Leave" },
  { value: "terminated", label: "Terminated" },
];

const STATUS_TONES: Record<string, Tone> = { active: "success", inactive: "neutral", "on-leave": "warning", terminated: "danger" };

/** Badge colour of a teacher (or student) status, as the website's STATUS_COLORS */
export function statusTone(status?: string): Tone {
  return STATUS_TONES[status ?? ""] ?? "neutral";
}

export function idCardTone(status?: string): Tone {
  return status === "approved" ? "success" : status === "rejected" ? "danger" : "warning";
}

export function idCardLabel(status?: string): string {
  return status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending Approval";
}

export const VERSIONS = ["Bangla", "English", "Arabic"] as const;
export const PERCENT_PRESETS = [30, 40, 50, 60, 70, 80] as const;

/** The profile's inline rate editor */
export const SALARY_MODEL_OPTIONS: Option[] = [
  { value: "per-student-percentage", label: "Per Student Percentage (%)" },
  { value: "monthly", label: "Monthly Fixed (৳)" },
  { value: "per-student-amount", label: "Per Student Fixed Amount (৳)" },
];

export const PAYMENT_METHOD_OPTIONS: Option[] = [
  { value: "Bank Transfer", label: "Bank Transfer" },
  { value: "Mobile Money", label: "Mobile Money (bKash/Nagad)" },
  { value: "Cash", label: "Cash" },
  { value: "Other", label: "Other" },
];

/** "per-student-percentage" -> "per student percentage" (the website shows the raw type with spaces) */
export function salaryTypeText(type?: string): string {
  return type ? type.replace(/-/g, " ") : "";
}

/** "50%" for a revenue share, "৳25,000" otherwise */
export function rateText(teacher: Pick<Teacher, "salary" | "salaryType">): string {
  return teacher.salaryType === "per-student-percentage" ? `${teacher.salary || 0}%` : `৳${formatNumber(teacher.salary || 0)}`;
}

export function taka(amount: number | string | null | undefined): string {
  return `৳${formatNumber(amount ?? 0)}`;
}

/** A photo address the phone can load (the API may return a site path) */
export function photoUrl(url?: string | null): string {
  return url ? absoluteUrl(url) : "";
}

export function categoryName(teacher: Pick<Teacher, "category">): string {
  const category = teacher.category;
  if (category && typeof category === "object") return category.name || "";
  return typeof category === "string" ? category : "";
}

/** Female teachers are addressed as "Ustadha …", as on the website's profile and portfolio */
export function displayName(teacher: Pick<Teacher, "fullName" | "gender">, fallback = "Faculty Member"): string {
  if (teacher.gender === "female" && teacher.fullName && !teacher.fullName.toLowerCase().includes("ustadha")) return `Ustadha ${teacher.fullName}`;
  return teacher.fullName || fallback;
}

export function capitalize(value?: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

/** "after-sales" -> "After sales" */
export function roleLabel(role?: string): string {
  if (!role) return "";
  const words = role.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** The website's "26.07.2026 :02:18PM" stamp, in academy time */
export function formatCustomDateTime(value?: string | Date | null): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  const k = academyClock(d);
  let hours = k.getUTCHours();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${pad2(k.getUTCDate())}.${pad2(k.getUTCMonth() + 1)}.${k.getUTCFullYear()} :${pad2(hours)}:${pad2(k.getUTCMinutes())}${ampm}`;
}

/** "26.07.2026" (the date part of the stamp above) */
export function formatDotDate(value?: string | Date | null): string {
  return formatCustomDateTime(value).split(" :")[0];
}

/** "2026-11" -> "November 2026" */
export function monthYear(month?: string): string {
  if (!month) return "—";
  const [y, m] = month.split("-").map(Number);
  if (!y || !m || m < 1 || m > 12) return month;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** "Nov 2026" of a date, in academy time */
export function shortMonthYear(value?: string | null): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const k = academyClock(d);
  return `${MONTH_SHORT[k.getUTCMonth()]} ${k.getUTCFullYear()}`;
}

/** The year a date falls in, in academy time */
export function yearOf(value?: string | null): number {
  const d = value ? new Date(value) : new Date();
  return academyClock(Number.isNaN(d.getTime()) ? new Date() : d).getUTCFullYear();
}

/** How long a student stayed with the teacher: "12 days", "3 mo 4d", "1 yr 2m" (the website's calcDuration) */
export function assignmentDuration(from?: string | null, to?: string | null): string {
  if (!from) return "";
  const start = new Date(from);
  const end = to ? new Date(to) : new Date();
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0 || Number.isNaN(diffMs)) return "";
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Same day";
  if (diffDays < 30) return `${diffDays} day${diffDays === 1 ? "" : "s"}`;
  const months = Math.floor(diffDays / 30);
  const remDays = diffDays % 30;
  if (months < 12) return `${months} mo${remDays > 0 ? ` ${remDays}d` : ""}`;
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  return `${years} yr${remMonths > 0 ? ` ${remMonths}m` : ""}`;
}

/** Amount in words for the salary voucher: "Twelve Thousand Five Hundred Taka Only" (the website's helper) */
export function numberToWords(num: number): string {
  if (!num || num === 0) return "Zero Taka Only";
  const a = ["", "One ", "Two ", "Three ", "Four ", "Five ", "Six ", "Seven ", "Eight ", "Nine ", "Ten ", "Eleven ", "Twelve ", "Thirteen ", "Fourteen ", "Fifteen ", "Sixteen ", "Seventeen ", "Eighteen ", "Nineteen "];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const n = `000000000${Math.abs(Math.round(num))}`.slice(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return `${num} Taka Only`;
  const part = (s: string) => a[Number(s)] || `${b[Number(s[0])]} ${a[Number(s[1])]}`;
  let str = "";
  str += Number(n[1]) !== 0 ? `${part(n[1])}Crore ` : "";
  str += Number(n[2]) !== 0 ? `${part(n[2])}Lakh ` : "";
  str += Number(n[3]) !== 0 ? `${part(n[3])}Thousand ` : "";
  str += Number(n[4]) !== 0 ? `${part(n[4])}Hundred ` : "";
  str += Number(n[5]) !== 0 ? `${str !== "" ? "and " : ""}${part(n[5])}` : "";
  return `${str.trim() || num} Taka Only`;
}

/** A Bangladeshi number for WhatsApp: "01712345678" -> "8801712345678" (numbers already international are kept) */
export function whatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") && digits.length === 11 ? `88${digits}` : digits;
}

/** A file name the way the website builds them: anything but letters, digits, _ and - becomes _ */
export function cleanName(name?: string, fallback = "Teacher"): string {
  return (name || fallback).replace(/[^a-zA-Z0-9_-]/g, "_");
}

/** When the last office edit happened: the time recorded with `lastUpdatedBy`, else the record's own updated date */
export function stampUpdatedAt(record: Pick<Teacher, "lastUpdatedBy" | "lastUpdatedAt" | "updatedAt">): string | undefined {
  return (record.lastUpdatedBy && record.lastUpdatedAt) || record.updatedAt || undefined;
}

/** True when an office user changed the record after it was created (website: record-stamp-shared.ts) */
export function wasUpdatedByOffice(record: Pick<Teacher, "lastUpdatedBy" | "lastUpdatedAt" | "updatedAt" | "createdBy" | "createdAt">): boolean {
  const editor: StampUser | null | undefined = record.lastUpdatedBy;
  if (!editor) return false;
  if (editor._id !== record.createdBy?._id) return true;
  const edited = new Date(stampUpdatedAt(record) ?? 0).getTime();
  return edited - new Date(record.createdAt ?? 0).getTime() > 60 * 1000;
}

/** Full admins see female teachers' photos and documents on the profile (the website's own check on that view) */
export function seesFemalePhotos(user: SessionUser | null): boolean {
  return !!user && (user.role === "super-admin" || !!user.permissions?.includes("*"));
}

/**
 * Who may open the ID card section: admins, HR and the Operations Lead (the website's isIdCardAuthorized, unchanged).
 */
export function isIdCardAuthorized(user: SessionUser | null): boolean {
  if (!user) return false;
  const role = String(user.role || "").toLowerCase().trim();
  const dept = String(user.department || "").toLowerCase().trim();
  const designation = String(user.designation || "").toLowerCase().trim();
  const permissions: string[] = Array.isArray(user.permissions) ? user.permissions : [];

  if (role === "super-admin" || role === "superadmin" || permissions.includes("*")) return true;
  if (role === "admin" || role.includes("admin")) return true;
  if (role === "hr" || dept === "hr" || role.includes("hr") || dept.includes("hr")) return true;

  const normalize = (str: unknown) =>
    String(str || "")
      .toLowerCase()
      .replace(/[\s\-_]+/g, "")
      .trim();
  const isOpsMatch = (val: string) => val === "operationslead" || val === "operationlead" || val.includes("operationslead") || val.includes("operationlead") || val === "operations" || val === "operation";
  if (isOpsMatch(normalize(user.role)) || isOpsMatch(normalize(user.department)) || isOpsMatch(normalize(user.designation))) return true;

  if (
    role.includes("operations lead") ||
    role.includes("operation lead") ||
    dept.includes("operations lead") ||
    dept.includes("operation lead") ||
    designation.includes("operations lead") ||
    designation.includes("operation lead")
  ) {
    return true;
  }

  return permissions.some((p) => {
    const normP = normalize(p);
    return normP === "operationslead" || normP.includes("operationslead") || normP.includes("operationlead") || normP.includes("idcard") || p === "teacher-management" || p === "teacher-management:update";
  });
}

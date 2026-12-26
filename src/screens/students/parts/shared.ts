import { useEffect, useState } from "react";

import { api } from "@/api/client";
import type { SessionUser } from "@/api/session";
import { MONTH_NAMES, academyClock, academyMonthKey, formatMonthKey, shiftMonthKey, titleCase } from "@/lib/format";
import type { Tone } from "@/theme/palette";
import type { DueFollowUpCounts, DueFollowUpSummary, FollowUpSummary } from "@/screens/students/parts/FollowUpSheets";

/**
 * Records, constants and small helpers shared by the Students screens.
 * Mirrors the helpers at the top of the website's src/app/(dashboard)/students/page.tsx and
 * src/lib/record-stamp-shared.ts.
 */

/* ───────────────────────── Records ───────────────────────── */

/** The office user behind a "created by / last updated by" stamp */
export interface StampUser {
  _id: string;
  fullName?: string;
  avatar?: string;
  role?: string;
}

/** A teacher or CRM user as the student list attaches them */
export interface PersonInfo {
  name?: string;
  avatar?: string;
}

/** The selected month's invoice, as GET /api/students attaches it */
export interface PaymentInfo {
  status?: string;
  amount?: number;
  createdAt?: string;
  paymentMethod?: string;
  mrNumber?: string;
}

export interface CourseRef {
  _id: string;
  title?: string;
}

/** One student as GET /api/students (list) and GET /api/students/[id] (detail) return it */
export interface Student {
  _id: string;
  studentId?: string;
  studentNumber?: string;
  fullName?: string;
  fatherName?: string;
  motherName?: string;
  age?: number | string | null;
  phone?: string;
  whatsappNumber?: string;
  email?: string;
  gender?: string;
  status?: string;
  avatar?: string;
  bloodGroup?: string;
  crmRefId?: string;
  admissionDate?: string | null;
  admissionFee?: number;
  /** The list populates it ({ _id, title }); the detail route leaves the bare id */
  course?: CourseRef | string | null;
  monthlyFee?: number;
  monthlyDue?: number;
  teacherId?: string | { _id: string } | null;
  classStartingDate?: string | null;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  lastUpdatedAt?: string | null;
  createdBy?: StampUser | null;
  lastUpdatedBy?: StampUser | null;
  teacherInfo?: PersonInfo | null;
  crmInfo?: PersonInfo | null;
  paymentInfo?: PaymentInfo | null;
  teacherHistory?: unknown[];
  certificateApproved?: boolean;
  certificateApprovedAt?: string | null;
  /** General CRM follow-up history in short (the list adds it) */
  followUpSummary?: FollowUpSummary | null;
  /** Fee due follow-ups in short (the list adds it) */
  dueFollowUpSummary?: DueFollowUpSummary | null;
  /** The lead this student came from, matched by phone number (the list adds it) */
  leadAttribution?: { clientNumber?: string; leadSource?: string } | null;
  /** A Purchase event was sent to Meta for this student */
  metaPurchaseTracked?: boolean;
}

export interface CountryOption {
  code: string;
  name: string;
  count: number;
}

export interface StudentsReply {
  success: boolean;
  message?: string;
  students?: Student[];
  total?: number;
  page?: number;
  totalPages?: number;
  dueFollowUpCounts?: DueFollowUpCounts;
  /** The countries existing students have, from their phone numbers */
  countryOptions?: CountryOption[];
}

export interface StudentReply {
  success: boolean;
  message?: string;
  student?: Student;
}

export interface TeacherLite {
  _id: string;
  fullName?: string;
  teacherId?: string;
  avatar?: string;
  specialization?: string;
  phone?: string;
}

export interface CourseLite {
  _id: string;
  title?: string;
}

export interface UserLite {
  _id: string;
  fullName?: string;
  role?: string;
  avatar?: string;
}

/** A save reply: every mutating student route answers { success, message } */
export interface SaveReply {
  success: boolean;
  message?: string;
}

/* ───────────────────────── Constants ───────────────────────── */

export const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "at-risk", label: "At Risk" },
  { value: "completed", label: "Completed" },
  { value: "suspended", label: "Suspended" },
  { value: "pause", label: "Pause" },
  { value: "discontinue", label: "Discontinue" },
];

export const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

/** The website's STATUS_COLORS as badge tones */
export function statusTone(status?: string): Tone {
  switch (status) {
    case "active":
      return "success";
    case "completed":
      return "primary";
    case "at-risk":
    case "discontinue":
    case "discontinued":
      return "danger";
    case "suspended":
    case "pause":
    case "paused":
      return "warning";
    default:
      return "neutral";
  }
}

/* ───────────────────────── Small helpers ───────────────────────── */

export function idOf(value: string | { _id: string } | null | undefined): string {
  if (!value) return "";
  return typeof value === "object" ? String(value._id ?? "") : String(value);
}

/** The course title: the list carries it, the detail route only carries the id (looked up in the course list) */
export function courseTitleOf(student: Pick<Student, "course">, courses: CourseLite[] = []): string {
  const course = student.course;
  if (!course) return "";
  if (typeof course === "object") return course.title || "";
  return courses.find((c) => c._id === course)?.title || course;
}

export const byName = <T extends { fullName?: string }>(a: T, b: T) => (a.fullName || "").localeCompare(b.fullName || "", undefined, { sensitivity: "base" });

/**
 * Who may delete a student. DELETE /api/students/[id] does not look at the student-crm grants: it accepts only the
 * super-admin and admin roles, or an account whose permissions hold "*", and answers 403 to everyone else. So the
 * Delete control follows that role list rather than can("student-crm", "delete").
 */
export function canDeleteStudents(user: SessionUser | null | undefined): boolean {
  if (!user) return false;
  return user.role === "super-admin" || user.role === "admin" || !!user.permissions?.includes("*");
}

/** Only the CRM and sales staff can be a student's "CRM In Charge" (website: isCrmOrSalesUser) */
export function isCrmOrSalesUser(user: UserLite | null | undefined): boolean {
  if (!user || !user.role) return false;
  const role = (user.role || "").toLowerCase().trim().replace(/[-_ ]/g, "");
  const excludedRoles = ["superadmin", "admin", "teacher", "student", "instructor", "faculty", "finance", "accountant"];
  if (excludedRoles.includes(role)) return false;
  const validRoles = ["newsales", "aftersales", "sales", "crm", "customerexecutive", "cam", "bd"];
  return validRoles.includes(role) || role.includes("sales") || role.includes("crm");
}

export function formatRoleLabel(role?: string): string {
  if (!role) return "Sales";
  const r = role.toLowerCase().trim().replace(/[-_ ]/g, "");
  if (r === "newsales") return "New Sales";
  if (r === "aftersales") return "After Sales";
  if (r === "sales") return "Sales";
  if (r === "crm") return "CRM";
  if (r === "customerexecutive") return "Customer Executive";
  if (r === "bd") return "Business Development";
  if (r === "cam") return "CAM";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/** The website's stamp role label ("after-sales" -> "After Sales") */
export const roleLabel = (role?: string) => titleCase(role);

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "26.07.2026 :02:18PM", in academy time (the website's formatCustomDateTime) */
export function formatCustomDateTime(value?: string | Date | null): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const d = academyClock(date);
  const hours = d.getUTCHours();
  const h12 = hours % 12 || 12;
  return `${pad2(d.getUTCDate())}.${pad2(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} :${pad2(h12)}:${pad2(d.getUTCMinutes())}${hours >= 12 ? "PM" : "AM"}`;
}

/** "YYYY-MM-DD" of a stored date, the way the website's forms read it (toISOString().split("T")[0]) */
export function isoDay(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().split("T")[0];
}

/** "YYYY-MM-DDTHH:MM" in academy time: what the website's datetime-local inputs hold in Bangladesh */
export function dateTimeLocal(value?: string | Date | null): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const d = academyClock(date);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** "November 2026": the label invoices carry in their `month` field */
export function monthLabel(monthKey: string): string {
  return formatMonthKey(monthKey);
}

export const currentMonthLabel = () => monthLabel(academyMonthKey());

/** The month filter's choices: six months back to seven ahead, like the website */
export function monthChoices(): string[] {
  const start = shiftMonthKey(academyMonthKey(), -6);
  return Array.from({ length: 14 }, (_, i) => monthLabel(shiftMonthKey(start, i)));
}

/** "November 2026" -> "2026-11" (or null when it is not a month label) */
export function monthKeyOfLabel(label: string): string | null {
  const [name, year] = label.trim().split(/\s+/);
  const index = MONTH_NAMES.findIndex((m) => m.toLowerCase() === (name || "").toLowerCase());
  if (index < 0 || !/^\d{4}$/.test(year || "")) return null;
  return `${year}-${pad2(index + 1)}`;
}

/* ───────────────────────── Created / updated stamps ───────────────────────── */

/** When the last office edit happened: the time recorded with `lastUpdatedBy`, else the record's own updated date */
export function stampUpdatedAt(record: Pick<Student, "lastUpdatedBy" | "lastUpdatedAt" | "updatedAt"> | null | undefined) {
  return (record?.lastUpdatedBy && record.lastUpdatedAt) || record?.updatedAt || undefined;
}

/** True when an office user changed the record after it was created (a new record carries its creator as the last editor) */
export function wasUpdatedByOffice(record: Student | null | undefined): boolean {
  if (!record?.lastUpdatedBy) return false;
  if (record.lastUpdatedBy._id !== record.createdBy?._id) return true;
  const edited = new Date(stampUpdatedAt(record) ?? 0).getTime();
  return edited - new Date(record.createdAt ?? 0).getTime() > 60 * 1000;
}

/* ───────────────────────── Pick lists ───────────────────────── */

export interface Lookups {
  users: UserLite[];
  teachers: TeacherLite[];
  courses: CourseLite[];
  loading: boolean;
}

/**
 * The staff, teacher and course lists the filters and forms choose from. Like the website, a list that fails to load
 * stays empty instead of blocking the page. The admission form asks for the full records, the list page for the light ones.
 */
export function useStudentLookups(variant: "list" | "add" = "list"): Lookups {
  const [state, setState] = useState<Lookups>({ users: [], teachers: [], courses: [], loading: true });

  useEffect(() => {
    let alive = true;
    const light = variant === "list";
    Promise.all([
      api.get<{ success?: boolean; users?: UserLite[] }>("/api/users", { limit: 100 }).catch(() => null),
      api.get<{ success?: boolean; teachers?: TeacherLite[] }>("/api/teachers", light ? { limit: 200, simple: true } : { limit: 100 }).catch(() => null),
      api.get<{ success?: boolean; courses?: CourseLite[] }>("/api/courses", light ? { limit: 200, simple: true } : { limit: 100 }).catch(() => null),
    ]).then(([users, teachers, courses]) => {
      if (!alive) return;
      setState({
        users: users?.success ? (users.users ?? []) : [],
        teachers: teachers?.success ? (teachers.teachers ?? []) : [],
        courses: courses?.success ? (courses.courses ?? []) : [],
        loading: false,
      });
    });
    return () => {
      alive = false;
    };
  }, [variant]);

  return state;
}

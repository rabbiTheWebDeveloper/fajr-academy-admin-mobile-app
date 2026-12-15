// Mirrors the website's src/lib/application-config.ts, unchanged: shared by the E-Application pages and their API,
// so the app, the website and the server judge an application the same way.
import { leadPhoneKey, MIN_PHONE_DIGITS } from "@/screens/hr/lib/lead-phone";

export const APPLICATION_STATUSES = ["pending", "approved", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const APPLICATION_STATUS_FILTERS = ["all", ...APPLICATION_STATUSES] as const;
export type ApplicationStatusFilter = (typeof APPLICATION_STATUS_FILTERS)[number];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

export const APPLICATION_LIMITS = {
  subjectMin: 3,
  subjectMax: 150,
  bodyMin: 20,
  bodyMax: 5000,
  mobileMax: 30,
  feedbackMax: 2000,
} as const;

/** The permission module that decides who manages applications from the HR page: Read sees all, Update answers. */
export const E_APPLICATION_MODULE = "e-application";

/** Applicants see a short list of their own; the people who manage applications go through everyone's. */
export const APPLICANT_PAGE_SIZE = 10;
export const REVIEWER_PAGE_SIZE = 20;
export const APPLICATION_MAX_PAGE_SIZE = 100;
export const APPLICATION_SEARCH_MAX = 80;

/** What an applicant looked like when they applied; later profile changes do not rewrite old applications. */
export interface ApplicationApplicant {
  _id: string;
  fullName: string;
  employeeId: string;
  role: string;
  designation: string;
  department: string;
}

export interface ApplicationRow {
  _id: string;
  /** e.g. "EMP-007-003": the applicant's employee ID and their running number */
  referenceNumber: string;
  /** 1 for their first application, 2 for the next, ... */
  sequence: number;
  subject: string;
  body: string;
  mobile: string;
  status: ApplicationStatus;
  feedback: string;
  reviewedByName: string;
  reviewedAt: string | null;
  createdAt: string;
  applicant: ApplicationApplicant;
}

export interface ApplicationProfile {
  fullName: string;
  employeeId: string;
  role: string;
  designation: string;
  department: string;
  phone: string;
}

/** Who is looking at their own applications: everyone applies except admins and super admins, who answer instead. */
export interface ApplicationViewer {
  canApply: boolean;
  profile: ApplicationProfile;
}

/** Who is looking at everyone's applications on the HR page. */
export interface ApplicationManager {
  /** May approve and reject (the Update right); without it the page is read-only */
  canAnswer: boolean;
  /** Their own account id: nobody answers their own application */
  userId: string;
}

/** Counts over everything the viewer may see, whatever filter is applied to the list. */
export interface ApplicationOverview {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

interface ApplicationPage {
  items: ApplicationRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  overview: ApplicationOverview;
}

/** GET /api/applications: the signed-in person's own applications */
export interface MyApplicationsData extends ApplicationPage {
  viewer: ApplicationViewer;
}

/** GET /api/hr/applications: everyone's applications */
export interface ManagedApplicationsData extends ApplicationPage {
  viewer: ApplicationManager;
}

// ── Reference numbers ────────────────────────────────────────────────────────

/** The employee ID, tidied; people without one get a code made from the end of their account id. */
export function referencePrefix(employeeId: string, userId: string): string {
  const tidy = employeeId.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return tidy || `EMP${userId.slice(-6).toUpperCase()}`;
}

export const formatReference = (prefix: string, sequence: number) => `${prefix}-${String(sequence).padStart(3, "0")}`;

// ── Checking what was typed ──────────────────────────────────────────────────

export interface ApplicationInput {
  subject: string;
  body: string;
  mobile: string;
}

export type ApplicationErrors = Partial<Record<keyof ApplicationInput, string>>;

const MOBILE_CHARACTERS = /^[+\d\s\-()]+$/;
const MAX_PHONE_DIGITS = 15;

/** Text only: an object or array sent in its place is refused rather than stored. */
const asText = (value: unknown) => (typeof value === "string" ? value : "");

export function validateApplicationInput(raw: Record<string, unknown>): { ok: true; value: ApplicationInput } | { ok: false; errors: ApplicationErrors } {
  const errors: ApplicationErrors = {};
  const { subjectMin, subjectMax, bodyMin, bodyMax, mobileMax } = APPLICATION_LIMITS;

  const subject = asText(raw.subject).replace(/\s+/g, " ").trim();
  if (subject.length < subjectMin) errors.subject = `Write a subject (at least ${subjectMin} characters).`;
  else if (subject.length > subjectMax) errors.subject = `The subject is too long (${subjectMax} characters at most).`;

  const body = asText(raw.body).replace(/\r\n?/g, "\n").trim();
  if (body.length < bodyMin) errors.body = `Describe your application (at least ${bodyMin} characters).`;
  else if (body.length > bodyMax) errors.body = `The application is too long (${bodyMax} characters at most).`;

  const mobile = asText(raw.mobile).replace(/\s+/g, " ").trim();
  const digits = leadPhoneKey(mobile).length;
  if (!mobile) errors.mobile = "Enter your mobile number.";
  else if (mobile.length > mobileMax || !MOBILE_CHARACTERS.test(mobile) || digits < MIN_PHONE_DIGITS || digits > MAX_PHONE_DIGITS) {
    errors.mobile = "Enter a valid mobile number, for example 01712345678 or +8801712345678.";
  }

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { subject, body, mobile } };
}

export interface ReviewInput {
  status: ApplicationStatus;
  feedback: string;
}

export type ReviewErrors = Partial<Record<keyof ReviewInput, string>>;

export function validateReviewInput(raw: Record<string, unknown>): { ok: true; value: ReviewInput } | { ok: false; errors: ReviewErrors } {
  const errors: ReviewErrors = {};
  const status = APPLICATION_STATUSES.find((candidate) => candidate === raw.status);
  const feedback = asText(raw.feedback).replace(/\r\n?/g, "\n").trim();

  if (!status) errors.status = "Choose approved, rejected or pending.";
  if (feedback.length > APPLICATION_LIMITS.feedbackMax) errors.feedback = `The feedback is too long (${APPLICATION_LIMITS.feedbackMax} characters at most).`;
  else if (status === "rejected" && !feedback) errors.feedback = "Tell the applicant why the application was rejected.";

  return Object.keys(errors).length || !status ? { ok: false, errors } : { ok: true, value: { status, feedback } };
}

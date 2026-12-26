// The parts of the website's src/lib/student-feedback.ts and (dashboard)/feedback/_components/feedback-filters.ts
// that the admin screen uses. Months are Bangladesh calendar months, "YYYY-MM".
import { academyMonthKey, formatMonthKey, shiftMonthKey } from "@/lib/format";
import type { Tone } from "@/theme/palette";

export type RatingKey = "teachingClarity" | "punctuality" | "subjectKnowledge" | "behaviorPatience" | "classEngagement" | "useOfClassTime" | "rating";

/** What each rating asks the student, in the order the form shows them. `rating` is the overall score. */
export const RATING_CRITERIA: { key: RatingKey; label: string; short: string }[] = [
  { key: "teachingClarity", label: "Teaching clarity", short: "Clarity" },
  { key: "punctuality", label: "Punctuality", short: "Punctuality" },
  { key: "subjectKnowledge", label: "Subject knowledge", short: "Knowledge" },
  { key: "behaviorPatience", label: "Behaviour & patience", short: "Patience" },
  { key: "classEngagement", label: "Class engagement", short: "Engagement" },
  { key: "useOfClassTime", label: "Use of class time", short: "Time use" },
  { key: "rating", label: "Overall satisfaction", short: "Overall" },
];

const SCALE_LABELS: Record<number, string> = { 1: "Poor", 2: "Fair", 3: "Good", 4: "Very good", 5: "Excellent" };

/** "Very good" for 4.2; "" without a score */
export const scoreWord = (value: number | null | undefined): string => (typeof value === "number" && value > 0 ? SCALE_LABELS[Math.min(5, Math.max(1, Math.round(value)))] : "");

/** Fewer evaluations than this are not ranked: one student's answer would decide the place */
export const MIN_REVIEWS = 3;

/** Green when good, amber when middling, red when poor */
export const scoreTone = (value: number): Tone => (value >= 4 ? "success" : value >= 3 ? "warning" : "danger");

export interface MonthRange {
  from: string | null;
  to: string | null;
}

/** "October 2026 – December 2026", or one month, or "All time" */
export function rangeLabel({ from, to }: MonthRange): string {
  if (!from && !to) return "All time";
  if (from && to) return from === to ? formatMonthKey(from) : `${formatMonthKey(from)} – ${formatMonthKey(to)}`;
  return from ? `From ${formatMonthKey(from)}` : `Until ${formatMonthKey(to as string)}`;
}

/* ───────────────────────── API shapes (GET /api/feedback) ───────────────────────── */

export interface FeedbackSummary {
  count: number;
  averages: Record<RatingKey, number | null>;
  recommendRate: number | null;
  issuesCount: number;
  students: number;
}

export interface FeedbackGroupRow {
  id: string;
  name: string;
  count: number;
  avgRating: number;
  recommendRate: number;
  issuesCount: number;
}

export interface FeedbackAnalytics {
  summary: FeedbackSummary;
  /** Evaluations with each overall score, index 0 = 1 star */
  distribution: number[];
  trend: { period: string; count: number; avgRating: number; recommendRate: number }[];
  teachers: FeedbackGroupRow[];
  courses: FeedbackGroupRow[];
}

/** One evaluation. Records from before the monthly form carry only the overall score. */
export interface FeedbackItem extends Partial<Record<RatingKey, number>> {
  _id: string;
  student?: { fullName?: string; studentId?: string } | null;
  course?: { title?: string } | null;
  teacher?: { fullName?: string } | null;
  likeMost?: string;
  couldImprove?: string;
  issuesConcerns?: string;
  recommend?: boolean;
  period?: string;
  createdAt: string;
}

export interface FeedbackOption {
  id: string;
  name: string;
}

export interface FeedbackReply {
  success: boolean;
  data: {
    items: FeedbackItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
    analytics: FeedbackAnalytics;
    options: { teachers: FeedbackOption[]; courses: FeedbackOption[] };
  };
}

export interface FeedbackComment {
  period: string;
  course: string;
  text: string;
}

/** Everything the teacher PDF prints (GET /api/feedback/teacher-summary) */
export interface TeacherFeedbackReport {
  teacher: { fullName: string; teacherId?: string; designation?: string; email?: string };
  range: MonthRange;
  analytics: FeedbackAnalytics;
  comments: { likeMost: FeedbackComment[]; couldImprove: FeedbackComment[]; issuesConcerns: FeedbackComment[] };
}

/** The month an evaluation is about */
export const monthOf = (item: FeedbackItem): string => item.period || academyMonthKey(new Date(item.createdAt));

/* ───────────────────────── Filters ───────────────────────── */

export type RangePreset = "this-month" | "3" | "6" | "12" | "all" | "custom";

export interface Filters {
  preset: RangePreset;
  /** "YYYY-MM", used when preset is "custom" */
  from: string;
  to: string;
  teacher: string;
  course: string;
  rating: string;
  recommend: "" | "yes" | "no";
  issues: boolean;
  sort: "newest" | "oldest" | "highest" | "lowest";
}

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: "this-month", label: "This month" },
  { value: "3", label: "Last 3 months" },
  { value: "6", label: "Last 6 months" },
  { value: "12", label: "Last 12 months" },
  { value: "all", label: "All time" },
  { value: "custom", label: "Custom range" },
];

export const defaultFilters = (): Filters => ({
  preset: "all",
  from: shiftMonthKey(academyMonthKey(), -2),
  to: academyMonthKey(),
  teacher: "",
  course: "",
  rating: "",
  recommend: "",
  issues: false,
  sort: "newest",
});

/** The month range a preset stands for; nulls mean "no limit" */
export function resolveRange(filters: Filters): MonthRange {
  const now = academyMonthKey();
  switch (filters.preset) {
    case "this-month":
      return { from: now, to: now };
    case "3":
    case "6":
    case "12":
      return { from: shiftMonthKey(now, -(Number(filters.preset) - 1)), to: now };
    case "custom":
      return { from: filters.from || null, to: filters.to || null };
    default:
      return { from: null, to: null };
  }
}

/** Rows with enough evaluations to trust come first, then by average and number of evaluations */
export const ranked = (rows: FeedbackGroupRow[]): FeedbackGroupRow[] =>
  [...rows].sort((a, b) => Number(b.count >= MIN_REVIEWS) - Number(a.count >= MIN_REVIEWS) || b.avgRating - a.avgRating || b.count - a.count);

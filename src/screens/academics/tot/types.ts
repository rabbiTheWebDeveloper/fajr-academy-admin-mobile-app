/**
 * Records of the website's TOT Quiz Management page (src/app/(dashboard)/tot-mangment/page.tsx) and the
 * reply of GET /api/dashboard/tot-quiz (src/app/api/dashboard/tot-quiz/route.js).
 */
import { formatClock, formatDateTime } from "@/lib/format";
import type { Tone } from "@/theme/palette";

export const TOT_PATH = "/api/dashboard/tot-quiz";

export interface AttemptItem {
  _id: string;
  name: string;
  whatsapp: string;
  whatsappRaw?: string;
  status: "in-progress" | "submitted";
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  percentage: number;
  timeTakenSec: number;
  startedAt: string;
  expiresAt: string;
  submittedAt?: string;
  submitReason?: string;
  violations?: {
    tabSwitch?: number;
    copyPaste?: number;
    screenshot?: number;
    contextMenu?: number;
    devtools?: number;
  };
  totalViolations: number;
  ip?: string;
  /** Merit position among submitted attempts; null while the quiz is in progress */
  rank: number | null;
  /** Question id -> chosen option index (0 = A) */
  answers?: Record<string, number>;
}

export interface QuestionItem {
  id: number;
  part: number;
  partTitle: string;
  q: string;
  options: string[];
  /** Index of the correct option (0 = A) */
  answer: number;
  correctText: string;
}

export interface QuizSettings {
  isResultPublished: boolean;
  publishedAt?: string;
  publishedBy?: string;
  publishNotice?: string;
}

export interface QuizStats {
  totalCandidates: number;
  submittedCount: number;
  inProgressCount: number;
  averageScore: number;
  averagePercentage: number;
  highestScore: number;
  passCount: number;
  passPercentage: number;
  totalQuestions: number;
}

export interface TotReply {
  success: boolean;
  settings: QuizSettings;
  stats: QuizStats;
  attempts: AttemptItem[];
  questions: QuestionItem[];
}

export type StatusFilter = "all" | "submitted" | "in-progress";
export type PartFilter = "all" | "1" | "2" | "3";

export const OPTION_LABELS = ["A", "B", "C", "D"];

/** The website's toBanglaDigits: 12 -> "১২" */
export function toBanglaDigits(n: number | string): string {
  const bn = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(n).replace(/\d/g, (d) => bn[Number(d)]);
}

/** The website's formatDuration: 125 -> "2 মি. 5 সে." (Latin digits, as there) */
export function formatDurationBn(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} মি. ${s} সে.`;
}

/** A clock time in Bangla digits (the website prints the browser's "bn-BD" time; the app uses academy time) */
export function bnClock(value?: string | null): string {
  return value ? toBanglaDigits(formatClock(value)) : "—";
}

/** A date and time in Bangla digits */
export function bnDateTime(value?: string | null): string {
  return value ? toBanglaDigits(formatDateTime(value)) : "N/A";
}

/** The colour of the percentage pill: 80%+ green, 50%+ blue, below that red */
export function percentTone(percentage: number): Tone {
  return percentage >= 80 ? "success" : percentage >= 50 ? "primary" : "danger";
}

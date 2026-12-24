// The class-percentage rule for teacher salary invoices: once a salary month is over, a still-pending salary whose
// class percentage (classes done ÷ classes in the month's routine, the calculator's progress) is under the threshold
// is locked for the teacher until the Teachers Development Department releases it or the salary is paid.

/** Class percentage a teacher must reach for a salary month to be disbursed without the department's say-so */
export const SALARY_LOCK_THRESHOLD = 90;

/** Shown in the header on every teacher page, and on each locked salary row */
export const SALARY_LOCK_MESSAGE =
  "স্যালারি ডিসবার্সের জন্য জরুরিভাবে টিচার্স ডেভেলপমেন্ট ডিপার্টমেন্টে যোগাযোগ করুন।";

export interface SalaryLockInfo {
  month: string;
  /** Whole percent of the month's routine classes done, null when the teacher has no routine to measure against */
  classPercentage: number | null;
  locked: boolean;
}

/** Every state a salary month can be in, as the office pages show it */
export type SalaryLockState = "locked" | "unlocked" | "released" | "paid" | "running" | "no-routine";

/** How the lock works, step by step: the tooltip on the Lock column / badge */
/** Tooltip heading */
export const SALARY_LOCK_RULES_TITLE = "স্যালারি লক যেভাবে কাজ করে";

export const SALARY_LOCK_RULES = [
  "প্রতিটা স্টুডেন্টের হিসাব শুরু হয় টিচারের কাছে অ্যাসাইন হওয়ার তারিখ (না থাকলে মাসের ১ তারিখ) থেকে, চলে মাসের শেষ দিন (বা আনঅ্যাসাইনের আগের দিন) পর্যন্ত। যেদিন স্টুডেন্ট নতুন টিচারের কাছে যায়, সেদিনের ক্লাস নতুন টিচারের।",
  "ক্লাস % = কমপ্লিট করা ক্লাস ÷ ঐ সময়ে রুটিন অনুযায়ী মোট ক্লাস — টিচারের সব স্টুডেন্ট একসাথে যোগ করে।",
  `মাস শেষ হলে: ${SALARY_LOCK_THRESHOLD}%-এর নিচে হলে স্যালারি লক, ${SALARY_LOCK_THRESHOLD}% বা তার বেশি হলে আনলক।`,
  "লক হলে টিচারের সব পেজে নোটিশ দেখায় এবং ইনভয়েস লুকানো থাকে।",
  "অফিস Release Lock চাপলে অথবা স্যালারি পেইড হলে লক খুলে যায়।",
];

/** Why one salary month is in its state, in one sentence */
export function salaryLockReason(state: SalaryLockState, classPercentage: number | null): string {
  const pct = classPercentage === null ? "" : `${classPercentage}%`;
  switch (state) {
    case "locked":
      return `ক্লাস % ${pct}, যা ${SALARY_LOCK_THRESHOLD}%-এর নিচে। অফিস রিলিজ না করা বা স্যালারি পেইড না হওয়া পর্যন্ত লক থাকবে।`;
    case "unlocked":
      return `ক্লাস % ${pct}, যা ${SALARY_LOCK_THRESHOLD}% বা তার বেশি। স্যালারি দেওয়া যাবে।`;
    case "released":
      return `ক্লাস % ${pct} ছিল ${SALARY_LOCK_THRESHOLD}%-এর নিচে, কিন্তু অফিস লক রিলিজ করেছে।`;
    case "paid":
      return "স্যালারি পেইড হয়ে গেছে, তাই লক প্রযোজ্য নয়।";
    case "running":
      return `মাস এখনো চলছে (এখন ${pct})। মাস শেষে বিচার হবে: ${SALARY_LOCK_THRESHOLD}%-এর নিচে হলে লক হবে।`;
    case "no-routine":
      return "এই টিচারের কোনো স্টুডেন্টের রুটিন সেট নেই, তাই ক্লাস % হিসাব করা যায় না এবং স্যালারি লক হয় না।";
  }
}

/**
 * Whether a salary record is locked. Only a pending, finished month under the threshold locks; the running month is
 * still being taught, a paid salary is already disbursed, and a release by the office stays released.
 */
export function isSalaryLocked(input: {
  status?: string;
  month: string;
  currentMonth: string;
  classPercentage: number | null;
  lockReleased?: boolean;
}): boolean {
  if (input.status === "paid" || input.lockReleased) return false;
  if (input.month >= input.currentMonth) return false;
  if (input.classPercentage === null) return false;
  return input.classPercentage < SALARY_LOCK_THRESHOLD;
}

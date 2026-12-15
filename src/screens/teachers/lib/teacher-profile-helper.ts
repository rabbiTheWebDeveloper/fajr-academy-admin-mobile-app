/**
 * Mirrors the website's src/lib/teacher-profile-helper.ts: the 22-point teacher profile completion score.
 * Copied unchanged in behaviour. Left out: the teacher-portal scoring (calcTeacherPortalCompletion), which the
 * Teachers page never uses, and SUGGESTED_EXPERTISE, which only the edit form uses (that form lives on the
 * TeacherAdd screen). The record is typed instead of `any`, and the status carries a tone instead of Tailwind classes.
 */

export type ProfileCategory = "personal" | "professional" | "portfolio" | "verification";

/** The teacher fields the score looks at (a list row, a full record, or the edit form's live values) */
export interface ProfileSource {
  avatar?: string | null;
  fullName?: string;
  phone?: string;
  emergencyContactNumber?: string;
  gender?: string;
  bloodGroup?: string;
  presentAddress?: string;
  permanentAddress?: string;
  bio?: string;
  category?: { _id?: string; name?: string } | string | null;
  designation?: string;
  joinDate?: string | null;
  currentService?: string;
  version?: string[];
  salary?: number | string;
  salaryType?: string;
  portfolioHeadline?: string;
  keyExpertise?: string[];
  portfolioUrl?: string;
  impact?: string;
  qualifications?: { degree?: string; institute?: string }[];
  experiences?: { institute?: string; position?: string }[];
  achievements?: { title?: string }[];
  nidOrBirthCertificatePicture?: string | null;
  paymentInfo?: { accountNumber?: string; accountName?: string } | null;
}

export interface ProfileFieldItem {
  key: keyof ProfileSource;
  label: string;
  category: ProfileCategory;
  check?: (data: ProfileSource) => boolean;
}

export const PROFILE_COMPLETION_FIELDS: ProfileFieldItem[] = [
  // 1. Personal & Contact (9 items)
  { key: "avatar", label: "Profile photo", category: "personal" },
  { key: "fullName", label: "Full name", category: "personal" },
  { key: "phone", label: "Contact number", category: "personal" },
  { key: "emergencyContactNumber", label: "Emergency contact", category: "personal" },
  { key: "gender", label: "Gender", category: "personal" },
  { key: "bloodGroup", label: "Blood group", category: "personal" },
  { key: "presentAddress", label: "Present address", category: "personal" },
  { key: "permanentAddress", label: "Permanent address", category: "personal" },
  { key: "bio", label: "Biography / Summary", category: "personal" },

  // 2. Professional & Academy (4 items)
  {
    key: "category",
    label: "Teacher category / designation",
    category: "professional",
    check: (t) => {
      if (!t) return false;
      if (typeof t.category === "object" && t.category !== null) {
        return Boolean(t.category._id || t.category.name);
      }
      return Boolean((t.category && String(t.category).trim() !== "") || (t.designation && String(t.designation).trim() !== ""));
    },
  },
  {
    key: "joinDate",
    label: "Joining date / service tenure",
    category: "professional",
    check: (t) => Boolean(t?.joinDate || (t?.currentService && String(t.currentService).trim().length > 0)),
  },
  {
    key: "version",
    label: "Medium / Versions (Bangla/English/Arabic)",
    category: "professional",
    check: (t) => Array.isArray(t?.version) && t.version.length > 0,
  },
  {
    key: "salary",
    label: "Salary / Revenue share percentage",
    category: "professional",
    check: (t) => {
      if (!t) return false;
      return Number(t.salary) > 0 || (Boolean(t.salaryType) && t.salaryType !== "monthly");
    },
  },

  // 3. Public Portfolio & Credentials (7 items)
  { key: "portfolioHeadline", label: "Portfolio headline / tagline", category: "portfolio" },
  {
    key: "keyExpertise",
    label: "Key areas of expertise",
    category: "portfolio",
    check: (t) => Array.isArray(t?.keyExpertise) && t.keyExpertise.length > 0,
  },
  { key: "portfolioUrl", label: "External portfolio / Sanad URL", category: "portfolio" },
  { key: "impact", label: "Teaching philosophy & impact", category: "portfolio" },
  {
    key: "qualifications",
    label: "Academic qualifications & Sanad",
    category: "portfolio",
    check: (t) => Array.isArray(t?.qualifications) && t.qualifications.some((q) => q && (q.degree?.trim() || q.institute?.trim())),
  },
  {
    key: "experiences",
    label: "Teaching experience",
    category: "portfolio",
    check: (t) => Array.isArray(t?.experiences) && t.experiences.some((e) => e && (e.institute?.trim() || e.position?.trim())),
  },
  {
    key: "achievements",
    label: "Achievements & honors",
    category: "portfolio",
    check: (t) => Array.isArray(t?.achievements) && t.achievements.some((a) => a && a.title?.trim()),
  },

  // 4. Verification & Accounts (2 items)
  { key: "nidOrBirthCertificatePicture", label: "NID / Birth certificate picture", category: "verification" },
  {
    key: "paymentInfo",
    label: "Payment account details",
    category: "verification",
    check: (t) => {
      if (!t) return false;
      return Boolean(t.paymentInfo?.accountNumber || t.paymentInfo?.accountName || Number(t.salary) > 0);
    },
  },
];

export interface CategoryProgress {
  label: string;
  category: ProfileCategory;
  done: number;
  total: number;
  pct: number;
}

/** The website's status colours are Tailwind classes; the app reads `tone` instead */
export type CompletionTone = "danger" | "warning" | "success";

export interface ProfileCompletionResult {
  pct: number;
  done: number;
  total: number;
  missing: string[];
  completed: string[];
  checks: { key: string; label: string; category: ProfileCategory; done: boolean }[];
  byCategory: Record<ProfileCategory, CategoryProgress>;
  status: { label: string; tone: CompletionTone };
}

const CATEGORY_LABELS: Record<ProfileCategory, string> = {
  personal: "Personal & Contact",
  professional: "Professional Details",
  portfolio: "Portfolio & Credentials",
  verification: "Verification & Accounts",
};

export function calcTeacherProfileCompletion(teacher: ProfileSource | null | undefined): ProfileCompletionResult {
  if (!teacher) {
    const checks = PROFILE_COMPLETION_FIELDS.map((f) => ({ key: f.key, label: f.label, category: f.category, done: false }));
    return {
      pct: 0,
      done: 0,
      total: PROFILE_COMPLETION_FIELDS.length,
      missing: PROFILE_COMPLETION_FIELDS.map((f) => f.label),
      completed: [],
      checks,
      byCategory: {
        personal: { label: CATEGORY_LABELS.personal, category: "personal", done: 0, total: 9, pct: 0 },
        professional: { label: CATEGORY_LABELS.professional, category: "professional", done: 0, total: 4, pct: 0 },
        portfolio: { label: CATEGORY_LABELS.portfolio, category: "portfolio", done: 0, total: 7, pct: 0 },
        verification: { label: CATEGORY_LABELS.verification, category: "verification", done: 0, total: 2, pct: 0 },
      },
      status: { label: "Empty Profile", tone: "danger" },
    };
  }

  const checks = PROFILE_COMPLETION_FIELDS.map((f) => {
    let done = false;
    if (f.check) {
      done = Boolean(f.check(teacher));
    } else {
      const val: unknown = teacher[f.key];
      if (typeof val === "string") {
        done = val.trim().length > 0;
      } else if (Array.isArray(val)) {
        done = val.length > 0;
      } else if (typeof val === "number") {
        done = !isNaN(val) && val > 0;
      } else if (val !== null && val !== undefined) {
        done = true;
      }
    }
    return { key: f.key, label: f.label, category: f.category, done };
  });

  const done = checks.filter((c) => c.done).length;
  const total = checks.length;
  const pct = Math.round((done / total) * 100);
  const missing = checks.filter((c) => !c.done).map((c) => c.label);
  const completed = checks.filter((c) => c.done).map((c) => c.label);

  const categories: ProfileCategory[] = ["personal", "professional", "portfolio", "verification"];
  const byCategory = {} as Record<ProfileCategory, CategoryProgress>;
  for (const cat of categories) {
    const catChecks = checks.filter((c) => c.category === cat);
    const catDone = catChecks.filter((c) => c.done).length;
    const catTotal = catChecks.length;
    byCategory[cat] = { label: CATEGORY_LABELS[cat], category: cat, done: catDone, total: catTotal, pct: catTotal > 0 ? Math.round((catDone / catTotal) * 100) : 100 };
  }

  let status: ProfileCompletionResult["status"] = { label: "Needs Info", tone: "danger" };
  if (pct >= 85) {
    status = { label: pct === 100 ? "100% Fully Verified" : "Nearly Complete", tone: "success" };
  } else if (pct >= 50) {
    status = { label: "Good Progress", tone: "warning" };
  }

  return { pct, done, total, missing, completed, checks, byCategory, status };
}

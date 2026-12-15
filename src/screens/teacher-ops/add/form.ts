/**
 * The add / edit teacher form: its fields, the website's validation rules and the request body.
 *
 * Adding follows src/app/(dashboard)/teachers/add/page.tsx (POST /api/teachers).
 * Editing (opened with { id }) follows the EditTeacherModal in src/app/(dashboard)/teachers/page.tsx
 * (GET + PUT /api/teachers/:id), which is where the website edits a teacher.
 */
import { academyDateKey } from "@/lib/format";
import type { Option } from "@/ui";

export interface Qualification {
  degree: string;
  institute: string;
  passingYear: string;
}

export interface Experience {
  institute: string;
  position: string;
  time: string;
  description: string;
}

export interface Achievement {
  title: string;
  year: string;
  description: string;
}

export interface TeacherForm {
  fullName: string;
  designation: string;
  category: string;
  email: string;
  phone: string;
  emergencyContactNumber: string;
  gender: string;
  password: string;
  avatar: string;
  /** Kept as typed text; sent as a number */
  salary: string;
  salaryType: string;
  joinDate: string;
  bloodGroup: string;
  presentAddress: string;
  permanentAddress: string;
  nidOrBirthCertificatePicture: string;
  status: string;
  idCardStatus: string;
  bio: string;
  version: string[];
  rating: number;
  portfolioHeadline: string;
  portfolioUrl: string;
  impact: string;
}

export type FieldKey = keyof TeacherForm;
export type FieldErrors = Partial<Record<FieldKey, string>>;

export interface TeacherCategory {
  _id: string;
  name: string;
  slug?: string;
  status?: string;
}

/** GET /api/teachers/:id → teacher (category populated, paymentInfo merged in by the server) */
export interface TeacherRecord {
  _id: string;
  fullName?: string;
  designation?: string;
  category?: { _id: string; name?: string } | string | null;
  email?: string;
  phone?: string;
  emergencyContactNumber?: string;
  gender?: string;
  avatar?: string;
  salary?: number;
  salaryType?: string;
  joinDate?: string;
  bloodGroup?: string;
  presentAddress?: string;
  permanentAddress?: string;
  nidOrBirthCertificatePicture?: string;
  status?: string;
  idCardStatus?: string;
  bio?: string;
  version?: string[];
  rating?: number;
  portfolioHeadline?: string;
  portfolioUrl?: string;
  impact?: string;
  keyExpertise?: string[];
  qualifications?: { degree?: string; institute?: string; passingYear?: number | string }[];
  experiences?: Partial<Experience>[];
  achievements?: Partial<Achievement>[];
  paymentInfo?: { accountNumber?: string; accountName?: string } | null;
  [key: string]: unknown;
}

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const VERSIONS = ["Bangla", "English", "Arabic"];
export const SALARY_PRESETS = [30, 40, 50, 60, 70, 80];

export const GENDER_OPTIONS: Option[] = [
  { value: "male", label: "Male (Ustadh)" },
  { value: "female", label: "Female (Ustadha)" },
];
export const STATUS_OPTIONS: Option[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "on-leave", label: "On Leave" },
  { value: "terminated", label: "Terminated" },
];
export const SALARY_TYPE_OPTIONS: Option[] = [
  { value: "monthly", label: "Monthly" },
  { value: "per-student-percentage", label: "Per Student Percentage" },
  { value: "per-student-amount", label: "Per Student Amount" },
];
export const ID_CARD_OPTIONS: Option[] = [
  { value: "pending", label: "⏳ Pending Approval" },
  { value: "approved", label: "✅ Approved (Unlocked)" },
  { value: "rejected", label: "❌ Rejected (Locked)" },
];

export const blankQualification = (): Qualification => ({ degree: "", institute: "", passingYear: "" });
export const blankExperience = (): Experience => ({ institute: "", position: "", time: "", description: "" });
export const blankAchievement = (): Achievement => ({ title: "", year: "", description: "" });

export function emptyForm(): TeacherForm {
  return {
    fullName: "",
    designation: "",
    category: "",
    email: "",
    phone: "",
    emergencyContactNumber: "",
    gender: "male",
    password: "",
    avatar: "",
    salary: "0",
    salaryType: "monthly",
    joinDate: academyDateKey(),
    bloodGroup: "A+",
    presentAddress: "",
    permanentAddress: "",
    nidOrBirthCertificatePicture: "",
    status: "active",
    idCardStatus: "pending",
    bio: "",
    version: [],
    rating: 0,
    portfolioHeadline: "",
    portfolioUrl: "",
    impact: "",
  };
}

export interface FormLists {
  keyExpertise: string[];
  qualifications: Qualification[];
  experiences: Experience[];
  achievements: Achievement[];
}

/** The loaded teacher as form values, the way the website's edit dialog fills itself */
export function formFromTeacher(t: TeacherRecord): { form: TeacherForm; lists: FormLists } {
  const category = t.category && typeof t.category === "object" ? t.category._id : t.category || "";
  const joinDate = t.joinDate ? academyDateKey(new Date(t.joinDate)) : "";
  return {
    form: {
      ...emptyForm(),
      fullName: t.fullName || "",
      designation: t.designation || "",
      category: category || "",
      email: t.email || "",
      phone: t.phone || "",
      emergencyContactNumber: t.emergencyContactNumber || "",
      gender: t.gender || "male",
      avatar: t.avatar || "",
      salary: String(t.salary || 0),
      salaryType: t.salaryType || "monthly",
      joinDate,
      bloodGroup: t.bloodGroup || "A+",
      presentAddress: t.presentAddress || "",
      permanentAddress: t.permanentAddress || "",
      nidOrBirthCertificatePicture: t.nidOrBirthCertificatePicture || "",
      status: t.status || "active",
      idCardStatus: t.idCardStatus || "pending",
      bio: t.bio || "",
      version: Array.isArray(t.version) ? t.version : [],
      rating: t.rating || 0,
      portfolioHeadline: t.portfolioHeadline || "",
      portfolioUrl: t.portfolioUrl || "",
      impact: t.impact || "",
    },
    lists: {
      keyExpertise: Array.isArray(t.keyExpertise) ? t.keyExpertise : [],
      qualifications:
        t.qualifications && t.qualifications.length > 0
          ? t.qualifications.map((q) => ({ degree: q.degree || "", institute: q.institute || "", passingYear: q.passingYear ? String(q.passingYear) : "" }))
          : [blankQualification()],
      experiences: Array.isArray(t.experiences) ? t.experiences.map((e) => ({ institute: e.institute || "", position: e.position || "", time: e.time || "", description: e.description || "" })) : [],
      achievements: Array.isArray(t.achievements) ? t.achievements.map((a) => ({ title: a.title || "", year: a.year || "", description: a.description || "" })) : [],
    },
  };
}

const PHONE_RE = /^[0-9+\-\s]{10,15}$/;
const EMAIL_RE = /^\S+@\S+\.\S+$/;
/** What a browser's <input type="url"> accepts: a scheme and something after it */
const URL_RE = /^[a-z][a-z0-9+.-]*:\/\/\S+$/i;

/**
 * The website's checks, in the order a person meets them: first the fields the browser itself refuses
 * (required, email / url format, min length, number range), then the page's own checks.
 * Returns the errors per field and the first message (shown at the top, like the website's red banner).
 */
export function validateTeacherForm(form: TeacherForm, isEdit: boolean): { errors: FieldErrors; message: string } {
  const errors: FieldErrors = {};
  const need = (key: FieldKey, ok: boolean, message: string) => {
    if (!ok && !errors[key]) errors[key] = message;
  };

  need("fullName", !!form.fullName.trim(), "Full name is required.");
  if (isEdit) need("email", !!form.email.trim(), "Email is required.");
  if (form.email.trim()) need("email", EMAIL_RE.test(form.email.trim()), "Enter a valid email address.");
  if (!isEdit) {
    need("password", !!form.password, "Password is required.");
    need("password", form.password.length >= 6, "Password must be at least 6 characters.");
  }
  need("emergencyContactNumber", !!form.emergencyContactNumber.trim(), "Emergency contact number is required.");
  need("presentAddress", !!form.presentAddress.trim(), "Present address is required.");
  need("permanentAddress", !!form.permanentAddress.trim(), "Permanent address is required.");
  need("category", !!form.category, "Choose the designation / teacher category.");
  if (!isEdit) need("joinDate", !!form.joinDate, "Joining date is required.");

  const salary = Number(form.salary || 0);
  need("salary", Number.isFinite(salary) && salary >= 0, "Enter an amount of 0 or more.");
  if (form.salaryType === "per-student-percentage") need("salary", salary <= 100, "The percentage share cannot be more than 100.");
  if (form.portfolioUrl.trim()) need("portfolioUrl", URL_RE.test(form.portfolioUrl.trim()), "Enter a full web address, starting with https://");

  const browserMessage = Object.values(errors)[0];
  if (browserMessage) return { errors, message: browserMessage };

  // The add page's own checks (the edit dialog has none of these)
  if (!isEdit) {
    if (form.phone && !PHONE_RE.test(form.phone)) {
      errors.phone = "Contact Number must be between 10 and 15 digits (digits, spaces, hyphens, and + allowed)";
      return { errors, message: errors.phone };
    }
    if (!PHONE_RE.test(form.emergencyContactNumber)) {
      errors.emergencyContactNumber = "Emergency Contact Number must be between 10 and 15 digits (digits, spaces, hyphens, and + allowed)";
      return { errors, message: errors.emergencyContactNumber };
    }
    if (!form.nidOrBirthCertificatePicture) {
      errors.nidOrBirthCertificatePicture = "Picture of NID/Birth Certificate is required";
      return { errors, message: errors.nidOrBirthCertificatePicture };
    }
  }
  return { errors, message: "" };
}

function cleanLists(lists: FormLists) {
  return {
    keyExpertise: lists.keyExpertise,
    qualifications: lists.qualifications
      .filter((q) => q.degree.trim() || q.institute.trim() || q.passingYear)
      .map((q) => ({ degree: q.degree.trim(), institute: q.institute.trim(), passingYear: q.passingYear ? Number(q.passingYear) : undefined })),
    experiences: lists.experiences
      .filter((e) => e.institute.trim() || e.position.trim())
      .map((e) => ({ institute: e.institute.trim(), position: e.position.trim(), time: e.time.trim(), description: e.description.trim() })),
    achievements: lists.achievements.filter((a) => a.title.trim()).map((a) => ({ title: a.title.trim(), year: a.year.trim(), description: a.description.trim() })),
  };
}

/** POST /api/teachers body: the add page sends its whole form (it has no ID card status field) */
export function addPayload(form: TeacherForm, lists: FormLists): Record<string, unknown> {
  const { idCardStatus: _unused, ...rest } = form;
  return { ...rest, salary: Number(form.salary || 0), ...cleanLists(lists) };
}

/**
 * PUT /api/teachers/:id body, as the website's edit dialog builds it: no password (the server drops it anyway),
 * the pictures only when there is one. The joining date is not on the website's edit dialog; the app sends it
 * only when it was changed, so an untouched record keeps its exact stored time.
 */
export function editPayload(form: TeacherForm, lists: FormLists, originalJoinDate: string): Record<string, unknown> {
  const { password: _password, avatar, nidOrBirthCertificatePicture, joinDate, ...rest } = form;
  const body: Record<string, unknown> = { ...rest, salary: Number(form.salary || 0), ...cleanLists(lists) };
  if (avatar) body.avatar = avatar;
  if (nidOrBirthCertificatePicture) body.nidOrBirthCertificatePicture = nidOrBirthCertificatePicture;
  if (joinDate && joinDate !== originalJoinDate) body.joinDate = joinDate;
  return body;
}

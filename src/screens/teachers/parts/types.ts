import type { TeacherFinancialSummary } from "@/screens/teachers/parts/TeacherFinancialCards";
/** Records of the Teachers area, as the website's /api/teachers routes return them */

export interface TeacherCategory {
  _id: string;
  name: string;
}

/** The office user behind a "created by / last updated by" stamp */
export interface StampUser {
  _id: string;
  fullName: string;
  avatar: string;
  role: string;
}

export interface PaymentInfo {
  method?: string;
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  routingNumber?: string;
}

export interface Qualification {
  degree?: string;
  institute?: string;
  passingYear?: number | string;
}

export interface Experience {
  institute?: string;
  position?: string;
  time?: string;
  description?: string;
}

export interface Achievement {
  title?: string;
  year?: string;
  description?: string;
}

export interface TeacherCourse {
  _id: string;
  title: string;
  status?: string;
}

export interface Teacher {
  _id: string;
  teacherId?: string;
  fullName: string;
  designation?: string;
  category?: TeacherCategory | string | null;
  version?: string[];
  email?: string;
  phone?: string;
  emergencyContactNumber?: string;
  gender?: string;
  avatar?: string;
  qualifications?: Qualification[];
  experiences?: Experience[];
  achievements?: Achievement[];
  impact?: string;
  keyExpertise?: string[];
  portfolioUrl?: string;
  portfolioHeadline?: string;
  salary?: number;
  salaryType?: string;
  joinDate?: string | null;
  currentService?: string;
  bloodGroup?: string;
  presentAddress?: string;
  permanentAddress?: string;
  nidOrBirthCertificatePicture?: string;
  status?: string;
  idCardStatus?: string;
  rating?: number;
  totalRatings?: number;
  bio?: string;
  createdBy?: StampUser | null;
  lastUpdatedBy?: StampUser | null;
  lastUpdatedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  paymentInfo?: PaymentInfo | null;
  /** Students assigned right now, and how many of them are active */
  studentCount?: number;
  activeStudentCount?: number;
  /** Students of the month picked in the summary cards (the newly assigned ones in the "assigned in" view); sent with the financial summary */
  monthStudentCount?: number;
  courses?: TeacherCourse[];
}

export interface TeachersReply {
  success: boolean;
  teachers: Teacher[];
  total: number;
  page: number;
  totalPages: number;
  /** Sent for admins when asked with financialSummary=true */
  financialSummary?: TeacherFinancialSummary | null;
}

export interface TeacherReply {
  success: boolean;
  teacher: Teacher;
}

export interface CategoriesReply {
  success: boolean;
  categories: TeacherCategory[];
}

/* ── Students of a teacher (GET /api/teachers/[id]/students) ── */

export interface StudentCourse {
  _id?: string;
  title?: string;
  courseId?: string;
}

export interface AssignedStudent {
  _id: string;
  studentId?: string;
  fullName: string;
  phone?: string;
  email?: string;
  status?: string;
  course?: StudentCourse | null;
  monthlyFee?: number;
  assignedAt?: string | null;
  /** No assignment record exists: `assignedAt` is the class start / admission date */
  estimatedAssignDate?: boolean;
  note?: string;
}

export interface HistoryEntry {
  _id: string;
  student: AssignedStudent & { isCurrentlyAssigned?: boolean };
  assignedAt?: string | null;
  estimatedAssignDate?: boolean;
  unassignedAt?: string | null;
  /** No unassign date was recorded: the day the student's next assignment began */
  inferredUnassignedAt?: string | null;
  note?: string;
  isActive: boolean;
}

export interface AvailableStudent {
  _id: string;
  fullName: string;
  studentId?: string;
  phone?: string;
  status?: string;
  course?: StudentCourse | null;
  currentTeacher?: { _id: string; fullName: string; teacherId?: string } | null;
  /** Already with this teacher: not offered for assigning again */
  isCurrentTeacherThis?: boolean;
}

export interface StudentsReply {
  success: boolean;
  assigned: AssignedStudent[];
  history: HistoryEntry[];
  available: AvailableStudent[];
}

/* ── Notes & timeline (GET /api/teachers/[id]/notes) ── */

export interface TeacherNote {
  _id?: string;
  noteCreateId?: string;
  name: string;
  createdAt: string;
  userId?: { _id?: string; fullName?: string; role?: string } | null;
}

export interface NotesReply {
  success: boolean;
  notes: TeacherNote[];
  teacher?: { _id: string; fullName: string; teacherId?: string; designation?: string; avatar?: string };
}

/* ── Salary history (GET /api/teachers/[id]/salary-history) ── */

export interface SalaryRecord {
  _id: string;
  month?: string;
  salaryType?: string;
  baseValue?: number;
  totalStudents?: number;
  totalStudentFees?: number;
  calculatedAmount?: number;
  bonus?: number;
  deduction?: number;
  status?: string;
  paidAt?: string | null;
  invoiceId?: string;
  notes?: string;
}

export interface SalarySummary {
  totalPaid: number;
  totalPending: number;
  totalBonus: number;
  totalDeduction: number;
  totalRecords: number;
  paidCount: number;
  pendingCount: number;
}

export interface SalaryHistoryReply {
  success: boolean;
  teacher?: Teacher;
  history: SalaryRecord[];
  summary: SalarySummary | null;
}

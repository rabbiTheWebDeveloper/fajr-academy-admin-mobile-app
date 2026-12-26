/**
 * Shapes of the replies the teacher-pay screens read.
 * Field names are taken from the website's route handlers:
 *   src/app/api/admin/teacher-salary/route.js (+ src/queries/admin-salary-queries.js)
 *   src/app/api/reports/teacher-salary/route.ts
 *   src/app/api/admin/teacher-payment-info/route.js
 */

/** A saved bank / mobile-wallet record (PaymentInfo collection) */
export interface PaymentInfo {
  method?: string;
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  branchName?: string;
  routingNumber?: string;
  accountType?: string;
  [key: string]: unknown;
}

/** The teacher populated into a salary record */
export interface SalaryTeacher {
  _id: string;
  fullName?: string;
  avatar?: string | null;
  email?: string;
  teacherId?: string;
  phone?: string;
  designation?: string;
  salary?: number;
  salaryType?: string;
  paymentInfo?: PaymentInfo | null;
}

/** One TeacherSalary document from GET /api/admin/teacher-salary */
export interface TeacherSalaryRecord {
  _id: string;
  teacher?: SalaryTeacher | null;
  /** "YYYY-MM" */
  month: string;
  /** "monthly" | "per-student-percentage" | "per-student-amount" */
  salaryType: string;
  baseValue?: number;
  totalStudents?: number;
  totalStudentFees?: number;
  calculatedAmount: number;
  bonus?: number;
  deduction?: number;
  /** "pending" | "paid" */
  status: string;
  paidAt?: string | null;
  invoiceId?: string | null;
  notes?: string;
  createdAt?: string;
  /** Whole percent of the month's routine classes done; null when the teacher has no routine */
  classPercentage?: number | null;
  /** A finished, pending month under the threshold */
  locked?: boolean;
  /** The Teachers Development Department released the lock */
  lockReleased?: boolean;
}

export interface TeacherSalariesReply {
  success?: boolean;
  salaries?: TeacherSalaryRecord[];
  message?: string;
}

/** A row of GET /api/admin/teacher-salary/teachers (the "Select Teacher" dropdown) */
export interface TeacherChoice {
  _id: string;
  fullName?: string;
  teacherId?: string;
  email?: string;
  phone?: string;
  /** The salary rule from the teacher's profile */
  salary?: number;
  salaryType?: string;
}

export interface TeacherChoicesReply {
  success?: boolean;
  teachers?: TeacherChoice[];
  message?: string;
}

/** The reply to a create / update / approve call on /api/admin/teacher-salary */
export interface SalaryMutationReply {
  success?: boolean;
  message?: string;
  salary?: Partial<TeacherSalaryRecord> | null;
}

/** One teacher's line in GET /api/reports/teacher-salary?month=YYYY-MM */
export interface SalaryReportRow {
  serial: number;
  teacherName: string;
  teacherId: string;
  /** The teacher document's _id (what the salary record is created against) */
  _id?: string;
  /** True when a salary record already exists for the month */
  isGenerated?: boolean;
  avatar: string;
  phoneNumber: string;
  totalClasses: number;
  totalStudents: number;
  studentPaidCount: number;
  /** Comma-separated student ids, or "—" */
  studentPaidIds: string;
  studentPaymentCompleted: number;
  studentPaymentDue: number;
  salaryType: string;
  baseSalary: number;
  calculatedTotalSalary: number;
  attendancePercentage: number;
  /** "Excellent" | "Good" | "Average" | "Poor" | "N/A" */
  overallPerformance: string;
  /** Class percentage of the month (classes done ÷ routine classes); null without a routine */
  classPercentage?: number | null;
  countedClasses?: number;
  routineClasses?: number;
  lockState?: import("@/screens/teacher-pay/lib/salary-lock").SalaryLockState;
}

export interface SalaryReportReply {
  data?: SalaryReportRow[];
}

/** One line of GET /api/admin/teacher-payment-info: the keys are the bank sheet's column titles */
export interface PaymentInfoRow {
  "SL No": string | number;
  "Bank Name": string;
  "Branch Name": string;
  "Routing Number": string;
  "Account Number": string;
  "Employee Name": string;
  "Total Gross": number;
  /** The website spells this column "Commision" */
  Commision: number;
  Advance: number;
  "Net Amount": number;
}

export interface PaymentInfoReply {
  success?: boolean;
  data?: PaymentInfoRow[];
  message?: string;
}

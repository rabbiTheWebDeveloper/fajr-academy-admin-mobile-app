/**
 * The replies of the routes the main dashboard reads. Field names follow the website's route handlers:
 * src/app/api/dashboard/**, src/app/api/admin/sales-target, src/app/api/attendance and src/app/api/tasks/stats.
 */

/* ───────────── GET /api/dashboard/stats ───────────── */

export interface DashboardKpis {
  totalStudents?: number;
  activeStudents?: number;
  totalTeachers?: number;
  activeTeachers?: number;
  /** "4.6", or "N/A" when no teacher has a rating yet */
  avgTeacherRating?: string | number;
  openTickets?: number;
  monthlyRevenue?: number;
  totalCourses?: number;
  publishedCourses?: number;
}

/** One day of completed payments ("Mon" in the weekly series, "17" in the monthly one) */
export interface RevenuePoint {
  day: string;
  students?: number;
  revenue: number;
}

/** One day of new student accounts with the fees agreed on them */
export interface StudentPoint {
  day: string;
  count: number;
  admissionFee?: number;
  monthlyFee?: number;
}

/** One day of class sessions: how many were created and how many of them were completed */
export interface ActivityPoint {
  day: string;
  completed: number;
  scheduled: number;
}

export interface DashboardChartData {
  weeklyData?: RevenuePoint[];
  monthlyDailyData?: RevenuePoint[];
  teacherActivityData?: ActivityPoint[];
  weeklyStudentData?: StudentPoint[];
  monthlyStudentData?: StudentPoint[];
  /** The month (1-12) and year the two monthly series belong to */
  month?: number;
  year?: number;
  daysInMonth?: number;
}

export interface StatsReply {
  success?: boolean;
  message?: string;
  kpis?: DashboardKpis;
  chartData?: DashboardChartData;
}

/* ───────────── GET /api/dashboard/crm-stats ───────────── */

export interface CrmItem {
  /** The CRM user's id, or "unassigned" */
  crmId: string;
  crmName: string;
  crmEmail?: string;
  crmAvatar?: string;
  crmRole?: string;
  studentCount: number;
  admissionFee: number;
  monthlyFee: number;
  monthlyDue?: number;
  totalAmount: number;
}

export interface CrmTotals {
  totalStudents: number;
  totalAdmissionFee: number;
  totalMonthlyFee: number;
  totalAmount: number;
  totalMonthlyDue?: number;
}

export interface CrmStatsReply {
  success?: boolean;
  message?: string;
  data?: { items?: CrmItem[]; totals?: CrmTotals };
}

/* ───────────── GET /api/dashboard/monthly-fee-stats ───────────── */

export interface FeeTotals {
  totalExpectedFee: number;
  totalPaidAmount: number;
  totalUnpaidAmount: number;
  totalEligibleStudents: number;
  totalCandidateStudents: number;
  paidStudentsCount: number;
  partialStudentsCount: number;
  unpaidStudentsCount: number;
  excludedNewStudentsCount: number;
  collectionRate: number;
  studentPaidRate: number;
}

export interface FeeTrendMonth {
  /** "2026-9": year and month number, not zero-padded */
  monthKey: string;
  /** "Sep 2026" */
  monthName: string;
  fullMonthName?: string;
  month: number;
  year: number;
  expected: number;
  paid: number;
  unpaid: number;
  eligibleCount?: number;
  collectionRate: number;
  isCurrent: boolean;
}

export interface FeeStatsReply {
  success?: boolean;
  message?: string;
  data?: {
    month?: number;
    year?: number;
    monthName?: string;
    formattedPeriod?: string;
    isCurrentMonth?: boolean;
    totals?: FeeTotals;
    trendMonths?: FeeTrendMonth[];
  };
}

/* ───────────── GET / POST /api/admin/sales-target ───────────── */

export interface SalesTargetAmounts {
  daily_total?: number;
  daily_admission?: number;
  daily_monthly?: number;
  custom_total?: number;
  custom_admission?: number;
  custom_monthly?: number;
  monthly_total?: number;
  monthly_admission?: number;
  monthly_monthly?: number;
}

export interface SalesTargetCounts {
  daily_sales_count?: number;
  custom_sales_count?: number;
  monthly_sales_count?: number;
}

export interface SalesTargetData {
  _id?: string | null;
  targetType?: "organization" | "user";
  /** A sales user's id, or "all" for the whole team */
  userId?: string;
  daily?: number;
  fifteenDays?: number;
  custom?: number;
  from_date?: string | null;
  to_date?: string | null;
  monthly?: number;
  month?: string;
  year?: number;
  notes?: string;
  amounts?: SalesTargetAmounts;
  counts?: SalesTargetCounts;
}

export interface SalesUser {
  _id: string;
  fullName: string;
  email?: string;
  role?: string;
  department?: string;
  designation?: string;
  avatar?: string;
}

export interface SalesUserBreakdown extends SalesUser {
  achievement: number;
  admissionFee?: number;
  monthlyFee?: number;
  studentCount?: number;
  target: number;
  percentage: number;
}

export interface SalesTargetReply {
  success?: boolean;
  message?: string;
  salesTarget?: SalesTargetData;
  salesUsers?: SalesUser[];
  userBreakdown?: SalesUserBreakdown[];
  /** Decided by the server: super admin, admin, Operations Lead, Head of Sales or Software Engineer */
  canEdit?: boolean;
}

/* ───────────── GET / POST /api/attendance ───────────── */

export interface AttendanceEvent {
  /** "09:05 AM", Bangladesh time */
  timeString?: string;
  address?: string;
  mapUrl?: string;
}

export interface AttendanceRecord {
  checkIn?: AttendanceEvent;
  checkOut?: AttendanceEvent;
  workingMinutes?: number;
}

export interface AttendanceReply {
  success?: boolean;
  message?: string;
  todayRecord?: AttendanceRecord | null;
}

/* ───────────── GET /api/tasks/stats ───────────── */

export type TaskStatus = "todo" | "in_progress" | "under_review" | "completed" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface TaskPreview {
  _id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  category?: string;
  dueDate?: string | null;
  createdAt?: string;
}

export interface UserTaskStat {
  userId: string;
  name: string;
  email: string;
  avatar?: string;
  role?: string;
  department?: string;
  total: number;
  todo: number;
  inProgress: number;
  underReview: number;
  completed: number;
  cancelled: number;
  /** To do + in progress + under review */
  pending: number;
  overdue: number;
  urgent: number;
  completionRate: number;
  tasks?: TaskPreview[];
  activeTasks?: TaskPreview[];
}

export interface TaskStats {
  total: number;
  todo: number;
  inProgress: number;
  underReview: number;
  completed: number;
  cancelled: number;
  overdue: number;
  urgent: number;
  myPending: number;
  completionRate: number;
  /** True for the roles that may see and assign everyone's tasks */
  isAssigner: boolean;
  userStats?: UserTaskStat[];
}

export interface TaskStatsReply {
  success?: boolean;
  message?: string;
  stats?: TaskStats;
}

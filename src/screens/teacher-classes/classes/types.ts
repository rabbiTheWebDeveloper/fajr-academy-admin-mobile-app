/** Shapes of GET /api/admin/teachers/classes (the website's src/app/(dashboard)/teachers/classes/_components/types.ts) */

export type ClassStatus = "scheduled" | "in-progress" | "completed" | "cancelled" | "paused";
export type ClassType = "regular" | "retake" | "makeup";
export type StudentAttendance = "present" | "absent" | "not-marked";
export type TeacherActivityFilter = "all" | "missed" | "no-class" | "on-track" | "no-routine";

export interface TeacherRef {
  _id: string;
  fullName: string;
  teacherId?: string;
  avatar?: string;
  phone?: string;
}

export interface StudentRef {
  _id: string;
  fullName: string;
  studentId?: string;
  avatar?: string;
  phone?: string;
  teacherId?: string;
  course?: string;
}

export interface CourseRef {
  _id: string;
  title: string;
}

export interface ClassRow {
  _id: string;
  classId: string;
  teacher?: TeacherRef | null;
  student?: StudentRef | null;
  course?: CourseRef | null;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  classType: ClassType;
  duration: number;
  actualDuration?: number | null;
  status: ClassStatus;
  studentAttendance: StudentAttendance;
  startedAt?: string | null;
  endedAt?: string | null;
  topic?: string;
  meetLink?: string | null;
  notes?: string;
  createdAt?: string;
}

export interface ClassSummary {
  total: number;
  scheduled: number;
  inProgress?: number;
  paused?: number;
  live: number;
  completed: number;
  cancelled: number;
  present: number;
  absent: number;
  notMarked: number;
}

export interface TeacherBreakdownRow {
  teacherId: string;
  teacherCode: string;
  fullName: string;
  avatar: string;
  phone: string;
  designation: string;
  status: string;
  assignedStudents: number;
  scheduledStudents: number;
  unscheduledStudents: number;
  monthTotalClasses: number;
  occurredClasses: number;
  doneClasses: number;
  countedDoneClasses: number;
  missedClasses: number;
  remainingClasses: number;
  scheduledSessions: number;
  liveSessions: number;
  cancelledSessions: number;
  presentCount: number;
  absentCount: number;
  completionRate: number;
  activityState: "missed" | "no-class" | "on-track" | "no-routine";
}

export interface RoutineOverview {
  month: string;
  monthTotalRoutineClasses: number;
  occurredRoutineClasses: number;
  doneClasses: number;
  countedDoneClasses: number;
  missedClasses: number;
  remainingRoutineClasses: number;
  sessionsCreatedTotal: number;
  cancelledSessions: number;
  scheduledStudentsTotal: number;
  unscheduledStudentsTotal: number;
  totalTeachers: number;
  teachersWithMissedCount: number;
  teachersWithZeroDoneCount: number;
  teachersOnTrackCount: number;
  teachersNoRoutineCount: number;
}

export interface ClassesReply {
  success: boolean;
  message?: string;
  classes: ClassRow[];
  pagination?: { page: number; limit: number; total: number; totalPages: number };
  summary?: ClassSummary;
  routineOverview?: RoutineOverview;
  teacherBreakdown?: TeacherBreakdownRow[];
  filterOptions?: { teachers: TeacherRef[]; courses: CourseRef[]; students?: StudentRef[] };
}

export const DAY_OPTIONS = [
  { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
];

export const CLASS_TYPE_LABELS: Record<ClassType, string> = { regular: "Regular Class", retake: "Retake Class", makeup: "Make-up Class" };
export const STATUS_LABELS: Record<ClassStatus, string> = { scheduled: "Scheduled", "in-progress": "Live", completed: "Completed", cancelled: "Cancelled", paused: "Paused" };
export const ATTENDANCE_LABELS: Record<StudentAttendance, string> = { present: "Present", absent: "Absent", "not-marked": "Not marked" };

export const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "info" | "neutral"> = {
  completed: "success",
  "in-progress": "info",
  scheduled: "warning",
  paused: "neutral",
  cancelled: "danger",
};

export const ACTIVITY_TABS: { key: TeacherActivityFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "missed", label: "Missed" },
  { key: "no-class", label: "No class yet" },
  { key: "on-track", label: "On track" },
  { key: "no-routine", label: "No routine" },
];

export function computeEndTime(startTime: string, durationMins: number): string {
  if (!/^\d{2}:\d{2}$/.test(startTime)) return "";
  const [h, m] = startTime.split(":").map(Number);
  const total = (((h * 60 + m + (Number(durationMins) || 45)) % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function matchesActivity(row: TeacherBreakdownRow, activity: TeacherActivityFilter): boolean {
  if (activity === "missed") return row.missedClasses > 0;
  if (activity === "no-class") return row.assignedStudents > 0 && row.doneClasses === 0;
  if (activity === "on-track") return row.activityState === "on-track";
  if (activity === "no-routine") return row.activityState === "no-routine";
  return true;
}

/** The same status the website tracker shows for a teacher */
export function trackerStatus(row: TeacherBreakdownRow): { label: string; tone: "warning" | "danger" | "neutral" | "success" } {
  if (row.assignedStudents > 0 && row.doneClasses === 0) return { label: "0 Class Taken", tone: "warning" };
  if (row.missedClasses > 0) return { label: `Missed ${row.missedClasses}`, tone: "danger" };
  if (row.monthTotalClasses === 0) return { label: "No Routine", tone: "neutral" };
  return { label: "On Track", tone: "success" };
}

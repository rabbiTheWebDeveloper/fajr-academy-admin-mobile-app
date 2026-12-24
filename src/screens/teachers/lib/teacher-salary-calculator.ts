/**
 * Mirrors the website's src/lib/teacher-salary-calculator.ts: the shapes the Salary Calculator tab receives from
 * GET /api/teachers/[id]/salary-calculator and the totals it works out for the students its search leaves.
 * The builders that turn schedules into class counts run on the server only (they need the website's slot helpers),
 * so they are left out here; `calculatorTotals` and `roundMoney` are copied unchanged.
 *
 * Salary rules (agreed with the office 2026-12-22):
 * - Per-student salary: each student brings `share × classes done ÷ the classes of the WHOLE month's routine`, never
 *   more than the days the student was with the teacher.
 * - Fixed (monthly) salary: the full salary. The class percentage does not reduce it; a finished month under the lock
 *   threshold is held (locked) until the office releases it (see teacher-pay/lib/salary-lock.ts).
 */

export type CalculatorSalaryType = "monthly" | "per-student-percentage" | "per-student-amount";

export type SlotDay = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

/** One weekly class of a student: the weekday and, when the schedule has a usable time, when it runs */
export interface WeeklyClass {
  day: SlotDay;
  startMins: number | null;
  endMins: number | null;
}

/** One stretch of the month a student was with the teacher ("2026-11-12", academy time); null = the month's own first / last day */
export interface AssignedPeriod {
  from: string | null;
  until: string | null;
}

export interface CalculatorStudent {
  _id: string;
  studentId: string;
  fullName: string;
  status: string;
  courseTitle: string;
  monthlyFee: number;
  weekly: WeeklyClass[];
  /** First and last day of the student's time with the teacher in the month; null = the month's own first / last day */
  assignedFrom: string | null;
  assignedUntil: string | null;
  /** Every stretch of the month the student was with the teacher (more than one when they left and came back) */
  periods: AssignedPeriod[];
  /** Classes the weekly schedule gives on the student's days with the teacher; null when the student has no schedule */
  totalClasses: number | null;
  /** Classes the weekly schedule gives in the whole month; null when the student has no schedule */
  monthClasses: number | null;
  /** Classes the teacher completed with the student in the month */
  doneClasses: number;
  /** Of those, the classes the student was marked absent in */
  absentClasses: number;
  /** Classes still to take this month; null when the total is unknown */
  remainingClasses: number | null;
  /** Class percentage: done ÷ the routine's classes on the student's days with the teacher, 0 to 100; null when unknown */
  progress: number | null;
  /** The student's share of the teacher's salary for a whole month; null on a fixed monthly salary */
  monthlyShare: number | null;
  /** The most the student can add to the salary this month (the full share when with the teacher all month) */
  fullSalary: number | null;
  /** What the classes done so far have earned; null when it cannot be worked out */
  earnedSalary: number | null;
}

/** The salary record already generated for the month, when there is one */
export interface GeneratedSalary {
  calculatedAmount: number;
  bonus: number;
  deduction: number;
  status: "pending" | "paid";
  paidAt: string | null;
}

export interface CalculatorTotals {
  students: number;
  monthlyFee: number;
  totalClasses: number;
  /** Every class completed in the month */
  doneClasses: number;
  /** The completed classes that count towards `totalClasses`: no more than each student's routine, scheduled students only */
  countedClasses: number;
  remainingClasses: number;
  /** Students with no schedule, left out of the class totals and of the salary */
  unscheduled: number;
  /** The monthly shares of those students: what they would add with a routine (0 on a fixed salary) */
  unscheduledShare: number;
  progress: number | null;
  fullSalary: number;
  earnedSalary: number;
}

export interface SalaryCalculatorData {
  month: string;
  currentMonth: string;
  salaryType: CalculatorSalaryType;
  /** The teacher's rate: a percentage, an amount per student, or the fixed monthly salary */
  rate: number;
  students: CalculatorStudent[];
  totals: CalculatorTotals;
  /** Classes the teacher completed in the month with students who were another teacher's then (substitute classes) */
  substituteClasses: number;
  generated: GeneratedSalary | null;
}

export const roundMoney = (amount: number) => Math.round(amount * 100) / 100;

/**
 * The totals of the students given (the tab passes the rows its search leaves). A fixed monthly salary is the salary
 * itself, whatever the classes; per student, the students' month amounts are added up (students with no routine add
 * nothing and are reported in `unscheduled` / `unscheduledShare`).
 */
export function calculatorTotals(students: CalculatorStudent[], salaryType: CalculatorSalaryType, rate: number): CalculatorTotals {
  const scheduled = students.filter((s) => s.totalClasses !== null);
  const unscheduled = students.filter((s) => s.totalClasses === null);
  const totalClasses = scheduled.reduce((sum, s) => sum + (s.totalClasses ?? 0), 0);
  const cappedDone = scheduled.reduce((sum, s) => sum + Math.min(s.doneClasses, s.totalClasses ?? 0), 0);
  const share = totalClasses > 0 ? cappedDone / totalClasses : null;
  const perStudent = salaryType !== "monthly";
  const fullSalary = perStudent ? roundMoney(students.reduce((sum, s) => sum + (s.fullSalary ?? 0), 0)) : roundMoney(rate);
  const earnedSalary = perStudent ? roundMoney(students.reduce((sum, s) => sum + (s.earnedSalary ?? 0), 0)) : roundMoney(rate);
  return {
    students: students.length,
    monthlyFee: roundMoney(students.reduce((sum, s) => sum + s.monthlyFee, 0)),
    totalClasses,
    doneClasses: students.reduce((sum, s) => sum + s.doneClasses, 0),
    countedClasses: cappedDone,
    remainingClasses: scheduled.reduce((sum, s) => sum + (s.remainingClasses ?? 0), 0),
    unscheduled: unscheduled.length,
    unscheduledShare: perStudent ? roundMoney(unscheduled.reduce((sum, s) => sum + (s.monthlyShare ?? 0), 0)) : 0,
    progress: share === null ? null : Math.round(share * 100),
    fullSalary,
    earnedSalary,
  };
}

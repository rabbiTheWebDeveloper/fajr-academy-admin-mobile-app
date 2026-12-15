/**
 * Mirrors the website's src/lib/teacher-salary-calculator.ts: the shapes the Salary Calculator tab receives from
 * GET /api/teachers/[id]/salary-calculator and the totals it works out for the students its search leaves.
 * The builders that turn schedules into class counts run on the server only (they need the website's slot helpers),
 * so they are left out here; `calculatorTotals` and `roundMoney` are copied unchanged.
 */

export type CalculatorSalaryType = "monthly" | "per-student-percentage" | "per-student-amount";

export type SlotDay = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

/** One weekly class of a student: the weekday and, when the schedule has a usable time, when it runs */
export interface WeeklyClass {
  day: SlotDay;
  startMins: number | null;
  endMins: number | null;
}

export interface CalculatorStudent {
  _id: string;
  studentId: string;
  fullName: string;
  status: string;
  courseTitle: string;
  monthlyFee: number;
  weekly: WeeklyClass[];
  /** Classes the weekly schedule gives in the month; null when the student has no schedule */
  totalClasses: number | null;
  /** Classes the teacher completed with the student in the month */
  doneClasses: number;
  /** Of those, the classes the student was marked absent in */
  absentClasses: number;
  /** Classes still to take this month; null when the total is unknown */
  remainingClasses: number | null;
  /** Share of the month's classes done, 0 to 100; null when the total is unknown */
  progress: number | null;
  /** What the student adds to the teacher's salary for the full month; null on a fixed monthly salary */
  fullSalary: number | null;
  /** The part of `fullSalary` matched by the classes done so far; null when it cannot be worked out */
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
  /** Students with no schedule, left out of the class totals */
  unscheduled: number;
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
  generated: GeneratedSalary | null;
}

export const roundMoney = (amount: number) => Math.round(amount * 100) / 100;

/**
 * The totals of the students given (the tab passes the rows its search leaves). On a fixed monthly salary the full
 * amount is the salary itself and the earned part follows the classes done across all scheduled students.
 */
export function calculatorTotals(students: CalculatorStudent[], salaryType: CalculatorSalaryType, rate: number): CalculatorTotals {
  const scheduled = students.filter((s) => s.totalClasses !== null);
  const totalClasses = scheduled.reduce((sum, s) => sum + (s.totalClasses ?? 0), 0);
  const cappedDone = scheduled.reduce((sum, s) => sum + Math.min(s.doneClasses, s.totalClasses ?? 0), 0);
  const share = totalClasses > 0 ? cappedDone / totalClasses : null;
  const perStudent = salaryType !== "monthly";
  const fullSalary = perStudent ? roundMoney(students.reduce((sum, s) => sum + (s.fullSalary ?? 0), 0)) : roundMoney(rate);
  const earnedSalary = perStudent ? roundMoney(students.reduce((sum, s) => sum + (s.earnedSalary ?? 0), 0)) : roundMoney(rate * (share ?? 0));
  return {
    students: students.length,
    monthlyFee: roundMoney(students.reduce((sum, s) => sum + s.monthlyFee, 0)),
    totalClasses,
    doneClasses: students.reduce((sum, s) => sum + s.doneClasses, 0),
    countedClasses: cappedDone,
    remainingClasses: scheduled.reduce((sum, s) => sum + (s.remainingClasses ?? 0), 0),
    unscheduled: students.length - scheduled.length,
    progress: share === null ? null : Math.round(share * 100),
    fullSalary,
    earnedSalary,
  };
}

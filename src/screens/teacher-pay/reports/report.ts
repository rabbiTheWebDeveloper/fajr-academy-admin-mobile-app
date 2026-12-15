/**
 * Sorting, totals and downloads of the monthly teacher salary report, ported from
 * src/app/(dashboard)/teachers/salary/reports/page.tsx (displayData, the *Sum totals, exportPDF, exportExcel).
 */
import { formatDate } from "@/lib/format";
import { shareCsv, sharePdfTable, shareXlsx, type Cell } from "@/lib/export";
import { formatBdt } from "@/screens/teacher-pay/lib/money";
import type { SalaryReportRow } from "@/screens/teacher-pay/lib/types";
import { salaryLockLabel } from "@/screens/teacher-pay/parts/SalaryLockBadge";

const classPercentLabel = (row: SalaryReportRow) => (row.classPercentage == null ? "—" : `${row.classPercentage}% (${row.countedClasses ?? 0}/${row.routineClasses ?? 0})`);
const lockLabel = (row: SalaryReportRow) => (row.lockState ? salaryLockLabel(row.lockState) : "");

/** The columns the website's table header lets you sort by */
export type SortField = "serial" | "teacherName" | "totalClasses" | "totalStudents" | "studentPaidCount" | "studentPaymentCompleted" | "studentPaymentDue" | "calculatedTotalSalary";
export type SortDirection = "asc" | "desc";

export const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: "totalStudents", label: "Student" },
  { value: "serial", label: "Sl" },
  { value: "teacherName", label: "Teacher" },
  { value: "totalClasses", label: "Class" },
  { value: "studentPaidCount", label: "Paid Count" },
  { value: "studentPaymentCompleted", label: "Paid Amt" },
  { value: "studentPaymentDue", label: "Due Amt" },
  { value: "calculatedTotalSalary", label: "Total Salary" },
];

/** The rows in the chosen order, numbered 1… in that order */
export function sortReport(reportData: SalaryReportRow[], sortField: SortField, sortDirection: SortDirection): SalaryReportRow[] {
  return [...reportData]
    .sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (typeof aVal === "string") {
        return sortDirection === "asc" ? aVal.localeCompare(bVal as string) : (bVal as string).localeCompare(aVal);
      }
      return sortDirection === "asc" ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    })
    .map((row, idx) => ({ ...row, serial: idx + 1 }));
}

export interface ReportTotals {
  totalClassesSum: number;
  totalStudentsSum: number;
  totalPaidCountSum: number;
  totalPaidAmtSum: number;
  totalDueAmtSum: number;
  totalBaseSalarySum: number;
  totalCalculatedSalarySum: number;
}

export function reportTotals(displayData: SalaryReportRow[]): ReportTotals {
  return {
    totalClassesSum: displayData.reduce((acc, row) => acc + row.totalClasses, 0),
    totalStudentsSum: displayData.reduce((acc, row) => acc + row.totalStudents, 0),
    totalPaidCountSum: displayData.reduce((acc, row) => acc + row.studentPaidCount, 0),
    totalPaidAmtSum: displayData.reduce((acc, row) => acc + row.studentPaymentCompleted, 0),
    totalDueAmtSum: displayData.reduce((acc, row) => acc + row.studentPaymentDue, 0),
    totalBaseSalarySum: displayData.reduce((acc, row) => acc + row.baseSalary, 0),
    totalCalculatedSalarySum: displayData.reduce((acc, row) => acc + row.calculatedTotalSalary, 0),
  };
}

/** "Teacher_Salary_Report_2026-11.pdf": landscape, 16 columns and a totals row */
export function shareReportPdf(displayData: SalaryReportRow[], totals: ReportTotals, month: string): Promise<void> {
  const center = "center" as const;
  return sharePdfTable({
    title: "TEACHER SALARY REPORT",
    subtitle: `Month: ${month}   |   Generated: ${formatDate(new Date(), "medium")}`,
    columns: [
      { header: "Sl", align: center },
      { header: "Teacher Name" },
      { header: "ID" },
      { header: "Phone" },
      { header: "Class", align: center },
      { header: "Student", align: center },
      { header: "Paid Count", align: center },
      { header: "Paid Amt", align: center },
      { header: "Due Amt", align: center },
      { header: "Salary Type", align: center },
      { header: "Base", align: center },
      { header: "Total Salary", align: center },
      { header: "Class %", align: center },
      { header: "Lock", align: center },
      { header: "Att. %", align: center },
      { header: "Performance", align: center },
    ],
    rows: displayData.map((row) => [
      row.serial,
      row.teacherName,
      row.teacherId,
      row.phoneNumber,
      row.totalClasses,
      row.totalStudents,
      row.studentPaidCount,
      formatBdt(row.studentPaymentCompleted),
      formatBdt(row.studentPaymentDue),
      row.salaryType,
      formatBdt(row.baseSalary),
      formatBdt(row.calculatedTotalSalary),
      classPercentLabel(row),
      lockLabel(row),
      `${row.attendancePercentage}%`,
      row.overallPerformance,
    ]),
    footer: [
      "Total",
      "",
      "",
      "",
      totals.totalClassesSum,
      totals.totalStudentsSum,
      totals.totalPaidCountSum,
      formatBdt(totals.totalPaidAmtSum),
      formatBdt(totals.totalDueAmtSum),
      "",
      formatBdt(totals.totalBaseSalarySum),
      formatBdt(totals.totalCalculatedSalarySum),
      "",
      "",
      "",
      "",
    ],
    fileName: `Teacher_Salary_Report_${month}.pdf`,
    landscape: true,
  });
}

const EXCEL_HEADERS = [
  "Serial",
  "Teacher Name",
  "Teacher ID",
  "Phone Number",
  "Total Class",
  "Total Student",
  "Paid Student Count",
  "Paid Student IDs",
  "Student Payment (Paid)",
  "Student Payment (Due)",
  "Salary Type",
  "Base Salary",
  "Total Salary",
  "Class %",
  "Classes Done / Routine",
  "Lock",
  "Attendance %",
  "Overall Performance",
];

function excelRows(displayData: SalaryReportRow[]): Cell[][] {
  return displayData.map((row) => [
    row.serial,
    row.teacherName,
    row.teacherId,
    row.phoneNumber,
    row.totalClasses,
    row.totalStudents,
    row.studentPaidCount,
    row.studentPaidIds,
    row.studentPaymentCompleted,
    row.studentPaymentDue,
    row.salaryType,
    row.baseSalary,
    row.calculatedTotalSalary,
    row.classPercentage ?? "",
    `${row.countedClasses ?? 0} / ${row.routineClasses ?? 0}`,
    lockLabel(row),
    row.attendancePercentage,
    row.overallPerformance,
  ]);
}

/** "Teacher_Salary_Report_2026-11.xlsx", sheet "Salary Report" */
export function shareReportExcel(displayData: SalaryReportRow[], month: string): Promise<void> {
  return shareXlsx([{ name: "Salary Report", rows: [EXCEL_HEADERS, ...excelRows(displayData)] }], `Teacher_Salary_Report_${month}.xlsx`);
}

/** "Teacher_Salary_Report_2026-11.csv" */
export function shareReportCsv(displayData: SalaryReportRow[], month: string): Promise<void> {
  return shareCsv(EXCEL_HEADERS, excelRows(displayData), `Teacher_Salary_Report_${month}.csv`);
}

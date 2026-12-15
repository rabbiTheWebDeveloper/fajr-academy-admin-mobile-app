import { shareCsv, sharePdfTable, shareTableXlsx, type Cell, type PdfColumn } from "@/lib/export";

import type { ReportRow, ReportTotals } from "@/screens/classes/reports/types";

/** The website's file name: Teacher_Activity_Report_2026-11 */
const fileName = (month: string) => `Teacher_Activity_Report_${month}`;

/* ───────────────────────── PDF (the website's jsPDF table, same columns and totals row) ───────────────────────── */

const PDF_COLUMNS: PdfColumn[] = [
  { header: "Sl", align: "center", width: "4%" },
  { header: "Teacher Name", width: "15%" },
  { header: "Teacher ID", width: "9%" },
  { header: "Phone", width: "10%" },
  { header: "Days (Act/Tot)", align: "center" },
  { header: "Total Cls", align: "center" },
  { header: "Complete", align: "center" },
  { header: "Remain", align: "center" },
  { header: "Sched", align: "center" },
  { header: "Live", align: "center" },
  { header: "Avg Cls", align: "center" },
  { header: "Comp %", align: "center" },
  { header: "Present", align: "center" },
  { header: "Absent", align: "center" },
  { header: "Att. %", align: "center" },
];

export function exportReportPdf(rows: ReportRow[], totals: ReportTotals, month: string): Promise<void> {
  const body: Cell[][] = rows.map((row) => [
    row.serial,
    row.teacherName,
    row.teacherId,
    row.phoneNumber,
    `${row.activeDays} / ${row.totalDays}`,
    row.totalClasses,
    row.completedClasses,
    row.remainingClasses,
    row.scheduledClasses,
    row.inProgressClasses,
    row.averageClass,
    `${row.classPercentage}%`,
    row.studentAttendance,
    row.studentAbsent,
    `${row.attendancePercentage}%`,
  ]);
  const footer: Cell[] = [
    "Total",
    "",
    "",
    "",
    `${totals.activeDays} active`,
    totals.totalClasses,
    totals.completed,
    totals.remaining,
    totals.scheduled,
    totals.inProgress,
    totals.totalDays > 0 ? totals.averagePerDay : "",
    `${totals.completionRate}%`,
    totals.present,
    totals.absent,
    `${totals.attendanceRate}%`,
  ];
  return sharePdfTable({
    title: "Monthly Teacher Activity Report",
    subtitle: `Month: ${month}`,
    columns: PDF_COLUMNS,
    rows: body,
    footer: rows.length ? footer : undefined,
    fileName: fileName(month),
    landscape: true,
  });
}

/* ───────────────────────── Excel / CSV (the website's json_to_sheet columns) ───────────────────────── */

const SHEET_HEADERS = [
  "Serial",
  "Teacher Name",
  "Teacher ID",
  "Phone Number",
  "Total Days",
  "Active Days",
  "Missing Days",
  "Total Classes",
  "Completed Classes",
  "Remaining Classes",
  "Scheduled Classes",
  "In Progress Classes",
  "Average Class",
  "Completion %",
  "Student Present",
  "Student Absent",
  "Attendance %",
];

function sheetRows(rows: ReportRow[]): Cell[][] {
  return rows.map((row) => [
    row.serial,
    row.teacherName,
    row.teacherId,
    row.phoneNumber,
    row.totalDays,
    row.activeDays,
    row.missingDays,
    row.totalClasses,
    row.completedClasses,
    row.remainingClasses,
    row.scheduledClasses,
    row.inProgressClasses,
    row.averageClass,
    `${row.classPercentage}%`,
    row.studentAttendance,
    row.studentAbsent,
    `${row.attendancePercentage}%`,
  ]);
}

export function exportReportExcel(rows: ReportRow[], month: string): Promise<void> {
  return shareTableXlsx(SHEET_HEADERS, sheetRows(rows), fileName(month), "Report");
}

export function exportReportCsv(rows: ReportRow[], month: string): Promise<void> {
  return shareCsv(SHEET_HEADERS, sheetRows(rows), fileName(month));
}

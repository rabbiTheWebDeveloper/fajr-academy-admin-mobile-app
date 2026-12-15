/** The Teachers page's "Export" menu: CSV, Excel and the PDF table report, with the website's columns and file names */
import { academyDateKey } from "@/lib/format";
import { shareCsv, sharePdfTable, shareTableXlsx, type Cell } from "@/lib/export";

import { capitalize, formatCustomDateTime, formatDotDate } from "@/screens/teachers/parts/helpers";
import type { Teacher } from "@/screens/teachers/parts/types";

export type ExportFormat = "csv" | "xlsx" | "pdf";

/** The website's EXPORT_COLS, in order (the column headers are these keys) */
const EXPORT_COLS = [
  "teacherId",
  "fullName",
  "email",
  "phone",
  "designation",
  "version",
  "gender",
  "status",
  "salary",
  "salaryType",
  "bloodGroup",
  "rating",
  "presentAddress",
  "permanentAddress",
  "bio",
  "createdAt",
  "createdBy",
  "updatedAt",
  "lastUpdatedBy",
] as const;

type ExportRow = Record<(typeof EXPORT_COLS)[number] | "idCardStatus", Cell>;

function toRow(t: Teacher): ExportRow {
  return {
    teacherId: t.teacherId || "",
    fullName: t.fullName || "",
    email: t.email || "",
    phone: t.phone || "",
    designation: t.designation || "",
    version: t.version?.join(", ") || "",
    gender: t.gender || "",
    status: t.status || "",
    idCardStatus: t.idCardStatus || "pending",
    salary: t.salary ?? "",
    salaryType: t.salaryType || "",
    bloodGroup: t.bloodGroup || "",
    rating: t.rating ?? "",
    presentAddress: t.presentAddress || "",
    permanentAddress: t.permanentAddress || "",
    bio: t.bio || "",
    createdAt: formatCustomDateTime(t.createdAt),
    createdBy: t.createdBy?.fullName || "",
    updatedAt: formatCustomDateTime(t.updatedAt),
    lastUpdatedBy: t.lastUpdatedBy?.fullName || "",
  };
}

/**
 * Shares the teachers as a file. `teachers` is every teacher matching the filters (the screen fetches them all,
 * as the website does); `startDate` / `endDate` name the created-date filter in the file name and PDF.
 */
export async function exportTeachers(format: ExportFormat, teachers: Teacher[], startDate: string, endDate: string): Promise<void> {
  const rows = teachers.map(toRow);
  const dateSuffix = startDate || endDate ? `_${startDate || "start"}_to_${endDate || "today"}` : "";
  const filename = `teachers_export${dateSuffix}_${academyDateKey()}`;

  if (format === "csv") {
    await shareCsv([...EXPORT_COLS], rows.map((r) => EXPORT_COLS.map((key) => r[key])), filename);
    return;
  }
  if (format === "xlsx") {
    // The website's sheet takes EXPORT_COLS as its header and appends the one extra field of each row (idCardStatus) after them
    const headers = [...EXPORT_COLS, "idCardStatus" as const];
    await shareTableXlsx(headers, rows.map((r) => headers.map((key) => r[key])), filename, "Teachers");
    return;
  }

  const count = (status: string) => teachers.filter((t) => t.status === status).length;
  const totalSalary = teachers.reduce((sum, t) => sum + (Number(t.salary) || 0), 0);
  const range = startDate || endDate ? `Created: ${startDate ? formatDotDate(startDate) : "Beginning"} to ${endDate ? formatDotDate(endDate) : "Today"}` : "Created: All Time";
  await sharePdfTable({
    title: "Teacher Directory Report",
    subtitle: `Total: ${teachers.length} Teachers   |   ${range}   |   Generated: ${formatCustomDateTime(new Date())}`,
    summary: [
      { label: "Active", value: String(count("active")) },
      { label: "Inactive", value: String(count("inactive")) },
      { label: "On Leave", value: String(count("on-leave")) },
      { label: "Terminated", value: String(count("terminated")) },
      { label: "Total Salary", value: `Tk ${totalSalary.toLocaleString("en-US")}` },
    ],
    columns: [
      { header: "#", align: "center", width: "4%" },
      { header: "Teacher ID", width: "11%" },
      { header: "Full Name", width: "14%" },
      { header: "Email", width: "16%" },
      { header: "Phone", width: "10%" },
      { header: "Designation", width: "12%" },
      { header: "Gender", align: "center", width: "7%" },
      { header: "Salary", align: "right", width: "9%" },
      { header: "Status", align: "center", width: "8%" },
      { header: "Created Date", align: "center", width: "9%" },
    ],
    rows: teachers.map((t, i) => [
      i + 1,
      t.teacherId || "",
      t.fullName || "",
      t.email || "",
      t.phone || "—",
      t.designation || "—",
      t.gender ? capitalize(t.gender) : "—",
      (t.salary ?? 0) > 0 ? (t.salaryType === "per-student-percentage" ? `${t.salary}%` : (t.salary ?? 0).toLocaleString("en-US")) : "—",
      t.status || "",
      t.createdAt ? formatDotDate(t.createdAt) : "—",
    ]),
    footer: ["", "TOTAL", "", "", "", "", "", totalSalary.toLocaleString("en-US"), "", ""],
    fileName: filename,
    landscape: true,
  });
}

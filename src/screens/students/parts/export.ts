import { api } from "@/api/client";
import { academyDateKey, formatNumber } from "@/lib/format";
import { shareCsv, sharePdfTable, shareXlsx, type Cell } from "@/lib/export";
import { formatCustomDateTime } from "@/screens/students/parts/shared";

/**
 * The website's Export menu (CSV, Excel, PDF report). GET /api/students/export answers JSON rows for the current
 * filters (not a file), so the app builds the files itself with the same columns.
 */

export type ExportFormat = "csv" | "xlsx" | "pdf";

/** One row as GET /api/students/export returns it */
type ExportRow = Record<string, string | number | null | undefined>;

const EXPORT_COLUMNS = [
  "studentId",
  "fullName",
  "fatherName",
  "motherName",
  "age",
  "phone",
  "whatsappNumber",
  "email",
  "gender",
  "status",
  "admissionDate",
  "admissionFee",
  "course",
  "monthlyFee",
  "monthlyDue",
  "classStartingDate",
  "notes",
  "teacher",
  "crmInCharge",
  "createdAt",
  "createdBy",
  "updatedAt",
  "lastUpdatedBy",
];

/** Reports a message to show when there is nothing to export or the server refused */
export class ExportProblem extends Error {}

export async function exportStudents(format: ExportFormat, filters: Record<string, string>): Promise<void> {
  const reply = await api.get<{ success?: boolean; message?: string; students?: ExportRow[] }>("/api/students/export", filters, { timeoutMs: 90000 });
  if (!reply.success) throw new ExportProblem(`Export failed: ${reply.message || "unknown error"}`);
  const raw = reply.students ?? [];
  if (raw.length === 0) throw new ExportProblem("No students to export.");

  const fileName = `students_export_${academyDateKey()}`;
  const rows: ExportRow[] = raw.map((r) => ({ ...r, createdAt: formatCustomDateTime(r.createdAt as string), updatedAt: formatCustomDateTime(r.updatedAt as string) }));

  if (format === "csv") {
    await shareCsv(
      EXPORT_COLUMNS,
      rows.map((r) => EXPORT_COLUMNS.map((col) => (r[col] ?? "") as Cell)),
      fileName
    );
    return;
  }

  if (format === "xlsx") {
    // The website's sheet adds the row fields missing from its column list after them (paymentStatus)
    const columns = [...EXPORT_COLUMNS, "paymentStatus"];
    await shareXlsx([{ name: "Students", rows: [columns, ...rows.map((r) => columns.map((col) => (r[col] ?? "") as Cell))] }], fileName);
    return;
  }

  const lower = (r: ExportRow) => String(r.status || "").toLowerCase();
  const sum = (key: string) => raw.reduce((acc, r) => acc + (Number(r[key]) || 0), 0);
  const money = (n: number) => `Tk ${formatNumber(n)}`;
  const status = (value: unknown) => {
    const text = String(value || "");
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : "—";
  };

  await sharePdfTable({
    title: "Student Directory & Fees Report",
    subtitle: `Total: ${raw.length} Students   |   Generated: ${formatCustomDateTime(new Date())}`,
    summary: [
      { label: "Active", value: String(raw.filter((r) => lower(r) === "active").length) },
      { label: "Inactive", value: String(raw.filter((r) => lower(r) === "inactive").length) },
      { label: "Completed", value: String(raw.filter((r) => lower(r) === "completed").length) },
      { label: "Admission Sum", value: money(sum("admissionFee")) },
      { label: "Monthly Fees Sum", value: money(sum("monthlyFee")) },
      { label: "Total Due", value: money(sum("monthlyDue")) },
    ],
    columns: [
      { header: "#", align: "center", width: "4%" },
      { header: "Student ID", width: "9%" },
      { header: "Full Name", width: "13%" },
      { header: "Phone", width: "11%" },
      { header: "Course", width: "11%" },
      { header: "Teacher", width: "11%" },
      { header: "Admission Fee", align: "right", width: "9%" },
      { header: "Monthly Fee", align: "right", width: "9%" },
      { header: "Status", align: "center", width: "8%" },
      { header: "Created Date & Time", align: "center", width: "15%" },
    ],
    rows: raw.map((r, i) => [
      i + 1,
      r.studentId || "—",
      r.fullName || "—",
      r.phone || "—",
      r.course || "—",
      r.teacher || "—",
      Number(r.admissionFee || 0) > 0 ? formatNumber(Number(r.admissionFee)) : "0",
      Number(r.monthlyFee || 0) > 0 ? formatNumber(Number(r.monthlyFee)) : "0",
      status(r.status),
      formatCustomDateTime(r.createdAt as string),
    ]),
    fileName,
    landscape: true,
  });
}

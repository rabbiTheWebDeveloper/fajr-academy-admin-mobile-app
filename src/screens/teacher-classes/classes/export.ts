import { api } from "@/api/client";
import { formatDate, formatDateTime, formatMonthKey, formatTime12 } from "@/lib/format";
import { shareXlsx, sharePdfTable, type Cell } from "@/lib/export";

import { ATTENDANCE_LABELS, CLASS_TYPE_LABELS, STATUS_LABELS, trackerStatus, type ClassRow, type ClassesReply, type TeacherBreakdownRow } from "./types";

export type ExportFormat = "pdf" | "xlsx";

const stamp = () => new Date().toISOString().slice(0, 10);

/** Every class matching the current filters: pages through the list 500 at a time with lite=true, as the website export does */
export async function fetchAllClasses(params: Record<string, string>): Promise<ClassRow[]> {
  const rows: ClassRow[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const reply = await api.get<ClassesReply>("/api/admin/teachers/classes", { ...params, page: String(page), limit: "500", lite: "true" }, { timeoutMs: 120_000 });
    rows.push(...(reply.classes ?? []));
    totalPages = reply.pagination?.totalPages ?? 1;
    page += 1;
  } while (page <= totalPages && page <= 40);
  return rows;
}

const classDate = (row: ClassRow) => {
  const v = row.startedAt || row.createdAt;
  return v ? formatDate(v) : "";
};

const CLASS_HEADERS = ["#", "Date", "Day", "Class ID", "Topic", "Class Type", "Teacher", "Teacher ID", "Student", "Student ID", "Course", "Start", "End", "Duration (min)", "Actual (min)", "Status", "Attendance", "Started At", "Ended At", "Meet Link", "Notes"];

function classCells(row: ClassRow, i: number): Cell[] {
  return [
    i + 1,
    classDate(row),
    row.dayOfWeek ? row.dayOfWeek[0].toUpperCase() + row.dayOfWeek.slice(1) : "",
    row.classId,
    row.topic || "",
    CLASS_TYPE_LABELS[row.classType] ?? row.classType,
    row.teacher?.fullName || "",
    row.teacher?.teacherId || "",
    row.student?.fullName || "",
    row.student?.studentId || "",
    row.course?.title || "",
    formatTime12(row.startTime),
    formatTime12(row.endTime),
    row.duration ?? "",
    row.actualDuration ?? "",
    STATUS_LABELS[row.status] ?? row.status,
    ATTENDANCE_LABELS[row.studentAttendance] ?? row.studentAttendance,
    row.startedAt ? formatDateTime(row.startedAt) : "",
    row.endedAt ? formatDateTime(row.endedAt) : "",
    row.meetLink || "",
    row.notes || "",
  ];
}

export async function exportClasses(rows: ClassRow[], format: ExportFormat, scope: string) {
  const fileBase = `teacher-class-list-${stamp()}`;
  if (format === "xlsx") {
    await shareXlsx([{ name: "Classes", rows: [CLASS_HEADERS, ...rows.map(classCells)], widths: [5, 12, 11, 14, 22, 14, 22, 12, 22, 12, 20, 10, 10, 10, 10, 12, 12, 18, 18, 30, 30] }], `${fileBase}.xlsx`);
    return;
  }
  const completed = rows.filter((r) => r.status === "completed").length;
  await sharePdfTable({
    title: "Teacher Class List",
    subtitle: scope,
    landscape: true,
    fileName: `${fileBase}.pdf`,
    summary: [
      { label: "Classes", value: String(rows.length) },
      { label: "Completed", value: String(completed) },
      { label: "Present", value: String(rows.filter((r) => r.studentAttendance === "present").length) },
      { label: "Absent", value: String(rows.filter((r) => r.studentAttendance === "absent").length) },
    ],
    columns: [
      { header: "#", align: "right", width: "4%" },
      { header: "Date", width: "8%" },
      { header: "Day", width: "7%" },
      { header: "Class ID", width: "9%" },
      { header: "Teacher", width: "14%" },
      { header: "Student", width: "14%" },
      { header: "Course", width: "12%" },
      { header: "Time", width: "12%" },
      { header: "Type", width: "7%" },
      { header: "Status", width: "7%" },
      { header: "Attendance", width: "6%" },
    ],
    rows: rows.map((r, i) => [
      i + 1,
      classDate(r),
      r.dayOfWeek,
      r.classId,
      `${r.teacher?.fullName || ""}${r.teacher?.teacherId ? ` (${r.teacher.teacherId})` : ""}`,
      `${r.student?.fullName || ""}${r.student?.studentId ? ` (${r.student.studentId})` : ""}`,
      r.course?.title || "",
      `${formatTime12(r.startTime)} – ${formatTime12(r.endTime)}`,
      CLASS_TYPE_LABELS[r.classType] ?? r.classType,
      STATUS_LABELS[r.status] ?? r.status,
      ATTENDANCE_LABELS[r.studentAttendance] ?? r.studentAttendance,
    ]),
  });
}

const TRACKER_HEADERS = ["#", "Teacher", "Code", "Phone", "Scheduled Students", "Assigned", "Unscheduled", "Month Total", "Occurred", "Done", "Missed", "Remaining", "Live", "Scheduled Sessions", "Cancelled", "Completion %", "Status"];

function trackerCells(r: TeacherBreakdownRow, i: number): Cell[] {
  return [i + 1, r.fullName, r.teacherCode, r.phone, r.scheduledStudents, r.assignedStudents, r.unscheduledStudents, r.monthTotalClasses, r.occurredClasses, r.doneClasses, r.missedClasses, r.remainingClasses, r.liveSessions, r.scheduledSessions, r.cancelledSessions, `${Math.round(r.completionRate)}%`, trackerStatus(r).label];
}

export async function exportTracker(rows: TeacherBreakdownRow[], format: ExportFormat, month: string, scopeLabel: string) {
  const monthLabel = month ? formatMonthKey(month) : "All months";
  const fileBase = `teacher-routine-tracker-${month || "all"}-${stamp()}`;
  if (format === "xlsx") {
    await shareXlsx([{ name: "Routine Tracker", rows: [TRACKER_HEADERS, ...rows.map(trackerCells)], widths: [5, 24, 12, 16, 10, 10, 10, 10, 10, 8, 8, 10, 8, 10, 10, 10, 16] }], `${fileBase}.xlsx`);
    return;
  }
  const sum = (key: keyof TeacherBreakdownRow) => rows.reduce((t, r) => t + (Number(r[key]) || 0), 0);
  await sharePdfTable({
    title: "Teacher Routine Tracker",
    subtitle: `${monthLabel} · ${scopeLabel}`,
    landscape: true,
    fileName: `${fileBase}.pdf`,
    summary: [
      { label: "Teachers", value: String(rows.length) },
      { label: "Month total", value: String(sum("monthTotalClasses")) },
      { label: "Done", value: String(sum("doneClasses")) },
      { label: "Missed", value: String(sum("missedClasses")) },
    ],
    columns: TRACKER_HEADERS.filter((h) => h !== "Phone").map((header, i) => ({ header, align: i === 0 || i > 2 ? "right" : "left" })),
    rows: rows.map((r, i) => trackerCells(r, i).filter((_, idx) => idx !== 3)),
    footer: ["", "Total", "", sum("scheduledStudents"), sum("assignedStudents"), sum("unscheduledStudents"), sum("monthTotalClasses"), sum("occurredClasses"), sum("doneClasses"), sum("missedClasses"), sum("remainingClasses"), sum("liveSessions"), sum("scheduledSessions"), sum("cancelledSessions"), "", ""],
  });
}

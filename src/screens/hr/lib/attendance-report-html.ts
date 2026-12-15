// The monthly attendance report as a printable page: the app's version of the website's
// src/lib/attendance-report-pdf.ts. Same content in the same order (blue band, filters, summary tiles, one block per
// person or one line per person, the closing notes); the phone turns the HTML into the PDF, so there is no jsPDF here.
import { escapeHtml } from "@/lib/format";
import { describeCounting } from "@/screens/hr/lib/attendance-calendar";
import {
  STATE_LABELS,
  dayLabel,
  dhakaClock,
  dhakaDate,
  formatMinutes,
  longDay,
  monthLabel,
  type AttendanceRow,
  type AttendanceState,
  type CountingRules,
  type EmployeeAttendanceRow,
} from "@/screens/hr/lib/attendance-config";
import { roleLabel } from "@/screens/hr/lib/hr-config";
import { countText, dailyTotals, employeeTotals, groupByEmployee, personName, type EmployeeGroup, type EmployeeReportTotals, type ReportTotals } from "@/screens/hr/lib/attendance-report";

interface ReportBase {
  /** "YYYY-MM", as the server answered it */
  month: string;
  generatedAt: Date;
  /** The filters in words (see describeFilters) */
  filters: string[];
  /** How many records (or people) match, which can be more than `items` holds */
  total: number;
  truncated: boolean;
}

export type AttendancePdfInput =
  | (ReportBase & { view: "daily"; items: AttendanceRow[] })
  /** `rules` says how the days were counted; the report prints it in words so a number can be checked by hand */
  | (ReportBase & { view: "employees"; items: EmployeeAttendanceRow[]; rules: CountingRules });

// The report's own print colours (paper is always white, whatever the app's theme)
const STATE_INK: Record<AttendanceState, string> = { completed: "#047857", working: "#1d4ed8", "missing-checkout": "#b45309" };

const checkOutText = (row: AttendanceRow) => row.checkOut?.timeString ?? (row.state === "working" ? "Still working" : "Not recorded");
const hoursText = (row: AttendanceRow) => (row.state === "completed" ? formatMinutes(row.workingMinutes) : "—");
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
/** The status in words, with "HR" after it when HR added or corrected the record, so it is never taken for the employee's own check-in */
const statusText = (row: AttendanceRow) => `${STATE_LABELS[row.state]}${row.source === "employee" ? "" : " · HR"}`;
/** A total nobody has (everyone is uncounted) is a dash, never a 0 */
const figure = (value: number | null) => (value === null ? "—" : String(value));

const dailyTiles = (totals: ReportTotals): [string, string][] => [
  ["Employees", String(totals.people)],
  ["Days logged", String(totals.days)],
  ["Hours worked", formatMinutes(totals.minutes)],
  ["No check-out", String(totals.missingCheckouts)],
];

const employeeTiles = (totals: EmployeeReportTotals): [string, string][] => [
  ["Employees", String(totals.people)],
  ["Attended", figure(totals.attended)],
  ["Missed", figure(totals.missed)],
  ["Leave", figure(totals.leave)],
  ["No check-out", String(totals.missingCheckouts)],
  ["Hours worked", formatMinutes(totals.minutes)],
];

const e = escapeHtml;

function groupHeading(group: EmployeeGroup): string {
  const person = group.employee;
  if (!person) return personName(null);
  return [personName(person), roleLabel(person.role), person.employeeId && `ID ${person.employeeId}`, !person.isActive && "Inactive"].filter(Boolean).join("  ·  ");
}

function dailyBlock(group: EmployeeGroup): string {
  const summary = [plural(group.days, "day"), formatMinutes(group.minutes), group.missingCheckouts > 0 && `${group.missingCheckouts} no check-out`].filter(Boolean).join("  ·  ");
  const rows = group.records
    .map(
      (row) =>
        `<tr><td>${e(dayLabel(row.dateString))}</td><td>${e(row.checkIn?.timeString ?? "—")}</td><td>${e(checkOutText(row))}</td><td class="num">${e(hoursText(row))}</td><td class="state" style="color:${STATE_INK[row.state]}">${e(statusText(row))}</td></tr>`
    )
    .join("");
  return `<table class="block">
    <thead>
      <tr class="title"><th colspan="3">${e(groupHeading(group))}</th><th colspan="2" class="num">${e(summary)}</th></tr>
      <tr><th style="width:22%">Date</th><th style="width:20%">Check-in</th><th style="width:20%">Check-out</th><th class="num" style="width:16%">Hours</th><th>Status</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function employeeTable(items: EmployeeAttendanceRow[], totals: EmployeeReportTotals): string {
  const rows = items
    .map(
      (row, index) =>
        `<tr><td>${index + 1}</td><td>${e(personName(row.employee) + (row.employee.isActive ? "" : " (inactive)"))}</td><td>${e(row.employee.employeeId || "—")}</td><td>${e(roleLabel(row.employee.role))}</td>` +
        `<td class="num">${e(countText(row.counts, row.counts.totalDays))}</td><td class="num">${e(countText(row.counts, row.counts.attended))}</td><td class="num">${e(countText(row.counts, row.counts.missed))}</td>` +
        `<td class="num">${e(countText(row.counts, row.counts.leave))}</td><td class="num">${row.missingCheckouts}</td><td class="num">${e(row.days ? formatMinutes(row.minutes) : "—")}</td></tr>`
    )
    .join("");
  // Total days is left empty on purpose: it is the same calendar for everyone, so adding it up would mean nothing
  const foot = `<tr class="foot"><td></td><td>${e(`Total: ${plural(totals.people, "employee")}`)}</td><td></td><td></td><td></td><td class="num">${e(figure(totals.attended))}</td><td class="num">${e(figure(totals.missed))}</td><td class="num">${e(figure(totals.leave))}</td><td class="num">${totals.missingCheckouts}</td><td class="num">${e(formatMinutes(totals.minutes))}</td></tr>`;
  return `<table>
    <thead><tr><th style="width:4%">#</th><th>Employee</th><th style="width:10%">ID</th><th style="width:13%">Role</th><th class="num" style="width:9%">Total days</th><th class="num" style="width:8%">Attended</th><th class="num" style="width:7%">Missed</th><th class="num" style="width:6%">Leave</th><th class="num" style="width:10%">No check-out</th><th class="num" style="width:9%">Hours</th></tr></thead>
    <tbody>${rows}${foot}</tbody>
  </table>`;
}

/** Builds the report page. Rows come as the report endpoint answers them. */
export function buildAttendanceReportHtml(input: AttendancePdfInput): string {
  const month = monthLabel(input.month);
  const groups = input.view === "daily" ? groupByEmployee(input.items) : [];
  const employeeSums = input.view === "employees" ? employeeTotals(input.items) : null;

  // How the days were counted: the first sentence opens the report, the rest closes it
  const counting = input.view === "employees" ? describeCounting(input.rules, input.month) : [];
  const meaning =
    input.view === "daily"
      ? [
          "Only days with a record are listed.",
          "Days without a record are not counted as absent: this report does not decide who should have been at work.",
          "Hours count days with a check-out; a day without one has no hours. Times are Asia/Dhaka.",
        ]
      : [...counting.slice(1), "Hours count days with a check-out; a day without one has no hours. Times are Asia/Dhaka."];
  if (input.view === "daily" && input.items.some((row) => row.source !== "employee")) meaning.push("HR marks a day that HR added or corrected.");

  const generated = `${longDay(dhakaDate(input.generatedAt))}, ${dhakaClock(input.generatedAt)}`;
  const what = input.view === "daily" ? "records" : "employees";
  const tiles = employeeSums ? employeeTiles(employeeSums) : dailyTiles(dailyTotals(groups));

  let body: string;
  if (input.items.length === 0) body = `<p class="note">No attendance was recorded for these filters.</p>`;
  else if (input.view === "daily") body = groups.map(dailyBlock).join("");
  else body = employeeSums ? employeeTable(input.items, employeeSums) : "";

  return `<!doctype html><html><head><meta charset="utf-8"/><title>${e(`Monthly attendance report - ${month}`)}</title><style>
  @page { margin: 26px 30px; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, "Noto Sans Bengali", "Noto Naskh Arabic", Helvetica, Arial, sans-serif; color: #0f172a; font-size: 10.5px; margin: 0; }
  .band { background: #2563eb; color: #ffffff; padding: 12px 16px; border-radius: 4px; margin-bottom: 12px; }
  .band h1 { margin: 0 0 5px; font-size: 18px; }
  .band p { margin: 0; font-size: 10px; }
  .note { color: #64748b; margin: 0 0 5px; font-size: 10px; line-height: 1.45; }
  .note.partial { color: #be123c; }
  .tiles { display: flex; gap: 8px; margin: 10px 0 16px; }
  .tile { flex: 1; background: #f8fafc; border-radius: 5px; padding: 7px 9px; }
  .tile span { display: block; color: #64748b; font-size: 8.5px; }
  .tile b { display: block; font-size: 13px; margin-top: 3px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  th { background: #2563eb; color: #ffffff; text-align: left; padding: 5px 7px; font-size: 9.5px; }
  tr.title th { background: #eff6ff; color: #0f172a; font-size: 10.5px; }
  td { padding: 5px 7px; border: 0.5px solid #e2e8f0; vertical-align: top; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  tr.foot td { background: #f1f5f9; font-weight: 700; }
  .num { text-align: right; }
  .state { font-weight: 700; }
  tr { page-break-inside: avoid; }
  thead { display: table-header-group; }
  .closing { color: #64748b; font-size: 9px; line-height: 1.5; margin-top: 4px; }
  .closing p { margin: 0; }
  .footer { color: #9ca3af; font-size: 8.5px; margin-top: 14px; border-top: 0.5px solid #e2e8f0; padding-top: 6px; }
</style></head><body>
  <div class="band">
    <h1>FAJR Academy — Monthly Attendance Report</h1>
    <p>${e(`Month: ${month}   |   ${input.view === "daily" ? "Daily details by employee" : "Summary by employee"}   |   Generated: ${generated}`)}</p>
  </div>
  <p class="note">${e(`Filters: ${input.filters.join("   |   ") || "none"}`)}</p>
  ${counting.length > 0 ? `<p class="note">${e(counting[0])}</p>` : ""}
  ${input.truncated ? `<p class="note partial">${e(`Partial report: only the first ${input.items.length} of ${input.total} ${what} fit in one PDF. Narrow the filters (a role, a person or one day) to see the rest.`)}</p>` : ""}
  <div class="tiles">${tiles.map(([label, value]) => `<div class="tile"><span>${e(label)}</span><b>${e(value)}</b></div>`).join("")}</div>
  ${body}
  <div class="closing">${meaning.map((sentence) => `<p>${e(sentence)}</p>`).join("")}</div>
  <div class="footer">Fajr Academy ERP · HR Attendance</div>
</body></html>`;
}

import { absoluteUrl } from "@/api/client";
import { shareHtmlAsPdf } from "@/lib/files";
import { escapeHtml } from "@/lib/format";
import { shareXlsx, type Cell } from "@/lib/export";
import {
  RECORD_STATUS_LABELS,
  TEACHER_STATUS_LABELS,
  adjustmentText,
  breakdownText,
  dateLabel,
  formatAmount,
  monthBreakdown,
  monthLabel,
  paidShare,
  rateText,
  reportFileName,
  salaryTypeLabel,
  scopeLabel,
  shortMonthLabel,
  spansYears,
  type SalaryReportData,
  type TeacherRow,
  type TeacherStatus,
} from "@/screens/finance/lib/salary-report";
import { clock2Digit, longDayLabel } from "@/screens/finance/lib/plain-format";

/**
 * The salary report's PDF and Excel files. Mirrors the website's src/lib/salary-report-pdf.ts (jsPDF there, an HTML
 * page turned into a PDF here: the same header, summary tiles, teacher table in its three forms, closing summary,
 * notes and signing lines) and src/lib/salary-report-excel.ts (the same sheets, columns, totals and file names).
 */

export interface SalaryExportInput {
  report: SalaryReportData;
  /** The rows in the order they are on screen */
  rows: TeacherRow[];
  /** "columns" puts each month in its own column when the months fit on the page; otherwise months are listed in one cell */
  layout: "list" | "columns";
  /** The filters in words (see describeFilters) */
  filters: string[];
  generatedAt: Date;
}

const NAVY = "rgb(11,26,69)";
const GOLD = "rgb(223,183,108)";
const INK = "rgb(15,23,42)";
const MUTED = "rgb(100,116,139)";
const FAINT = "rgb(156,163,175)";
const EMERALD = "rgb(4,120,87)";
const AMBER = "rgb(180,83,9)";
const BLUE = "rgb(29,78,216)";
const ROSE = "rgb(190,18,60)";
const PANEL = "rgb(248,250,252)";
const TOTAL_FILL = "rgb(241,245,249)";
const RULE = "rgb(226,232,240)";

const STATUS_INK: Record<TeacherStatus, string> = { paid: EMERALD, partial: BLUE, pending: AMBER };

/** Month columns only when each one still has room for a six-figure amount */
const MAX_MONTH_COLUMNS = 6;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const e = escapeHtml;

/** "November 8, 2026, 11:50 AM" on the Dhaka clock */
const generatedLabel = (at: Date) => `${longDayLabel(at)}, ${clock2Digit(at)}`;

type Align = "left" | "right" | "center";

/** A line of text inside a table cell */
const line = (text: string, style: { size?: number; bold?: boolean; color?: string; gap?: number } = {}) =>
  text ? `<div style="font-size:${style.size ?? 8}pt;${style.bold ? "font-weight:bold;" : ""}color:${style.color ?? INK};${style.gap ? `margin-top:${style.gap}mm;` : ""}">${e(text)}</div>` : "";

function table(head: string[], widths: (number | null)[], align: Align[], body: string[][], foot: string[] | null): string {
  const col = widths.map((w) => `<col${w ? ` style="width:${w}mm"` : ""}/>`).join("");
  const th = head.map((h, i) => `<th style="text-align:${align[i] ?? "left"}">${e(h)}</th>`).join("");
  const rows = body.map((cells) => `<tr>${cells.map((cell, i) => `<td style="text-align:${align[i] ?? "left"}">${cell}</td>`).join("")}</tr>`).join("");
  const tf = foot ? `<tfoot><tr>${foot.map((cell, i) => `<td style="text-align:${align[i] ?? "left"}">${e(cell)}</td>`).join("")}</tr></tfoot>` : "";
  return `<table><colgroup>${col}</colgroup><thead><tr>${th}</tr></thead><tbody>${rows}</tbody>${tf}</table>`;
}

function salaryReportHtml(input: SalaryExportInput): string {
  const { report, rows } = input;
  const { scope, summary } = report;
  const isMonth = scope.view === "month";
  const months = report.months;
  const withYear = spansYears(months);
  const period = scopeLabel(scope, months);
  const useColumns = !isMonth && input.layout === "columns" && months.length > 0 && months.length <= MAX_MONTH_COLUMNS;

  const tiles: { label: string; value: string; color: string; note?: string }[] = [
    { label: "TEACHERS", value: String(summary.teachers), color: NAVY },
    isMonth ? { label: "STUDENTS TAUGHT", value: String(summary.students), color: NAVY } : { label: "SALARY RECORDS", value: String(summary.records), color: NAVY, note: plural(months.length, "month") },
    { label: "TOTAL SALARY (BDT)", value: formatAmount(summary.total), color: NAVY },
    { label: "PAID (BDT)", value: formatAmount(summary.paid), color: EMERALD, note: `${paidShare(summary.paid, summary.total)}% of total` },
    {
      label: "DUE (BDT)",
      value: formatAmount(summary.due),
      color: summary.due > 0 ? AMBER : NAVY,
      note: summary.dueRecords === 0 ? "Nothing due" : isMonth ? `${summary.dueRecords} not paid yet` : plural(summary.dueRecords, "unpaid record"),
    },
  ];

  /** Name, then "ID · designation", then a word when the teacher no longer works here */
  const teacherCell = (row: TeacherRow) => {
    const t = row.teacher;
    const left = t.status && t.status !== "active";
    return (
      line(t.fullName || "Unnamed teacher", { size: 8.5, bold: true }) +
      line([t.teacherId, t.designation].filter(Boolean).join("  ·  ") || "—", { size: 7, color: MUTED, gap: 0.5 }) +
      (left ? line(capitalise(t.status), { size: 6.5, bold: true, color: ROSE, gap: 0.5 }) : "")
    );
  };
  const moneyCell = (amount: number, color = INK, bold = false) => line(formatAmount(amount), { bold, color });
  const statusCell = (row: TeacherRow) =>
    line(TEACHER_STATUS_LABELS[row.status], { bold: true, color: STATUS_INK[row.status] }) + (row.status === "partial" ? line(`${row.paidCount} of ${row.months.length} paid`, { size: 6.5, color: MUTED, gap: 0.4 }) : "");
  const numberCell = (i: number) => line(String(i + 1), { color: MUTED });
  const totalCell = (row: TeacherRow) => line(formatAmount(row.total), { size: 8.5, bold: true }) + line(plural(row.months.length, "month"), { size: 6.5, color: MUTED, gap: 0.4 });

  let teacherTable: string;
  if (rows.length === 0) {
    teacherTable = `<p class="none">No salary records match this report.</p>`;
  } else if (isMonth) {
    const align: Align[] = ["center", "left", "left", "center", "left", "right", "left", "left", "left"];
    const body = rows.map((row, i) => {
      const m = row.months[0];
      const paid = m.status === "paid";
      return [
        numberCell(i),
        teacherCell(row),
        line(salaryTypeLabel(m.salaryType)),
        line(String(m.totalStudents)),
        line(rateText(m, formatAmount)),
        line(formatAmount(m.amount), { size: 8.5, bold: true }) + line(adjustmentText(m, formatAmount), { size: 6.5, color: MUTED, gap: 0.5 }),
        line(paid ? "Paid" : "Due", { bold: true, color: paid ? EMERALD : AMBER }),
        line(m.invoiceId || "—", { size: 7.5, color: m.invoiceId ? INK : FAINT }),
        line(paid ? dateLabel(m.paidAt) : "—", { size: 7.5, color: paid ? INK : FAINT }),
      ];
    });
    teacherTable = table(
      ["#", "Teacher", "Salary model", "Students", "Rate", "Salary (BDT)", "Status", "Invoice", "Paid on"],
      [9, null, 26, 17, 44, 30, 18, 34, 24],
      align,
      body,
      ["", `Total: ${plural(rows.length, "teacher")}`, "", String(summary.students), "", formatAmount(summary.total), "", `${summary.paidRecords} paid · ${summary.dueRecords} due`, ""]
    );
  } else if (useColumns) {
    const align: Align[] = ["center", "left", ...months.map(() => "right" as const), "right", "right", "right", "left"];
    const body = rows.map((row, i) => [
      numberCell(i),
      teacherCell(row),
      ...months.map((month) => {
        const m = row.months.find((item) => item.month === month);
        if (!m) return line("—", { color: FAINT });
        const paid = m.status === "paid";
        return line(formatAmount(m.amount), { bold: !paid, color: paid ? INK : AMBER }) + line(paid ? "paid" : "due", { size: 6.5, color: paid ? EMERALD : AMBER, gap: 0.4 });
      }),
      totalCell(row),
      moneyCell(row.paid, row.paid > 0 ? EMERALD : FAINT),
      moneyCell(row.due, row.due > 0 ? AMBER : FAINT, row.due > 0),
      statusCell(row),
    ]);
    teacherTable = table(
      ["#", "Teacher", ...months.map(shortMonthLabel), "Total (BDT)", "Paid (BDT)", "Due (BDT)", "Status"],
      [9, 58, ...months.map(() => null), 25, 25, 25, 22],
      align,
      body,
      ["", `Total: ${plural(rows.length, "teacher")}`, ...months.map((month) => formatAmount(report.monthTotals.find((t) => t.month === month)?.total ?? 0)), formatAmount(summary.total), formatAmount(summary.paid), formatAmount(summary.due), ""]
    );
  } else {
    const align: Align[] = ["center", "left", "left", "right", "right", "right", "left"];
    const body = rows.map((row, i) => {
      // Each month flows like a sentence; months not paid yet are bold amber with "(due)"
      const flow = monthBreakdown(row, withYear)
        .map((item) =>
          item.status === "paid"
            ? `<span style="color:${INK}">${e(`${item.label} ${formatAmount(item.amount)}`)}</span>`
            : `<span style="color:${AMBER};font-weight:bold">${e(`${item.label} ${formatAmount(item.amount)} (due)`)}</span>`
        )
        .join(`<span style="color:${MUTED}">, </span>`);
      return [numberCell(i), teacherCell(row), `<div style="font-size:8pt">${flow}</div>`, totalCell(row), moneyCell(row.paid, row.paid > 0 ? EMERALD : FAINT), moneyCell(row.due, row.due > 0 ? AMBER : FAINT, row.due > 0), statusCell(row)];
    });
    teacherTable = table(
      ["#", "Teacher", "Salary by month", "Total (BDT)", "Paid (BDT)", "Due (BDT)", "Status"],
      [9, 58, null, 25, 25, 25, 22],
      align,
      body,
      ["", `Total: ${plural(rows.length, "teacher")}`, `${plural(summary.records, "salary record")} over ${plural(months.length, "month")}`, formatAmount(summary.total), formatAmount(summary.paid), formatAmount(summary.due), ""]
    );
  }

  // ── Closing section: a summary table, notes and the signing lines, kept together on one page ──
  type SummaryLine = { label: string; teachers: number; total: number; paid: number; due: number };
  const summaryLines: SummaryLine[] = isMonth
    ? ["monthly", "per-student-percentage"]
        .map((type) => {
          const of = rows.filter((row) => row.months[0]?.salaryType === type);
          return {
            label: salaryTypeLabel(type),
            teachers: of.length,
            total: of.reduce((sum, row) => sum + row.total, 0),
            paid: of.reduce((sum, row) => sum + row.paid, 0),
            due: of.reduce((sum, row) => sum + row.due, 0),
          };
        })
        .filter((l) => l.teachers > 0)
    : report.monthTotals.map((m) => ({ label: shortMonthLabel(m.month), teachers: m.teachers, total: m.total, paid: m.paid, due: m.due }));

  const notes: string[] = ["Salary is the amount recorded for each teacher and month in Salary Processing. Due means the month is not marked paid yet."];
  if (!isMonth && !useColumns) notes.push('Months marked "(due)" are not paid yet.');
  if (!isMonth && input.layout === "columns" && !useColumns && months.length > MAX_MONTH_COLUMNS) {
    notes.push(`The ${months.length} months do not fit as separate columns, so each teacher's months are listed in one column.`);
  }
  if (isMonth && rows.some((row) => adjustmentText(row.months[0]) !== "")) notes.push("Bonuses and deductions are shown under the salary as they were recorded with it.");
  if (summary.skippedRecords > 0) {
    const one = summary.skippedRecords === 1;
    notes.push(`${plural(summary.skippedRecords, "salary record")} ${one ? "belongs to a teacher who no longer exists and is" : "belong to teachers who no longer exist and are"} left out of this report.`);
  }
  notes.push("All amounts are in Bangladeshi Taka (BDT).");

  let summaryTable = "";
  if (summaryLines.length > 0) {
    const sumTeachers = summaryLines.reduce((sum, l) => sum + l.teachers, 0);
    const cells = (l: SummaryLine, bold: boolean) => [
      line(l.label, { bold: true, color: bold ? NAVY : INK }),
      line(String(l.teachers), { bold }),
      line(formatAmount(l.total), { bold: true, color: bold ? NAVY : INK }),
      line(formatAmount(l.paid), { bold, color: EMERALD }),
      line(formatAmount(l.due), { bold, color: l.due > 0 ? AMBER : FAINT }),
      line(`${paidShare(l.paid, l.total)}%`, { bold, color: MUTED }),
    ];
    const body = [
      ...summaryLines.map((l) => cells(l, false)),
      // In "all months" a teacher is counted once per month, so the teachers total is the report's own count
      cells({ label: "Total", teachers: isMonth ? sumTeachers : summary.teachers, total: summary.total, paid: summary.paid, due: summary.due }, true),
    ];
    summaryTable = `<h3><span class="mark"></span>${e(isMonth ? "By salary model" : "Month by month")}</h3><div class="summary">${table(
      [isMonth ? "Salary model" : "Month", "Teachers", "Total (BDT)", "Paid (BDT)", "Due (BDT)", "Paid"],
      [null, 24, 34, 34, 34, 26],
      ["left", "right", "right", "right", "right", "right"],
      body,
      null
    )}</div>`;
  }

  const filterText = input.filters.length > 0 ? `Filters: ${input.filters.join("  ·  ")}` : "All teachers, no filters";

  return `<!doctype html><html><head><meta charset="utf-8"/><title>${e(`Teacher Salary Report - ${period}`)}</title><style>
  @page { size: A4 landscape; margin: 8mm 14mm 16mm; }
  /* "Page 2 of 5" at the right end of the footer line, as on the website. WebViews from Chromium 131 draw page margin
     boxes; older ones skip this block and print the rest unchanged. The bottom padding puts it on the .foot text line. */
  @page {
    @bottom-right { content: "Page " counter(page) " of " counter(pages); vertical-align: bottom; padding-bottom: 5mm; font-family: Helvetica, Arial, sans-serif; font-size: 7pt; color: ${FAINT}; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Helvetica, Arial, "Noto Sans Bengali", "Noto Naskh Arabic", sans-serif; color: ${INK}; font-size: 8pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .head { display: flex; justify-content: space-between; align-items: center; height: 19mm; }
  .head img { height: 15mm; }
  .head .t { text-align: right; }
  .head h1 { margin: 0; font-size: 17pt; color: ${NAVY}; }
  .head p { margin: 1.5mm 0 0; font-size: 10.5pt; color: ${MUTED}; }
  .rule1 { border-top: 1mm solid ${GOLD}; margin-top: 1mm; }
  .rule2 { border-top: 0.25mm solid ${NAVY}; margin-top: 0.4mm; }
  .meta { display: flex; justify-content: space-between; gap: 6mm; margin-top: 3mm; font-size: 8pt; color: ${MUTED}; }
  .meta .f { text-align: right; max-width: 55%; }
  .tiles { display: flex; gap: 3.5mm; margin: 4mm 0 7mm; }
  .tile { flex: 1; position: relative; border: 0.2mm solid ${RULE}; border-radius: 1.5mm; padding: 2mm 3mm 2mm 4mm; height: 17mm; }
  .tile::before { content: ""; position: absolute; left: 0; top: 2.5mm; bottom: 2.5mm; width: 0.9mm; background: ${GOLD}; }
  .tile .l { font-size: 6.5pt; color: ${MUTED}; }
  .tile .v { font-size: 12.5pt; font-weight: bold; margin-top: 1.5mm; }
  .tile .n { position: absolute; right: 3mm; bottom: 2.6mm; font-size: 6.5pt; color: ${MUTED}; }
  h3 { margin: 0 0 2.5mm; font-size: 10pt; color: ${NAVY}; display: flex; align-items: center; gap: 2.3mm; }
  h3 .mark { display: inline-block; width: 1.2mm; height: 5mm; background: ${GOLD}; }
  h3 small { font-weight: normal; font-size: 8pt; color: ${MUTED}; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th, td { border: 0.1mm solid ${RULE}; padding: 2.2mm; vertical-align: top; word-wrap: break-word; }
  th { background: ${NAVY}; color: #fff; font-size: 7.5pt; font-weight: bold; }
  tbody tr:nth-child(even) td { background: ${PANEL}; }
  tfoot td { background: ${TOTAL_FILL}; color: ${NAVY}; font-weight: bold; font-size: 8pt; }
  tfoot { display: table-row-group; }
  tr { page-break-inside: avoid; }
  .summary { width: 190mm; }
  .summary tbody tr:last-child td { background: ${TOTAL_FILL}; }
  .none { font-style: italic; font-size: 9pt; color: ${MUTED}; }
  .closing { page-break-inside: avoid; margin-top: 9mm; }
  .notes { margin: 6mm 0 0; font-size: 7.5pt; color: ${MUTED}; line-height: 1.45; }
  .notes p { margin: 0; }
  .sign { display: flex; justify-content: flex-end; gap: 16mm; margin-top: 16mm; }
  .sign div { width: 62mm; border-top: 0.3mm solid ${NAVY}; text-align: center; padding-top: 1.5mm; }
  .sign b { display: block; font-size: 9pt; color: ${NAVY}; }
  .sign span { font-size: 7pt; color: ${MUTED}; }
  .foot { position: fixed; bottom: -11mm; left: 0; right: 0; border-top: 0.2mm solid ${RULE}; padding-top: 1.5mm; font-size: 7pt; color: ${FAINT}; }
</style></head><body>
  <div class="head">
    <img src="${e(absoluteUrl("/mainlogo.png"))}" alt="" onerror="this.style.visibility='hidden'"/>
    <div class="t"><h1>TEACHER SALARY REPORT</h1><p>${e(isMonth ? `Salary month: ${period}` : period)}</p></div>
  </div>
  <div class="rule1"></div><div class="rule2"></div>
  <div class="meta"><span>${e(`Generated ${generatedLabel(input.generatedAt)} (Dhaka time)`)}</span><span class="f">${e(filterText)}</span></div>
  <div class="tiles">${tiles
    .map((t) => `<div class="tile"><div class="l">${e(t.label)}</div><div class="v" style="color:${t.color}">${e(t.value)}</div>${t.note ? `<div class="n">${e(t.note)}</div>` : ""}</div>`)
    .join("")}</div>
  <h3><span class="mark"></span>${e(isMonth ? "Salary by teacher" : "Month-wise salary by teacher")} <small>${e(plural(rows.length, "teacher"))}</small></h3>
  ${teacherTable}
  <div class="closing">
    ${summaryTable}
    <div class="notes">${notes.map((n) => `<p>${e(n)}</p>`).join("")}</div>
    <div class="sign">
      <div><b>Prepared by</b><span>Name, signature and date</span></div>
      <div><b>Approved by</b><span>Name, signature and date</span></div>
    </div>
  </div>
  <div class="foot">${e(`Fajr Academy  ·  Teacher Salary Report  ·  ${period}  ·  Confidential`)}</div>
</body></html>`;
}

/** Makes the report as a PDF and opens the share sheet */
export async function shareSalaryReportPdf(input: SalaryExportInput): Promise<void> {
  await shareHtmlAsPdf(salaryReportHtml(input), reportFileName(input.report.scope, "pdf"), { landscape: true });
}

/** The workbook's sheets as rows of cells, exactly as the website builds them */
function salaryWorkbookTables(input: SalaryExportInput): { name: string; rows: Cell[][] }[] {
  const { report, rows } = input;
  const { scope, summary, months } = report;
  const isMonth = scope.view === "month";
  const generated = new Date(input.generatedAt.getTime() + 6 * 60 * 60 * 1000).toISOString().replace("T", " ").slice(0, 16);

  const overview: Cell[][] = [
    ["Fajr Academy — Teacher Salary Report"],
    ["Period", scopeLabel(scope, months)],
    ["Generated (Dhaka time)", generated],
    ["Filters", input.filters.join("; ") || "None"],
    [],
    ["Teachers", summary.teachers],
    ["Salary records", summary.records],
    ["Total salary (BDT)", summary.total],
    ["Paid (BDT)", summary.paid],
    ["Due (BDT)", summary.due],
    ["Paid share (%)", paidShare(summary.paid, summary.total)],
    [],
    ["Month", "Teachers", "Total (BDT)", "Paid (BDT)", "Due (BDT)"],
    ...report.monthTotals.map((m) => [monthLabel(m.month), m.teachers, m.total, m.paid, m.due]),
  ];
  if (summary.skippedRecords > 0) overview.push([], [`${summary.skippedRecords} salary record(s) belong to teachers who no longer exist and are left out.`]);

  const teacherColumns = ["SL", "Teacher ID", "Name", "Designation", "Phone", "Email"];
  const teacherCells = (row: TeacherRow, index: number): Cell[] => [index + 1, row.teacher.teacherId, row.teacher.fullName, row.teacher.designation, row.teacher.phone, row.teacher.email];

  const byTeacher: Cell[][] = isMonth
    ? [
        [...teacherColumns, "Salary model", "Students", "Rate / base", "Student fees (BDT)", "Bonus (BDT)", "Deduction (BDT)", "Salary (BDT)", "Status", "Invoice", "Paid on", "Notes"],
        ...rows.map((row, i) => {
          const m = row.months[0];
          return [
            ...teacherCells(row, i),
            salaryTypeLabel(m.salaryType),
            m.totalStudents,
            m.salaryType === "per-student-percentage" ? `${m.baseValue}%` : m.baseValue,
            m.salaryType === "per-student-percentage" ? m.totalStudentFees : null,
            m.bonus,
            m.deduction,
            m.amount,
            RECORD_STATUS_LABELS[m.status],
            m.invoiceId,
            m.status === "paid" ? dateLabel(m.paidAt) : null,
            m.notes || null,
          ];
        }),
        ["", "Total", "", "", "", "", "", summary.students, "", null, null, null, summary.total, `${summary.paidRecords} paid, ${summary.dueRecords} due`],
      ]
    : [
        [...teacherColumns, ...months.map((m) => `${shortMonthLabel(m)} (BDT)`), "Months", "Total (BDT)", "Paid (BDT)", "Due (BDT)", "Status", "Salary by month"],
        ...rows.map((row, i) => [
          ...teacherCells(row, i),
          ...months.map((month) => row.months.find((m) => m.month === month)?.amount ?? null),
          row.months.length,
          row.total,
          row.paid,
          row.due,
          TEACHER_STATUS_LABELS[row.status],
          breakdownText(row, spansYears(months)),
        ]),
        ["", "Total", "", "", "", "", ...report.monthTotals.map((m) => m.total), summary.records, summary.total, summary.paid, summary.due, "", ""],
      ];

  const tables = [
    { name: "Summary", rows: overview },
    { name: isMonth ? "Salaries" : "By teacher", rows: byTeacher },
  ];

  if (!isMonth) {
    tables.push({
      name: "All records",
      rows: [
        ["Month", "Teacher ID", "Name", "Salary model", "Students", "Rate / base", "Student fees (BDT)", "Bonus (BDT)", "Deduction (BDT)", "Salary (BDT)", "Status", "Invoice", "Paid on", "Notes"],
        ...rows
          .flatMap((row) => row.months.map((m) => ({ row, m })))
          .sort((a, b) => a.m.month.localeCompare(b.m.month) || a.row.teacher.fullName.localeCompare(b.row.teacher.fullName))
          .map(({ row, m }) => [
            monthLabel(m.month),
            row.teacher.teacherId,
            row.teacher.fullName,
            salaryTypeLabel(m.salaryType),
            m.totalStudents,
            m.salaryType === "per-student-percentage" ? `${m.baseValue}%` : m.baseValue,
            m.salaryType === "per-student-percentage" ? m.totalStudentFees : null,
            m.bonus,
            m.deduction,
            m.amount,
            RECORD_STATUS_LABELS[m.status],
            m.invoiceId,
            m.status === "paid" ? dateLabel(m.paidAt) : null,
            m.notes || null,
          ]),
      ],
    });
  }
  return tables;
}

/** Column widths from the longest value in each column, within sensible limits (the website's fitColumns) */
function fitColumns(table: Cell[][], min = 8, max = 60): number[] {
  const widths: number[] = [];
  for (const row of table) {
    row.forEach((cell, i) => {
      const length = cell === null || cell === undefined ? 0 : String(cell).length;
      widths[i] = Math.max(widths[i] ?? min, Math.min(max, length + 2));
    });
  }
  return widths;
}

/** Makes the workbook and opens the share sheet */
export async function shareSalaryReportExcel(input: SalaryExportInput): Promise<void> {
  const sheets = salaryWorkbookTables(input).map((t) => ({ name: t.name, rows: t.rows, widths: fitColumns(t.name === "Summary" ? t.rows.slice(1) : t.rows) }));
  await shareXlsx(sheets, reportFileName(input.report.scope, "xlsx"));
}

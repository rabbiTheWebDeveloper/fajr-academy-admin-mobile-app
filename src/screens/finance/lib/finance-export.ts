import { absoluteUrl, api } from "@/api/client";
import { shareHtmlAsPdf } from "@/lib/files";
import { escapeHtml } from "@/lib/format";
import { shareCsv, shareXlsx, type Cell } from "@/lib/export";
import { filterParams, type FinanceFilters } from "@/screens/finance/lib/finance-shared";
import { dayMonthYear2Digit, groupWestern, slashDate, stampLabel } from "@/screens/finance/lib/plain-format";

/**
 * The Finance screen's Export menu: every transaction that matches the filters on screen (not just the page shown)
 * as CSV, Excel or a PDF statement. Mirrors the website's use-finance-export.ts and exportTransactionsStatementPDF()
 * in src/lib/invoice-generator.ts: the same columns, totals and file names.
 */

export type ExportFormat = "csv" | "xlsx" | "pdf";

/** One row of `GET /api/payments/export` */
interface ExportRow {
  invoiceId: string;
  mrNumber: string;
  studentId: string;
  studentName: string;
  studentPhone: string;
  studentEmail: string;
  course: string;
  amount: number;
  currency: string;
  type: string;
  month: string;
  status: string;
  paymentMethod: string;
  paymentMethodDetails: string;
  dueDate: string;
  paidAt: string;
  createdAt: string;
  notes: string;
  /** Names of the office accounts; empty for online payments and records older than these fields */
  createdBy: string;
  lastUpdatedBy: string;
  updatedAt: string;
}

interface ExportReply {
  success?: boolean;
  message?: string;
  total?: number;
  totalAmount?: number;
  payments?: ExportRow[];
}

const CSV_COLUMNS: [keyof ExportRow, string][] = [
  ["invoiceId", "Invoice ID"],
  ["mrNumber", "MR Number"],
  ["studentId", "Student ID"],
  ["studentName", "Student Name"],
  ["studentPhone", "Phone"],
  ["studentEmail", "Email"],
  ["course", "Course"],
  ["amount", "Amount"],
  ["currency", "Currency"],
  ["type", "Payment Type"],
  ["month", "Billing Month"],
  ["status", "Status"],
  ["paymentMethod", "Payment Method"],
  ["paymentMethodDetails", "Method Details"],
  ["dueDate", "Due Date"],
  ["paidAt", "Paid At"],
  ["createdAt", "Created At"],
  ["notes", "Notes"],
  ["createdBy", "Created By"],
  ["lastUpdatedBy", "Last Updated By"],
  ["updatedAt", "Last Updated At"],
];

const EXCEL_HEADERS = [
  "SL",
  "Invoice ID",
  "MR Number",
  "Student ID",
  "Student Name",
  "Phone",
  "Course",
  "Billing Month",
  "Payment Type",
  "Amount (BDT)",
  "Status",
  "Payment Method",
  "Method Details / TrxID",
  "Due Date",
  "Date",
  "Notes",
  "Created By",
  "Last Updated By",
];
const EXCEL_WIDTHS = [6, 18, 14, 14, 24, 16, 22, 18, 16, 14, 12, 16, 24, 14, 14, 25, 20, 20];

function excelRows(rows: ExportRow[]): Cell[][] {
  return rows.map((p, index) => [
    index + 1,
    p.invoiceId,
    p.mrNumber || "—",
    p.studentId || "—",
    p.studentName || "—",
    p.studentPhone || "—",
    p.course || "—",
    p.month || "—",
    (p.type || "").replace(/-/g, " "),
    p.amount,
    (p.status || "").toUpperCase(),
    (p.paymentMethod || "").replace(/-/g, " "),
    p.paymentMethodDetails || "—",
    p.dueDate || "—",
    p.paidAt || p.createdAt ? slashDate(p.paidAt || p.createdAt) : "—",
    p.notes || "",
    p.createdBy || "—",
    p.lastUpdatedBy || "—",
  ]);
}

/** `money()` of the website's PDF code: thousands grouping, no currency sign */
const money = (amount: number) => groupWestern(Number(amount) || 0);

const STATUS_LOOK: Record<string, { bg: string; fg: string }> = {
  completed: { bg: "rgb(209,250,229)", fg: "rgb(6,95,70)" },
  pending: { bg: "rgb(254,243,199)", fg: "rgb(180,83,9)" },
  refunded: { bg: "rgb(254,226,226)", fg: "rgb(185,28,28)" },
  failed: { bg: "rgb(243,244,246)", fg: "rgb(75,85,99)" },
  cancelled: { bg: "rgb(243,244,246)", fg: "rgb(75,85,99)" },
};

/** The "Financial transactions & revenue statement": an A4 landscape table with the totals in pills above it */
function statementHtml(payments: ExportRow[], filters: FinanceFilters): string {
  const filterContext = [
    filters.month ? `Month: ${filters.month}` : null,
    filters.status ? `Status: ${filters.status.toUpperCase()}` : null,
    filters.type ? `Type: ${filters.type}` : null,
    filters.startDate && filters.endDate ? `Range: ${filters.startDate} to ${filters.endDate}` : null,
  ]
    .filter(Boolean)
    .join("  |  ");

  const byStatus = (status: string) => payments.filter((p) => (p.status || "").toLowerCase() === status);
  const sum = (list: ExportRow[]) => list.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
  const completed = byStatus("completed");
  const pending = byStatus("pending");
  const refunded = byStatus("refunded");
  const totalSum = sum(payments);

  const pills = [
    { label: "Total Transactions", value: `${payments.length}`, bg: "rgb(238,242,255)", fg: "rgb(67,56,202)" },
    { label: "Completed", value: `Tk ${money(sum(completed))} (${completed.length})`, bg: "rgb(209,250,229)", fg: "rgb(6,95,70)" },
    { label: "Pending Dues", value: `Tk ${money(sum(pending))} (${pending.length})`, bg: "rgb(254,243,199)", fg: "rgb(180,83,9)" },
    { label: "Refunded", value: `Tk ${money(sum(refunded))} (${refunded.length})`, bg: "rgb(254,226,226)", fg: "rgb(185,28,28)" },
    { label: "Total Volume", value: `Tk ${money(totalSum)}`, bg: "rgb(241,245,249)", fg: "rgb(30,41,59)" },
  ];

  const body = payments
    .map((p, index) => {
      const typeText = (p.type || "monthly-fee").replace(/-/g, " ");
      const status = (p.status || "pending").toLowerCase();
      const look = STATUS_LOOK[status];
      const date = p.paidAt || p.createdAt;
      const cells = [
        `<td class="c">${index + 1}</td>`,
        `<td>${escapeHtml(p.invoiceId || (p.mrNumber ? `MR: ${p.mrNumber}` : "—"))}</td>`,
        `<td>${escapeHtml(p.studentId || "—")}</td>`,
        `<td>${escapeHtml(p.studentName || "—")}</td>`,
        `<td>${escapeHtml(p.course || "—")}</td>`,
        `<td>${escapeHtml(typeText.charAt(0).toUpperCase() + typeText.slice(1))}</td>`,
        `<td>${escapeHtml(p.month || "—")}</td>`,
        `<td>${escapeHtml((p.paymentMethod || "other").replace(/-/g, " "))}</td>`,
        `<td class="r b">${money(p.amount)}</td>`,
        `<td class="c">${look ? `<span class="st" style="background:${look.bg};color:${look.fg}">${escapeHtml(status.toUpperCase())}</span>` : escapeHtml(status.toUpperCase())}</td>`,
        `<td class="c">${date ? escapeHtml(dayMonthYear2Digit(date)) : "—"}</td>`,
      ];
      return `<tr>${cells.join("")}</tr>`;
    })
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"/><style>
  @page { size: A4 landscape; margin: 10mm 14mm 14mm; }
  /* The website's footer with its page numbers, in a page margin box. WebViews from Chromium 131 draw margin boxes;
     older ones skip this block and print the fixed .foot line instead, without page numbers. */
  @page {
    @bottom-center { content: "Page " counter(page) " of " counter(pages) "  —  Fajr Academy ERP Financial Statement  •  Helpdesk: +880 1410-764581"; white-space: pre; font-family: Helvetica, Arial, sans-serif; font-size: 7.5pt; color: rgb(148,163,184); }
  }
  /* The PDF is made with JavaScript off, so CSS has to tell the two apart: ::details-content arrived in the same
     Chromium release as margin boxes, and where it is known the margin box above already prints the footer. */
  @supports selector(::details-content) { .foot { display: none; } }
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, "Noto Sans Bengali", sans-serif; color: #0f172a; margin: 0; font-size: 7pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; }
  .logo img { height: 15mm; }
  .logo b { font-size: 16pt; color: rgb(10,25,49); }
  .title { text-align: right; }
  .title h1 { margin: 0; font-size: 14pt; color: rgb(10,25,49); }
  .title p { margin: 2mm 0 0; font-size: 8.5pt; color: rgb(100,116,139); }
  hr { border: 0; border-top: 0.7mm solid rgb(10,25,49); margin: 2mm 0 3mm; }
  .pills { display: flex; flex-wrap: wrap; gap: 3mm; margin-bottom: 3mm; }
  .pill { border-radius: 1.5mm; padding: 1.6mm 3mm; font-weight: bold; font-size: 7pt; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 0.15mm solid rgb(229,231,235); padding: 1.6mm 2mm; text-align: left; vertical-align: top; }
  th { background: rgb(10,25,49); color: #fff; font-size: 7.5pt; }
  tbody tr:nth-child(even) td { background: rgb(249,250,251); }
  tfoot td { background: rgb(241,245,249); color: rgb(10,25,49); font-weight: bold; font-size: 7.5pt; }
  tr { page-break-inside: avoid; }
  .c { text-align: center; } .r { text-align: right; } .b { font-weight: bold; }
  .st { display: inline-block; border-radius: 1mm; padding: 0.4mm 1.5mm; font-weight: bold; font-size: 6.5pt; }
  .foot { position: fixed; bottom: -9mm; left: 0; right: 0; text-align: center; color: rgb(148,163,184); font-size: 7.5pt; }
</style></head><body>
  <div class="top">
    <div class="logo"><img src="${escapeHtml(absoluteUrl("/fajr-logo.png"))}" alt="FAJR ACADEMY" onerror="this.outerHTML='<b>FAJR ACADEMY</b>'"/></div>
    <div class="title">
      <h1>FINANCIAL TRANSACTIONS &amp; REVENUE STATEMENT</h1>
      <p>${escapeHtml(`${filterContext ? `${filterContext}   •   ` : ""}Generated: ${stampLabel(new Date())}`)}</p>
    </div>
  </div>
  <hr/>
  <div class="pills">${pills.map((p) => `<span class="pill" style="background:${p.bg};color:${p.fg}">${escapeHtml(`${p.label}: ${p.value}`)}</span>`).join("")}</div>
  <table>
    <thead><tr><th class="c">#</th><th>Invoice / MR #</th><th>Student ID</th><th>Student Name</th><th>Course</th><th>Type</th><th>Month</th><th>Payment Method</th><th class="r">Amount (BDT)</th><th class="c">Status</th><th class="c">Date</th></tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr><td></td><td>TOTAL</td><td></td><td></td><td></td><td></td><td></td><td></td><td class="r">${money(totalSum)}</td><td class="c">${completed.length} Paid</td><td></td></tr></tfoot>
  </table>
  <div class="foot">Fajr Academy ERP Financial Statement  •  Helpdesk: +880 1410-764581</div>
</body></html>`;
}

/**
 * Loads every matching transaction and hands the file to the share sheet. Resolves with a message to show when there
 * was nothing to export or the server refused; throws when the file itself could not be made.
 */
export async function exportFinance(format: ExportFormat, filters: FinanceFilters): Promise<string | null> {
  const data = await api.get<ExportReply>("/api/payments/export", filterParams(filters), { timeoutMs: 90000 });
  if (!data?.success) return data?.message || "The export failed. Please try again.";

  const rows = data.payments ?? [];
  if (rows.length === 0) return "There are no transactions to export for these filters.";

  // The same names the website saves under (its date is the UTC calendar day of new Date().toISOString())
  const today = new Date().toISOString().split("T")[0];
  const filename = `fajr_finance_statement_${(filters.month || "all").replace(/[^a-zA-Z0-9]/g, "_")}_${today}`;

  if (format === "csv") {
    await shareCsv(
      CSV_COLUMNS.map(([, label]) => label),
      rows.map((row) => CSV_COLUMNS.map(([key]) => row[key] ?? "")),
      `${filename}.csv`
    );
  } else if (format === "xlsx") {
    await shareXlsx([{ name: "Finance Statement", rows: [EXCEL_HEADERS, ...excelRows(rows)], widths: EXCEL_WIDTHS }], `${filename}.xlsx`);
  } else {
    const safeMonth = (filters.month || "all").replace(/[^a-zA-Z0-9]/g, "_");
    await shareHtmlAsPdf(statementHtml(rows, filters), `FajrAcademy_Finance_Statement_${safeMonth}_${today}.pdf`, { landscape: true });
  }
  return null;
}

/**
 * The Teacher Salaries page's three downloads, ported from src/app/(dashboard)/teachers/salary/page.tsx
 * (exportPDF and exportExcel): the same columns, row order, totals, wording and file names.
 */
import { escapeHtml, formatDate } from "@/lib/format";
import { shareHtmlAsPdf } from "@/lib/files";
import { shareCsv, shareXlsx, type Cell } from "@/lib/export";
import { formatBdt } from "@/screens/teacher-pay/lib/money";
import { monthLabel } from "@/screens/teacher-pay/lib/salary-form";
import type { PaymentInfo, TeacherSalaryRecord } from "@/screens/teacher-pay/lib/types";

const EXCEL_HEADERS = ["Sl No", "Teacher ID", "Bank Name", "Branch Name", "Routing No", "Account No", "Name", "Total Payout/Total Gross"];

/** The bank-details rows of the Excel / CSV sheet, in the list's own order */
function bankRows(salaries: TeacherSalaryRecord[]): Cell[][] {
  return salaries.map((s, idx) => {
    const p: PaymentInfo = s.teacher?.paymentInfo || {};
    return [
      idx + 1,
      s.teacher?.teacherId || "—",
      p.bankName || "—",
      p.branchName || "—",
      // The leading apostrophe is the website's way of keeping long numbers as text in Excel
      p.routingNumber ? `'${p.routingNumber}` : "—",
      p.accountNumber ? `'${p.accountNumber}` : "—",
      s.teacher?.fullName || "—",
      s.calculatedAmount,
    ];
  });
}

/** "Salary_Bank_Report_2026-10.xlsx", sheet "Bank Details" */
export function shareSalaryBankExcel(salaries: TeacherSalaryRecord[], monthFilter: string): Promise<void> {
  return shareXlsx([{ name: "Bank Details", rows: [EXCEL_HEADERS, ...bankRows(salaries)] }], `Salary_Bank_Report_${monthFilter}.xlsx`);
}

/** "Salary_Bank_Report_2026-10.csv" */
export function shareSalaryBankCsv(salaries: TeacherSalaryRecord[], monthFilter: string): Promise<void> {
  return shareCsv(EXCEL_HEADERS, bankRows(salaries), `Salary_Bank_Report_${monthFilter}.csv`);
}

/** The landscape "TEACHER SALARY REPORT" with bank details, totals and the signature block */
export function salarySheetPdfHtml(salaries: TeacherSalaryRecord[], monthFilter: string): string {
  const formattedMonth = monthLabel(monthFilter);
  const grandTotal = salaries.reduce((sum, s) => sum + (Number(s.calculatedAmount) || 0), 0);
  const generated = formatDate(new Date(), "medium");

  const sorted = [...salaries].sort((a, b) => {
    const nameA = (a.teacher?.fullName || "").toLowerCase();
    const nameB = (b.teacher?.fullName || "").toLowerCase();
    return nameA.localeCompare(nameB);
  });

  const body = sorted
    .map((s, idx) => {
      const p: PaymentInfo = s.teacher?.paymentInfo || {};
      const cells = [
        { v: idx + 1, cls: "c" },
        { v: s.teacher?.teacherId || "—", cls: "c b" },
        { v: s.teacher?.fullName || "—", cls: "l b" },
        { v: p.bankName || "—", cls: "l" },
        { v: p.branchName || "—", cls: "l" },
        { v: p.routingNumber || "—", cls: "c" },
        { v: p.accountNumber || "—", cls: "c b" },
        { v: (s.status || "pending").toUpperCase(), cls: "c b" },
        { v: formatBdt(s.calculatedAmount), cls: "r b" },
      ];
      return `<tr>${cells.map((cell) => `<td class="${cell.cls}">${escapeHtml(cell.v)}</td>`).join("")}</tr>`;
    })
    .join("");

  const head = ["Sl No", "Teacher ID", "Teacher Name", "Bank Name", "Branch Name", "Routing No.", "Account No.", "Status", "Total Amount"].map((h) => `<th>${escapeHtml(h)}</th>`).join("");

  return `<!doctype html><html><head><meta charset="utf-8"/><style>
  @page { margin: 22px 28px; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, "Noto Sans Bengali", Helvetica, Arial, sans-serif; color: #1e293b; font-size: 9.5px; margin: 0; }
  .topbar { height: 5px; background: #0A1931; margin-bottom: 10px; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0A1931; padding-bottom: 6px; margin-bottom: 10px; }
  .brand { font-size: 19px; font-weight: 800; color: #0A1931; letter-spacing: 0.4px; }
  .tag { color: #64748b; font-size: 9px; margin-top: 2px; }
  .right { text-align: right; }
  .title { font-size: 14px; font-weight: 800; color: #0A1931; }
  .month { font-size: 10.5px; font-weight: 700; color: #2563EB; margin-top: 2px; }
  .gen { font-size: 9px; color: #64748b; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #0A1931; color: #fff; padding: 6px 5px; font-size: 9.5px; border: 1px solid #0A1931; text-align: center; }
  td { padding: 5px; border: 1px solid #e2e8f0; vertical-align: middle; }
  tbody tr:nth-child(even) td { background: #f8fafc; }
  tr { page-break-inside: avoid; }
  .c { text-align: center; } .l { text-align: left; } .r { text-align: right; } .b { font-weight: 700; }
  tfoot td { background: #f1f5f9; color: #0A1931; font-weight: 800; font-size: 10px; }
  .bar { display: flex; justify-content: space-between; margin-top: 10px; padding: 7px 10px; background: #f8fafc; border: 1px solid #e2e8f0; font-weight: 700; color: #0A1931; }
  .bar .total { color: #2563EB; }
  .sigs { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 34px; page-break-inside: avoid; }
  .sig { width: 210px; text-align: center; }
  .sig .line { border-top: 1.5px solid #94a3b8; margin-bottom: 5px; }
  .sig .who { font-weight: 800; color: #0A1931; font-size: 10px; }
  .sig .sub { color: #64748b; font-size: 9px; }
  .ceo { display: flex; align-items: flex-end; gap: 22px; }
  .ceo .line { border-top: 2px solid #0A1931; }
  .script { font-family: "Times New Roman", Times, serif; font-style: italic; font-size: 17px; color: #0A1931; margin-bottom: 3px; }
  .seal { width: 64px; height: 64px; border-radius: 50%; border: 2px solid #2563EB; display: flex; align-items: center; justify-content: center; }
  .seal div { width: 52px; height: 52px; border-radius: 50%; border: 1.5px solid #2563EB; color: #2563EB; font-size: 7.5px; font-weight: 800; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.4; }
</style></head><body>
  <div class="topbar"></div>
  <div class="head">
    <div><div class="brand">FAJR ACADEMY</div><div class="tag">Teacher Salary Disbursement &amp; Bank Details Report</div></div>
    <div class="right"><div class="title">TEACHER SALARY REPORT</div><div class="month">Month: ${escapeHtml(formattedMonth)}</div><div class="gen">Generated: ${escapeHtml(generated)}</div></div>
  </div>
  <table>
    <thead><tr>${head}</tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr>
      <td colspan="2" class="c">TOTAL</td>
      <td colspan="6" class="c">Total Teachers: ${salaries.length}</td>
      <td class="r">${escapeHtml(formatBdt(grandTotal))}</td>
    </tr></tfoot>
  </table>
  <div class="bar"><span>Fajr Academy | Month: ${escapeHtml(formattedMonth)}</span><span class="total">Total Payout Amount: ${escapeHtml(formatBdt(grandTotal))}</span></div>
  <div class="sigs">
    <div class="sig"><div class="line"></div><div class="who">Accounts Officer</div><div class="sub">Prepared &amp; Verified</div></div>
    <div class="ceo">
      <div class="seal"><div><span>APPROVED</span><span>CEO SIGN</span></div></div>
      <div class="sig"><div class="script">Fajr Academy CEO</div><div class="line"></div><div class="who">Chief Executive Officer (CEO)</div><div class="sub">Fajr Academy</div></div>
    </div>
  </div>
</body></html>`;
}

/** "Fajr_Academy_Salary_Report_2026-10.pdf" */
export function shareSalarySheetPdf(salaries: TeacherSalaryRecord[], monthFilter: string): Promise<void> {
  return shareHtmlAsPdf(salarySheetPdfHtml(salaries, monthFilter), `Fajr_Academy_Salary_Report_${monthFilter}.pdf`, { landscape: true });
}

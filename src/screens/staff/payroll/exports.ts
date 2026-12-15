import { absoluteUrl } from "@/api/client";
import { shareCsv, shareTableXlsx, type Cell } from "@/lib/export";
import { shareHtmlAsPdf } from "@/lib/files";
import { escapeHtml, formatDate } from "@/lib/format";

import { bdt, monthLabel, type Payroll } from "@/screens/staff/payroll/types";
import { dashToSpace, taka } from "@/screens/staff/shared";

/**
 * The payroll page's PDF / Excel / CSV exports and the pay slip, with the website's columns and wording
 * (staff-management/payroll/page.tsx exportPDF / exportExcel and the "Pay Slip" modal).
 */

const NAVY = "#0a1931";
const BLUE = "#2563eb";
const MUTED = "#64748b";

/** The landscape payroll report the website draws with jsPDF + autoTable */
export async function sharePayrollPdf(rows: Payroll[], month: string): Promise<void> {
  const formattedMonth = monthLabel(month);
  const grandTotal = rows.reduce((sum, p) => sum + (p.netSalary || 0), 0);
  const generated = formatDate(new Date(), "medium");
  const logo = absoluteUrl("/fajr-logo.png");

  const body = rows
    .map((p, idx) => {
      const info = p.staff?.paymentInfo;
      const cells = [
        { v: idx + 1, cls: "c" },
        { v: p.staff?.staffId || "—", cls: "c b" },
        { v: p.staff?.fullName || "—", cls: "l b" },
        { v: dashToSpace(p.staff?.department) || "—", cls: "l" },
        { v: info?.bankName || "—", cls: "l" },
        { v: info?.branchName || "—", cls: "l" },
        { v: info?.accountNumber || "—", cls: "c b" },
        { v: (p.status || "pending").toUpperCase(), cls: "c b" },
        { v: bdt(p.netSalary), cls: "r b" },
      ];
      return `<tr>${cells.map((cell) => `<td class="${cell.cls}">${escapeHtml(cell.v)}</td>`).join("")}</tr>`;
    })
    .join("");

  /*
   * The website's didDrawPage draws the header (logo, title, month, generated date) and the "Total Payout Amount"
   * bar on every page. In the print engine (Chromium) a position: fixed block repeats on every printed page, and
   * the outer .frame table's thead / tfoot spacers repeat too, keeping that room free above and below the rows
   * on each page so the fixed blocks never cover them.
   */
  const html = `<!doctype html><html><head><meta charset="utf-8"/><style>
  @page { size: A4 landscape; margin: 8mm 14mm 10mm 14mm;
    @bottom-right { content: "Page " counter(page) " of " counter(pages); font: 8px Helvetica, Arial, sans-serif; color: ${MUTED}; } }
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, "Noto Sans Bengali", sans-serif; color: #1e293b; margin: 0; font-size: 8.5px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .pagehead { position: fixed; top: 0; left: 0; right: 0; background: #fff; }
  .topbar { height: 4px; background: ${NAVY}; margin-bottom: 8px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1.6px solid ${NAVY}; padding-bottom: 6px; }
  .head img { height: 38px; }
  .brand { font-size: 16px; font-weight: 700; color: ${NAVY}; display: none; }
  .head .sub { color: ${MUTED}; font-size: 8px; margin-top: 3px; }
  .head .right { text-align: right; }
  .head .title { font-size: 12px; font-weight: 700; color: ${NAVY}; }
  .head .month { font-size: 9px; font-weight: 700; color: ${BLUE}; margin-top: 3px; }
  .head .gen { font-size: 8px; color: ${MUTED}; margin-top: 3px; }
  .frame { width: 100%; border-collapse: collapse; }
  .frame > thead > tr > td, .frame > tfoot > tr > td, .frame > tbody > tr > td { padding: 0; border: 0; }
  .head-space { height: 24mm; }
  .foot-space { height: 12mm; }
  .data { width: 100%; border-collapse: collapse; }
  .data th { background: ${NAVY}; color: #fff; font-size: 8.5px; padding: 6px 5px; border: 1px solid #cbd5e1; }
  .data td { padding: 6px 5px; border: 1px solid #cbd5e1; vertical-align: middle; }
  .data tbody tr:nth-child(even) td { background: #f8fafc; }
  .data tfoot td { background: #f1f5f9; color: ${NAVY}; font-weight: 700; font-size: 9px; }
  .data tr { page-break-inside: avoid; }
  .c { text-align: center; } .l { text-align: left; } .r { text-align: right; } .b { font-weight: 700; }
  .empty { text-align: center; color: ${MUTED}; padding: 24px; }
  .sign { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 34px; page-break-inside: avoid; }
  .line { border-top: 1px solid #94a3b8; width: 200px; padding-top: 5px; text-align: center; }
  .line b { color: ${NAVY}; font-size: 9px; display: block; } .line span { color: ${MUTED}; font-size: 8px; }
  .ceo { display: flex; align-items: flex-end; gap: 18px; }
  .seal { width: 64px; height: 64px; border-radius: 50%; border: 1.5px solid ${BLUE}; display: flex; align-items: center; justify-content: center; }
  .seal div { width: 54px; height: 54px; border-radius: 50%; border: 1.5px solid ${BLUE}; display: flex; flex-direction: column; align-items: center; justify-content: center; color: ${BLUE}; font-size: 6px; font-weight: 700; }
  .ceo .line { border-top: 2px solid ${NAVY}; width: 230px; }
  .script { font-family: "Times New Roman", Times, serif; font-style: italic; font-size: 15px; color: ${NAVY}; margin-bottom: 4px; padding-left: 20px; }
  .foot { position: fixed; bottom: 0; left: 0; right: 0; height: 9mm; background: #f8fafc; border: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; padding: 0 12px; font-size: 8px; font-weight: 700; }
  .foot .m { color: ${NAVY}; } .foot .t { color: ${BLUE}; }
</style></head><body>
  <div class="pagehead">
    <div class="topbar"></div>
    <div class="head">
      <div>
        <img src="${escapeHtml(logo)}" onerror="this.style.display='none';this.nextElementSibling.style.display='block';"/>
        <div class="brand">FAJR ACADEMY</div>
        <div class="sub">Staff Payroll Details Report</div>
      </div>
      <div class="right">
        <div class="title">STAFF PAYROLL REPORT</div>
        <div class="month">Month: ${escapeHtml(formattedMonth)}</div>
        <div class="gen">Generated: ${escapeHtml(generated)}</div>
      </div>
    </div>
  </div>
  <div class="foot"><span class="m">Fajr Academy | Month: ${escapeHtml(formattedMonth)}</span><span class="t">Total Payout Amount: ${escapeHtml(bdt(grandTotal))}</span><span></span></div>
  <table class="frame">
    <thead><tr><td><div class="head-space"></div></td></tr></thead>
    <tfoot><tr><td><div class="foot-space"></div></td></tr></tfoot>
    <tbody><tr><td>
  ${
    rows.length
      ? `<table class="data">
    <thead><tr><th style="width:5%">Sl</th><th style="width:8%">Staff ID</th><th>Name</th><th>Department</th><th>Bank Name</th><th>Branch</th><th>Account No.</th><th>Status</th><th>Net Salary</th></tr></thead>
    <tbody>${body}</tbody>
    <tfoot><tr><td class="c" colspan="2">TOTAL</td><td class="c" colspan="6">Total Staff: ${rows.length}</td><td class="r">${escapeHtml(bdt(grandTotal))}</td></tr></tfoot>
  </table>`
      : `<div class="empty">No payroll records for this period.</div>`
  }
  <div class="sign">
    <div class="line"><b>Accounts Officer</b><span>Prepared &amp; Verified</span></div>
    <div class="ceo">
      <div class="seal"><div><span>APPROVED</span><span>CEO SIGN</span></div></div>
      <div>
        <div class="script">Fajr Academy CEO</div>
        <div class="line"><b>Chief Executive Officer (CEO)</b><span>Fajr Academy</span></div>
      </div>
    </div>
  </div>
    </td></tr></tbody>
  </table>
</body></html>`;

  await shareHtmlAsPdf(html, `Staff_Payroll_Report_${month}`, { landscape: true });
}

const SHEET_HEADERS = ["Sl No", "Staff ID", "Name", "Department", "Bank Name", "Branch Name", "Routing No", "Account No", "Status", "Net Salary"];

function sheetRows(rows: Payroll[]): Cell[][] {
  return rows.map((p, idx) => {
    const info = p.staff?.paymentInfo;
    return [
      idx + 1,
      p.staff?.staffId || "—",
      p.staff?.fullName || "—",
      dashToSpace(p.staff?.department) || "—",
      info?.bankName || "—",
      info?.branchName || "—",
      // The leading apostrophe keeps long numbers as text in Excel, as the website does
      info?.routingNumber ? `'${info.routingNumber}` : "—",
      info?.accountNumber ? `'${info.accountNumber}` : "—",
      (p.status || "pending").toUpperCase(),
      p.netSalary,
    ];
  });
}

/** The website's exportExcel(false / true): one "Payroll Data" sheet, or the same rows as CSV */
export async function sharePayrollSheet(rows: Payroll[], month: string, csv: boolean): Promise<void> {
  const name = `Staff_Payroll_Report_${month}`;
  if (csv) await shareCsv(SHEET_HEADERS, sheetRows(rows), name);
  else await shareTableXlsx(SHEET_HEADERS, sheetRows(rows), name, "Payroll Data");
}

/** The lines of the pay slip, exactly as the website's "Pay Slip" modal lists them */
export function slipLines(p: Payroll): { label: string; value: string; tone?: "success" | "danger" }[] {
  return [
    { label: "Basic Salary", value: taka(p.basicSalary) },
    { label: "HRA", value: taka(p.houseRentAllowance || 0) },
    { label: "Medical Allowance", value: taka(p.medicalAllowance || 0) },
    { label: "Transport Allowance", value: taka(p.transportAllowance || 0) },
    { label: "Performance Bonus", value: `+${taka(p.performanceBonus || 0)}`, tone: "success" },
    { label: "Absent Deduction", value: `-${taka(p.absentDeduction || 0)}`, tone: "danger" },
    { label: "Tax Deduction", value: `-${taka(p.taxDeduction || 0)}`, tone: "danger" },
    { label: "Total Deductions", value: `-${taka(p.totalDeductions || 0)}`, tone: "danger" },
  ];
}

/** The pay slip as a one-page PDF (the same lines as the slip on screen) */
export async function sharePaySlipPdf(p: Payroll, month: string): Promise<void> {
  const lines = slipLines(p)
    .map((line) => `<tr><td>${escapeHtml(line.label)}</td><td class="v ${line.tone ?? ""}">${escapeHtml(line.value)}</td></tr>`)
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"/><style>
  @page { margin: 28px; }
  body { font-family: Helvetica, Arial, "Noto Sans Bengali", sans-serif; color: #0f172a; margin: 0; }
  .slip { max-width: 420px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; }
  .top { padding: 16px 18px; border-bottom: 1px solid #e2e8f0; font-weight: 700; font-size: 15px; }
  .who { margin: 16px 18px; background: #eff6ff; border-radius: 10px; padding: 12px 14px; }
  .who b { font-size: 14px; } .who div { font-size: 11px; color: #64748b; text-transform: capitalize; } .who .d { color: ${BLUE}; margin-top: 3px; }
  table { width: calc(100% - 36px); margin: 0 18px 8px; border-collapse: collapse; font-size: 12.5px; }
  td { padding: 6px 0; border-bottom: 1px solid #f1f5f9; color: #64748b; }
  td.v { text-align: right; font-weight: 700; color: #334155; } td.success { color: #059669; } td.danger { color: #ef4444; }
  .net { display: flex; justify-content: space-between; padding: 12px 18px; background: linear-gradient(90deg, #2563eb, #4f46e5); color: #fff; font-weight: 700; font-size: 14px; }
</style></head><body>
  <div class="slip">
    <div class="top">Pay Slip — ${escapeHtml(monthLabel(month))}</div>
    <div class="who"><b>${escapeHtml(p.staff?.fullName || "—")}</b><div>${escapeHtml(p.staff?.designation || "")}</div><div class="d">${escapeHtml(dashToSpace(p.staff?.department))}</div></div>
    <table>${lines}</table>
    <div class="net"><span>Net Salary</span><span>${escapeHtml(taka(p.netSalary))}</span></div>
  </div>
</body></html>`;
  await shareHtmlAsPdf(html, `Pay_Slip_${p.staff?.fullName || "staff"}_${month}`);
}

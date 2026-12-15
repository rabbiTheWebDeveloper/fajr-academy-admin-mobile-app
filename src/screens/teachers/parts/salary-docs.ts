/**
 * The salary ledger's documents, rebuilt from the website's jsPDF / SheetJS code in teachers/page.tsx:
 * the one-month payslip voucher, the landscape salary statement and the Excel statement.
 */
import { escapeHtml } from "@/lib/format";
import { printHtml, shareHtmlAsPdf } from "@/lib/files";
import { shareXlsx } from "@/lib/export";

import { cleanName, formatCustomDateTime, formatDotDate, monthYear, numberToWords } from "@/screens/teachers/parts/helpers";
import type { SalaryRecord, SalarySummary, Teacher } from "@/screens/teachers/parts/types";

const e = escapeHtml;
const n = (value: number | undefined | null) => Number(value ?? 0).toLocaleString("en-US");

const BASE_STYLE = `
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: Helvetica, Arial, "Noto Sans Bengali", sans-serif; color: #1e293b; font-size: 9pt; }
  .topbar { height: 5px; background: #0a1931; margin-bottom: 10px; }
  table { width: 100%; border-collapse: collapse; } thead { display: table-header-group; }
  th { background: #0a1931; color: #fff; padding: 6px 7px; font-weight: bold; text-align: left; font-size: 8pt; }
  td { padding: 6px 7px; border: 1px solid #e2e8f0; vertical-align: top; } tr { page-break-inside: avoid; }
  .r { text-align: right; } .c { text-align: center; } .b { font-weight: bold; }
`;

type VoucherTeacher = Pick<Teacher, "fullName" | "teacherId" | "designation" | "paymentInfo">;

/** One month's salary voucher & payment slip */
export function voucherHtml(teacher: VoucherTeacher, salary: SalaryRecord): string {
  const invoiceId = salary.invoiceId || `SLIP-${(salary.month || "2026-00").replace("-", "")}-${teacher.teacherId || "TCH"}`;
  const p = teacher.paymentInfo || {};
  const calcAmount = Number(salary.calculatedAmount ?? salary.baseValue ?? 0);
  const bonus = Number(salary.bonus ?? 0);
  const deduction = Number(salary.deduction ?? 0);
  const baseValue = Number(salary.baseValue ?? 0);
  const isPercentage = salary.salaryType === "per-student-percentage";
  const isPaid = salary.status === "paid";
  const rows: string[][] = [
    [
      "1",
      isPercentage ? `Per-Student Revenue Share (${baseValue}%)` : "Monthly Basic Remuneration",
      isPercentage ? `${salary.totalStudents || 0} Assigned Students (Total Collected: ৳${n(salary.totalStudentFees)})` : `Fixed Monthly Base Rate: ৳${n(baseValue)}`,
      `৳${n(calcAmount - bonus + deduction)}`,
    ],
  ];
  if (bonus > 0) rows.push(["2", "Performance / Special Allowance Bonus", "Added to regular disbursement", `+৳${n(bonus)}`]);
  if (deduction > 0) rows.push(["3", "Deductions / Penalties / Leave Adjustments", "Subtracted from monthly total", `-৳${n(deduction)}`]);
  const issued = salary.paidAt ? formatCustomDateTime(salary.paidAt) : formatCustomDateTime(new Date());

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>${BASE_STYLE}
  @page { size: A4; margin: 0 14mm 14mm; }
  .head { display: flex; justify-content: space-between; border-bottom: 1.5px solid #0a1931; padding-bottom: 8px; }
  .brand b { font-size: 18pt; color: #0a1931; } .brand p, .meta p { margin: 3px 0 0; color: #64748b; font-size: 8pt; }
  .meta { text-align: right; } .meta h2 { margin: 0; font-size: 12pt; color: #0a1931; } .meta .no { color: #2563eb; font-weight: bold; font-size: 8.5pt; margin-top: 4px; }
  .profile { display: flex; gap: 20px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; margin: 12px 0; }
  .profile h3 { margin: 0 0 6px; font-size: 9pt; color: #0a1931; } .profile div { flex: 1; } .profile p { margin: 3px 0; font-size: 8pt; } .profile span { color: #475569; display: inline-block; min-width: 28mm; }
  .net { border-radius: 6px; padding: 10px 14px; margin-top: 12px; border: 1px solid; }
  .net .row { display: flex; justify-content: space-between; align-items: center; font-weight: bold; } .net .amt { font-size: 14pt; } .net i { display: block; margin-top: 6px; font-size: 8.5pt; }
  .status h4 { margin: 18px 0 6px; font-size: 8pt; color: #64748b; } .stamp { display: inline-block; border: 1px solid; border-radius: 6px; padding: 6px 12px; } .stamp b { display: block; font-size: 9pt; } .stamp span { font-size: 7.5pt; }
  .sign { display: flex; justify-content: space-between; margin-top: 36px; } .sign div { width: 56mm; border-top: 1px solid #94a3b8; padding-top: 4px; font-size: 8pt; color: #64748b; } .sign div:last-child { text-align: right; }
  .foot { margin-top: 30px; text-align: center; color: #94a3b8; font-size: 7.5pt; }
</style></head><body>
  <div class="topbar"></div>
  <div class="head">
    <div class="brand"><b>FAJR ACADEMY</b><p>Teacher Salary Disbursement Voucher &amp; Payment Slip</p><p>Customer Care / Accounts Helpdesk: +880 1410-764581 | hellofajracademy@gmail.com</p></div>
    <div class="meta"><h2>SALARY VOUCHER</h2><p class="no">VOUCHER NO: ${e(invoiceId)}</p><p>Disbursed Month: ${e(monthYear(salary.month))}</p><p>Date of Issue: ${e(issued)}</p></div>
  </div>
  <div class="profile">
    <div><h3>TEACHER PROFILE &amp; PAYMENT RECIPIENT</h3>
      <p><span>Full Name:</span><b>${e(teacher.fullName || "—")}</b></p>
      <p><span>Teacher ID:</span><b>${e(teacher.teacherId || "—")}</b></p>
      <p><span>Designation:</span><b>${e(teacher.designation || "Faculty Member")}</b></p></div>
    <div><h3>&nbsp;</h3>
      <p><span>Payment Method:</span><b>${e(p.method || "Bank Transfer / Mobile")}</b></p>
      <p><span>Account Number:</span><b>${e(`${p.accountNumber || "—"} (${p.accountName || teacher.fullName || "—"})`)}</b></p>
      <p><span>Bank / Provider:</span><b>${e(`${p.bankName || "—"}${p.routingNumber ? ` | Routing: ${p.routingNumber}` : ""}`)}</b></p></div>
  </div>
  <table><thead><tr><th class="c" style="width:8%">SL</th><th style="width:38%">Item Description</th><th>Details / Rate Calculation</th><th class="r" style="width:18%">Amount (BDT)</th></tr></thead>
    <tbody>${rows.map((r) => `<tr><td class="c">${e(r[0])}</td><td class="b">${e(r[1])}</td><td>${e(r[2])}</td><td class="r b">${e(r[3])}</td></tr>`).join("")}</tbody></table>
  <div class="net" style="background:${isPaid ? "#ecfdf5" : "#fef3c7"};border-color:${isPaid ? "#10b981" : "#f59e0b"};color:${isPaid ? "#065f46" : "#92400e"};">
    <div class="row"><span>NET SALARY DISBURSEMENT:</span><span class="amt">BDT ৳${n(calcAmount)}</span></div>
    <i>In Words: ${e(numberToWords(calcAmount))}</i>
  </div>
  <div class="status"><h4>PAYMENT STATUS &amp; CLEARANCE</h4>
    ${
      isPaid
        ? `<div class="stamp" style="background:#d1fae5;border-color:#10b981;color:#059669;"><b>✓ DISBURSED &amp; PAID</b><span>Paid: ${e(salary.paidAt ? formatCustomDateTime(salary.paidAt) : "Verified")}</span></div>`
        : `<div class="stamp" style="background:#fef3c7;border-color:#f59e0b;color:#b45309;"><b>⏳ PENDING DISBURSEMENT</b><span>Awaiting Account Officer Approval</span></div>`
    }
  </div>
  <div class="sign"><div>Teacher / Recipient Signature</div><div>Authorized Accounts Officer / Finance</div></div>
  <div class="foot">This document is an electronically generated salary voucher issued by Fajr Academy ERP system.</div>
</body></html>`;
}

function voucherFileName(teacher: VoucherTeacher, salary: SalaryRecord): string {
  return `FajrAcademy_SalaryVoucher_${(salary.month || "Month").replace("-", "_")}_${cleanName(teacher.fullName)}`;
}

export async function shareVoucher(teacher: VoucherTeacher, salary: SalaryRecord): Promise<void> {
  await shareHtmlAsPdf(voucherHtml(teacher, salary), voucherFileName(teacher, salary));
}

export async function printVoucher(teacher: VoucherTeacher, salary: SalaryRecord): Promise<void> {
  await printHtml(voucherHtml(teacher, salary));
}

type StatementTeacher = Pick<Teacher, "fullName" | "teacherId" | "designation" | "email" | "phone" | "paymentInfo">;

/** The teacher's salary ledger (the records the filters leave) as a landscape PDF */
export async function shareStatementPdf(teacher: StatementTeacher, history: SalaryRecord[], summary: SalarySummary | null): Promise<void> {
  const p = teacher.paymentInfo || {};
  const rows = history.map((s, idx) => [
    String(idx + 1),
    monthYear(s.month),
    s.salaryType === "per-student-percentage" ? `${s.baseValue}% (${s.totalStudents || 0} students)` : "Monthly Flat",
    `৳${n(s.baseValue)}`,
    (s.bonus ?? 0) > 0 ? `+৳${n(s.bonus)}` : "—",
    (s.deduction ?? 0) > 0 ? `-৳${n(s.deduction)}` : "—",
    `৳${n(s.calculatedAmount || s.baseValue || 0)}`,
    (s.status || "pending").toUpperCase(),
    s.invoiceId || "—",
    s.paidAt ? formatDotDate(s.paidAt) : "—",
  ]);
  const align = ["c", "b", "", "r", "r", "r", "r b", "c b", "c", "c"];
  const foot = [
    `<td colspan="3" class="c b">TOTAL SUMMARY</td>`,
    `<td class="r">৳${n(history.reduce((sum, s) => sum + Number(s.baseValue || 0), 0))}</td>`,
    `<td class="r">৳${n(summary?.totalBonus)}</td>`,
    `<td class="r">৳${n(summary?.totalDeduction)}</td>`,
    `<td class="r">৳${n((summary?.totalPaid || 0) + (summary?.totalPending || 0))}</td>`,
    `<td class="c">Paid: ${summary?.paidCount || 0} / Pending: ${summary?.pendingCount || 0}</td>`,
    `<td class="c">Total: ${history.length} Months</td>`,
    `<td class="c">—</td>`,
  ].join("");

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>${BASE_STYLE}
  @page { size: A4 landscape; margin: 0 14mm 12mm; @bottom-center { content: "Page " counter(page) " of " counter(pages) " — Fajr Academy ERP Teacher Salary Ledger"; font: 8pt Helvetica, Arial, sans-serif; color: #64748b; } }
  .head { display: flex; justify-content: space-between; } .head b { font-size: 16pt; color: #0a1931; } .head p { margin: 2px 0 0; color: #64748b; font-size: 8.5pt; } .head h2 { margin: 0; font-size: 12pt; color: #0a1931; text-align: right; }
  .banner { display: flex; justify-content: space-between; gap: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; margin: 10px 0; font-size: 8pt; }
  .banner b { color: #0a1931; font-size: 9pt; } .banner .r p { text-align: right; } .banner p { margin: 2px 0; } .paid { color: #059669; font-weight: bold; }
  tfoot td { background: #f1f5f9; color: #0a1931; font-weight: bold; }
  td.s-paid { color: #059669; } td.s-pending { color: #d97706; }
</style></head><body>
  <div class="topbar"></div>
  <div class="head"><div><b>FAJR ACADEMY</b><p>Individual Teacher Salary Ledger &amp; Historical Statement</p></div><div><h2>SALARY STATEMENT</h2><p>Generated on: ${e(formatCustomDateTime(new Date()))}</p></div></div>
  <div class="banner">
    <div><b>Teacher: ${e(teacher.fullName)} (${e(teacher.teacherId || "—")})</b><p>Designation: ${e(teacher.designation || "—")}  |  Email: ${e(teacher.email || "—")}  |  Phone: ${e(teacher.phone || "—")}</p></div>
    <div class="r"><p>Payment: ${e(`${p.method || "Bank"} - ${p.accountNumber || "—"} (${p.bankName || "—"})`)}</p><p class="paid">Total Lifetime Paid: ৳${n(summary?.totalPaid)}  |  Pending: ৳${n(summary?.totalPending)}</p></div>
  </div>
  <table><thead><tr>${["Sl", "Month", "Salary Structure", "Base (BDT)", "Bonus", "Deduction", "Net Amount (BDT)", "Status", "Invoice / Slip No.", "Paid Date"].map((h) => `<th>${e(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((cell, i) => `<td class="${align[i]}${i === 7 ? (cell === "PAID" ? " s-paid" : " s-pending") : ""}">${e(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
    <tfoot><tr>${foot}</tr></tfoot></table>
</body></html>`;
  await shareHtmlAsPdf(html, `SalaryStatement_${teacher.teacherId || "TCH"}_${cleanName(teacher.fullName)}`, { landscape: true });
}

/** The same ledger as an Excel sheet with the website's thirteen columns */
export async function shareStatementXlsx(teacher: StatementTeacher, history: SalaryRecord[]): Promise<void> {
  const headers = [
    "SL No",
    "Month",
    "Salary Type",
    "Base Rate (BDT)",
    "Assigned Students",
    "Collected Student Fees (BDT)",
    "Performance Bonus (BDT)",
    "Deductions (BDT)",
    "Net Payable Salary (BDT)",
    "Status",
    "Invoice / Slip ID",
    "Disbursement Date",
    "Remarks / Notes",
  ];
  const rows = history.map((s, idx) => [
    idx + 1,
    monthYear(s.month),
    s.salaryType === "per-student-percentage" ? "Percentage per Student" : "Monthly Fixed",
    Number(s.baseValue || 0),
    s.totalStudents || 0,
    Number(s.totalStudentFees || 0),
    Number(s.bonus || 0),
    Number(s.deduction || 0),
    Number(s.calculatedAmount || s.baseValue || 0),
    (s.status || "pending").toUpperCase(),
    s.invoiceId || "—",
    s.paidAt ? formatDotDate(s.paidAt) : "—",
    s.notes || "",
  ]);
  await shareXlsx([{ name: "Salary History", rows: [headers, ...rows] }], `Teacher_Salary_Statement_${teacher.teacherId || "TCH"}_${cleanName(teacher.fullName)}`);
}

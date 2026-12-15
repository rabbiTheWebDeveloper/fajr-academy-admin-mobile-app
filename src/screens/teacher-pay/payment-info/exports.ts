/**
 * The Teacher Payment Info downloads, ported from src/app/(dashboard)/teachers/payment-info/page.tsx
 * (exportToCSV, exportToExcel, exportToPDF): same columns, fallbacks, totals and file names.
 */
import { formatDate } from "@/lib/format";
import { shareCsv, sharePdfTable, shareXlsx, type Cell } from "@/lib/export";
import { formatPlain } from "@/screens/teacher-pay/lib/money";
import type { PaymentInfoRow } from "@/screens/teacher-pay/lib/types";

/** The row keys in the order the API sends them: the website uses them as the column titles */
export const PAYMENT_COLUMNS = ["SL No", "Bank Name", "Branch Name", "Routing Number", "Account Number", "Employee Name", "Total Gross", "Commision", "Advance", "Net Amount"] as const;

/** The website names the files after today's date as toISOString() gives it */
const today = () => new Date().toISOString().split("T")[0];

const rawRows = (rows: PaymentInfoRow[]): Cell[][] => rows.map((row) => PAYMENT_COLUMNS.map((key) => row[key] ?? ""));

/** "Teacher_Payment_Info_2026-11-13.csv" */
export function sharePaymentInfoCsv(rows: PaymentInfoRow[]): Promise<void> {
  return shareCsv([...PAYMENT_COLUMNS], rawRows(rows), `Teacher_Payment_Info_${today()}.csv`);
}

/** "Teacher_Payment_Info_2026-11-13.xlsx", sheet "Payment Info" */
export function sharePaymentInfoExcel(rows: PaymentInfoRow[]): Promise<void> {
  return shareXlsx([{ name: "Payment Info", rows: [[...PAYMENT_COLUMNS], ...rawRows(rows)] }], `Teacher_Payment_Info_${today()}.xlsx`);
}

/** "Teacher_Payment_Info_2026-11-13.pdf": landscape bank statement with a totals row */
export function sharePaymentInfoPdf(rows: PaymentInfoRow[]): Promise<void> {
  const totalGrossSum = rows.reduce((sum, r) => sum + (r["Total Gross"] || 0), 0);
  const totalCommisionSum = rows.reduce((sum, r) => sum + (r.Commision || 0), 0);
  const totalAdvanceSum = rows.reduce((sum, r) => sum + (r.Advance || 0), 0);
  const totalNetSum = rows.reduce((sum, r) => sum + (r["Net Amount"] || 0), 0);
  const center = "center" as const;
  const right = "right" as const;

  return sharePdfTable({
    title: "TEACHERS PAYMENT INFO REPORT",
    subtitle: `Generated: ${formatDate(new Date(), "medium")}   |   Total Teachers: ${rows.length}`,
    columns: [
      { header: "SL No", align: center, width: "6%" },
      { header: "Bank Name", align: center, width: "10%" },
      { header: "Branch Name" },
      { header: "Routing Number", align: center },
      { header: "Account Number", align: center },
      { header: "Employee Name" },
      { header: "Total Gross", align: right },
      { header: "Commision", align: right },
      { header: "Advance", align: right },
      { header: "Net Amount", align: right },
    ],
    rows: rows.map((row) => [
      row["SL No"],
      row["Bank Name"] || "IBBL",
      row["Branch Name"] || "—",
      row["Routing Number"] || "—",
      row["Account Number"] || "—",
      row["Employee Name"],
      formatPlain(row["Total Gross"]),
      formatPlain(row.Commision),
      formatPlain(row.Advance),
      formatPlain(row["Net Amount"]),
    ]),
    footer: ["Total", "", "", "", "", `${rows.length} Teachers`, formatPlain(totalGrossSum), formatPlain(totalCommisionSum), formatPlain(totalAdvanceSum), formatPlain(totalNetSum)],
    fileName: `Teacher_Payment_Info_${today()}.pdf`,
    landscape: true,
  });
}

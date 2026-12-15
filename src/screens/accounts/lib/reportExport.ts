// The app's version of the website's components/dashboard/accounts/reportExport.ts. The website draws the PDF with
// jsPDF; the phone prints the same layout from HTML (blue band, notes, summary boxes, tables with totals,
// footnote and sign-off lines). The Excel sheet is built exactly as on the website, number formats included.
import * as XLSX from "xlsx";

import { printHtml, shareHtmlAsPdf } from "@/lib/files";
import { escapeHtml } from "@/lib/format";
import { cellText, formatGenerated, isNumericColumn, type Cell, type ReportColumn, type ReportDoc } from "@/screens/accounts/lib/reportDoc";
import { shareFileBytes } from "@/screens/accounts/lib/shareFile";

const headerLabel = (c: ReportColumn) => (c.kind === "money" ? `${c.label} (BDT)` : c.label);

/** The website turns the page sideways when a table has more than five columns */
const isWide = (doc: ReportDoc) => doc.sections.some((s) => s.columns.length > 5);

/** The report as a printable HTML page, in the same style as the website's PDF */
export function reportHtml(doc: ReportDoc): string {
  const text = (cell: Cell) => escapeHtml(cellText(cell, "pdf"));
  const align = (c: ReportColumn | undefined) => (isNumericColumn(c) ? "right" : "left");

  const summary = doc.summary
    .map((item) => `<td class="box${item.emphasis ? " em" : ""}"><span>${escapeHtml(item.label)}</span><b>${text(item.value)}</b></td>`)
    .join("");

  const sections = doc.sections
    .map((section) => {
      const head = section.columns.map((c) => `<th style="text-align:${align(c)}">${escapeHtml(headerLabel(c))}</th>`).join("");
      const body = section.rows.length
        ? section.rows.map((row) => `<tr>${row.map((cell, i) => `<td style="text-align:${align(section.columns[i])}">${text(cell)}</td>`).join("")}</tr>`).join("")
        : `<tr><td class="empty" colspan="${section.columns.length}">${escapeHtml(section.emptyText ?? "No data.")}</td></tr>`;
      const foot = section.total
        ? `<tfoot><tr>${section.total.map((cell, i) => `<td style="text-align:${align(section.columns[i])}">${text(cell)}</td>`).join("")}</tr></tfoot>`
        : "";
      return `<h3>${escapeHtml(section.heading)}</h3><table class="data"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table>`;
    })
    .join("");

  // Every page carries the website's footer ("Fajr Academy ERP · Accounts" and "Page i of N") in the page margin,
  // and a wide report prints sideways as the website's PDF does. The line at the end of the document stays for
  // older WebViews that ignore page-margin boxes.
  return `<!doctype html><html><head><meta charset="utf-8"/><style>
  @page {
    margin: 14mm;${isWide(doc) ? "\n    size: A4 landscape;" : ""}
    @bottom-left { content: "Fajr Academy ERP · Accounts"; font-family: Helvetica, Arial, sans-serif; font-size: 7px; color: #9ca3af; }
    @bottom-right { content: "Page " counter(page) " of " counter(pages); font-family: Helvetica, Arial, sans-serif; font-size: 7px; color: #9ca3af; }
  }
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, sans-serif; color: #0f172a; font-size: 10px; margin: 0; }
  .band { background: #2563eb; color: #fff; padding: 12px 14px; margin-bottom: 12px; }
  .band h1 { margin: 0 0 4px; font-size: 17px; }
  .band p { margin: 0; font-size: 9.5px; }
  .notes p { margin: 0 0 3px; color: #64748b; }
  table.summary { width: 100%; border-collapse: separate; border-spacing: 6px 0; margin: 8px -6px 14px; table-layout: fixed; }
  td.box { background: #f8fafc; border-radius: 4px; padding: 7px 8px; vertical-align: top; }
  td.box.em { background: #eff6ff; }
  td.box span { display: block; color: #64748b; font-size: 8px; margin-bottom: 3px; }
  td.box b { font-size: 11.5px; }
  h3 { font-size: 12px; margin: 14px 0 5px; page-break-after: avoid; }
  table.data { width: 100%; border-collapse: collapse; }
  table.data th { background: #2563eb; color: #fff; padding: 5px 6px; font-size: 9px; }
  table.data td { padding: 4px 6px; border: 1px solid #e2e8f0; }
  table.data tbody tr:nth-child(even) td { background: #f8fafc; }
  table.data tfoot td { background: #f1f5f9; font-weight: 700; }
  table.data tr { page-break-inside: avoid; }
  td.empty { text-align: center; color: #64748b; padding: 12px; }
  .footnote { color: #64748b; font-size: 8.5px; margin-top: 16px; }
  .sign { width: 100%; margin-top: 40px; border-collapse: separate; border-spacing: 18px 0; }
  .sign td { border-top: 1px solid #94a3b8; padding-top: 4px; color: #64748b; width: 33%; }
  .foot { margin-top: 24px; color: #9ca3af; font-size: 8px; }
</style></head><body>
  <div class="band">
    <h1>FAJR Academy — ${escapeHtml(doc.title)}</h1>
    <p>Period: ${escapeHtml(doc.periodLabel)} &nbsp; | &nbsp; Generated: ${escapeHtml(formatGenerated(doc.generatedAt))} &nbsp; | &nbsp; Amounts in BDT</p>
  </div>
  <div class="notes">${doc.notes.map((n) => `<p>${escapeHtml(n)}</p>`).join("")}</div>
  <table class="summary"><tr>${summary}</tr></table>
  ${sections}
  <p class="footnote">${escapeHtml(doc.footnote)}</p>
  <table class="sign"><tr><td>Prepared by</td><td>Checked by</td><td>Approved by</td></tr></table>
  <p class="foot">Fajr Academy ERP · Accounts</p>
</body></html>`;
}

/** "Download PDF": the PDF goes to the share sheet */
export function exportPdf(doc: ReportDoc): Promise<void> {
  return shareHtmlAsPdf(reportHtml(doc), `${doc.fileName}.pdf`, { landscape: isWide(doc) });
}

/** "Print": the phone's own print dialog (a wide report asks for landscape through the page's @page size) */
export function printReport(doc: ReportDoc): Promise<void> {
  return printHtml(reportHtml(doc));
}

/** One worksheet with the summary and every section; money and percentages stay real numbers. */
export function buildWorkbook(doc: ReportDoc): XLSX.WorkBook {
  const rows: (string | number | null)[][] = [];
  const formats = new Map<string, string>();

  const push = (cells: Cell[]) => {
    const r = rows.length;
    rows.push(
      cells.map((cell, c) => {
        if (cell === null || typeof cell === "string") return cell;
        const addr = XLSX.utils.encode_cell({ r, c });
        if (cell.kind === "money") formats.set(addr, "#,##0.00");
        if (cell.kind === "percent") {
          if (cell.value === null) return "—";
          formats.set(addr, cell.signed ? "+0.0%;-0.0%;0.0%" : "0.0%");
        }
        return cell.value;
      })
    );
  };

  rows.push([`Fajr Academy — ${doc.title}`]);
  rows.push([`Period: ${doc.periodLabel}`]);
  rows.push([`Generated: ${formatGenerated(doc.generatedAt)}`, "Amounts in BDT"]);
  for (const note of doc.notes) rows.push([note]);
  rows.push([]);
  rows.push(["Summary"]);
  for (const item of doc.summary) push([item.label, item.value]);

  for (const section of doc.sections) {
    rows.push([]);
    rows.push([section.heading]);
    rows.push(section.columns.map(headerLabel));
    if (!section.rows.length) rows.push([section.emptyText ?? "No data."]);
    for (const row of section.rows) push(row);
    if (section.total) push(section.total);
  }
  rows.push([]);
  rows.push([doc.footnote]);

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  for (const [addr, z] of formats) {
    const cell = sheet[addr] as XLSX.CellObject | undefined;
    if (cell) cell.z = z;
  }
  const widest = Math.max(...doc.sections.map((s) => s.columns.length), 2);
  sheet["!cols"] = Array.from({ length: widest }, (_, i) => ({ wch: i === 0 ? 34 : 18 }));

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, doc.title.replace(/[:\\/?*[\]]/g, "").slice(0, 31));
  return book;
}

/** "Excel": the .xlsx goes to the share sheet */
export async function exportExcel(doc: ReportDoc): Promise<void> {
  const out = XLSX.write(buildWorkbook(doc), { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  await shareFileBytes(new Uint8Array(out), `${doc.fileName}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

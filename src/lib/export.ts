import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as XLSX from "xlsx";

import { escapeHtml, formatDateTime } from "@/lib/format";
import { pickDocument, safeFileName, shareHtmlAsPdf, type PickedFile } from "@/lib/files";

/**
 * The app's versions of the website's "Export Excel / CSV / PDF" and "Import Excel" buttons.
 * Every export ends in the phone's share sheet (save to Files, send on WhatsApp, open in Sheets…).
 */

export type Cell = string | number | boolean | null | undefined | Date;

export interface SheetSpec {
  /** Tab name inside the workbook (max 31 characters, Excel's limit) */
  name: string;
  /** First row is the header row */
  rows: Cell[][];
  /** Optional column widths, in characters */
  widths?: number[];
}

async function shareBytes(bytes: Uint8Array | string, fileName: string, mimeType: string): Promise<void> {
  if (Platform.OS === "web") {
    // The browser test build has no share sheet: start a normal download instead
    const g = globalThis as any;
    const blob = new g.Blob([bytes], { type: mimeType });
    const link = g.document.createElement("a");
    link.href = g.URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    return;
  }
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(bytes);
  if (!(await Sharing.isAvailableAsync())) throw new Error("This phone cannot share or save files from the app.");
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName });
}

function withExtension(name: string, extension: string): string {
  const bare = name.replace(new RegExp(`\\.${extension}$`, "i"), "");
  return `${safeFileName(bare)}.${extension}`;
}

/** Builds an .xlsx workbook from one or more sheets and opens the share sheet */
export async function shareXlsx(sheets: SheetSpec[], fileName: string): Promise<void> {
  const book = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(sheet.rows);
    if (sheet.widths) ws["!cols"] = sheet.widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(book, ws, sheet.name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1");
  }
  const out = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  await shareBytes(new Uint8Array(out), withExtension(fileName, "xlsx"), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

/** One-sheet shortcut: shareTable(["Name", "Phone"], rows, "students") */
export function shareTableXlsx(headers: string[], rows: Cell[][], fileName: string, sheetName = "Sheet1"): Promise<void> {
  return shareXlsx([{ name: sheetName, rows: [headers, ...rows] }], fileName);
}

function csvCell(value: Cell): string {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Builds a .csv file (UTF-8 with BOM, so Excel shows Bangla and Arabic correctly) and opens the share sheet */
export async function shareCsv(headers: string[], rows: Cell[][], fileName: string): Promise<void> {
  const body = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  await shareBytes(`﻿${body}`, withExtension(fileName, "csv"), "text/csv");
}

export interface PdfColumn {
  header: string;
  /** "right" for money and counts */
  align?: "left" | "right" | "center";
  /** CSS width, e.g. "18%" */
  width?: string;
}

export interface PdfTableOptions {
  title: string;
  /** A line under the title: the period, the filters in force… */
  subtitle?: string;
  columns: PdfColumn[];
  rows: Cell[][];
  /** A bold last row (totals) */
  footer?: Cell[];
  /** Small label/value pairs printed above the table (totals, counts) */
  summary?: { label: string; value: string }[];
  fileName: string;
  landscape?: boolean;
}

/** The HTML behind sharePdfTable, for screens that want to add their own sections around it */
export function pdfTableHtml({ title, subtitle, columns, rows, footer, summary }: Omit<PdfTableOptions, "fileName" | "landscape">): string {
  const cell = (value: Cell) => escapeHtml(value instanceof Date ? formatDateTime(value) : (value ?? ""));
  const head = columns.map((col) => `<th style="text-align:${col.align ?? "left"};${col.width ? `width:${col.width};` : ""}">${escapeHtml(col.header)}</th>`).join("");
  const body = rows
    .map((row) => `<tr>${row.map((value, index) => `<td style="text-align:${columns[index]?.align ?? "left"}">${cell(value)}</td>`).join("")}</tr>`)
    .join("");
  const foot = footer ? `<tr class="foot">${footer.map((value, index) => `<td style="text-align:${columns[index]?.align ?? "left"}">${cell(value)}</td>`).join("")}</tr>` : "";
  const summaryHtml = summary?.length
    ? `<div class="summary">${summary.map((item) => `<div class="pill"><span>${escapeHtml(item.label)}</span><b>${escapeHtml(item.value)}</b></div>`).join("")}</div>`
    : "";
  return `<!doctype html><html><head><meta charset="utf-8"/><style>
  @page { margin: 28px; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, Roboto, "Noto Sans Bengali", "Noto Naskh Arabic", Helvetica, Arial, sans-serif; color: #0f172a; font-size: 10.5px; margin: 0; }
  .brand { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #0B1A45; padding-bottom: 8px; margin-bottom: 12px; }
  .brand h1 { margin: 0; font-size: 18px; color: #0B1A45; letter-spacing: 0.3px; }
  .brand h1 span { color: #b8893a; }
  .brand p { margin: 2px 0 0; color: #475569; font-size: 10px; }
  .brand .right { text-align: right; color: #64748b; font-size: 9.5px; }
  h2 { margin: 0 0 2px; font-size: 14px; }
  .sub { color: #475569; margin: 0 0 10px; }
  .summary { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 12px; }
  .pill { border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px 10px; background: #f8fafc; }
  .pill span { display: block; color: #64748b; font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.6px; }
  .pill b { font-size: 12px; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #0B1A45; color: #fff; padding: 6px 7px; font-size: 9.5px; text-transform: uppercase; letter-spacing: 0.4px; }
  td { padding: 5px 7px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
  tr:nth-child(even) td { background: #f8fafc; }
  tr.foot td { font-weight: 700; background: #eef2ff; border-top: 2px solid #0B1A45; }
  tr { page-break-inside: avoid; }
  .empty { text-align: center; color: #64748b; padding: 24px; }
</style></head><body>
  <div class="brand">
    <div><h1>FAJR <span>ACADEMY</span></h1><p>Admin report</p></div>
    <div class="right">Generated ${escapeHtml(formatDateTime(new Date()))}</div>
  </div>
  <h2>${escapeHtml(title)}</h2>
  ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ""}
  ${summaryHtml}
  ${rows.length ? `<table><thead><tr>${head}</tr></thead><tbody>${body}${foot}</tbody></table>` : `<div class="empty">No records for this report.</div>`}
</body></html>`;
}

/** A branded table report as a PDF, straight to the share sheet */
export async function sharePdfTable(options: PdfTableOptions): Promise<void> {
  await shareHtmlAsPdf(pdfTableHtml(options), options.fileName, { landscape: options.landscape });
}

export interface ParsedSheet {
  name: string;
  /** Every row as an array of cells (the first row is usually the header) */
  rows: Cell[][];
  /** Rows as objects keyed by the header row's labels */
  records: Record<string, Cell>[];
}

/** Reads an .xlsx / .xls / .csv file the person picked into rows */
export async function readSpreadsheet(file: PickedFile): Promise<ParsedSheet[]> {
  let bytes: Uint8Array;
  if (Platform.OS === "web") {
    const reply = await fetch(file.uri);
    bytes = new Uint8Array(await reply.arrayBuffer());
  } else {
    bytes = await new File(file.uri).bytes();
  }
  const book = XLSX.read(bytes, { type: "array", cellDates: true });
  return book.SheetNames.map((name) => {
    const ws = book.Sheets[name];
    return {
      name,
      rows: XLSX.utils.sheet_to_json<Cell[]>(ws, { header: 1, defval: "", blankrows: false }),
      records: XLSX.utils.sheet_to_json<Record<string, Cell>>(ws, { defval: "" }),
    };
  });
}

/** Opens the file picker for a spreadsheet and reads it. Resolves null when the person backs out. */
export async function pickSpreadsheet(): Promise<{ file: PickedFile; sheets: ParsedSheet[] } | null> {
  const file = await pickDocument([
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "text/csv",
    "text/comma-separated-values",
    "application/csv",
  ]);
  if (!file) return null;
  return { file, sheets: await readSpreadsheet(file) };
}

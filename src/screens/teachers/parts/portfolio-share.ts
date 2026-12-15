import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as XLSX from "xlsx";

import { academyDateKey } from "@/lib/format";
import { shareHtmlAsPdf } from "@/lib/files";

import { bookletHtml, portfolioFileName, portfolioHtml } from "@/screens/teachers/parts/portfolio-html";
import type { Teacher } from "@/screens/teachers/parts/types";

/** A4 in points, as the phone's PDF printer measures pages */
const A4 = { width: 595, height: 842 };

export type PortfolioProgress = (current: number, total: number, label: string) => void;

/** One teacher's "Download Portfolio PDF" */
export async function shareTeacherPortfolio(teacher: Teacher): Promise<void> {
  await shareHtmlAsPdf(portfolioHtml(teacher), portfolioFileName(teacher));
}

/** The consolidated booklet (single PDF) for many teachers */
export async function shareTeachersBooklet(teachers: Teacher[], includeCover: boolean, onProgress?: PortfolioProgress): Promise<void> {
  if (teachers.length === 0) return;
  onProgress?.(0, teachers.length, includeCover ? "Generating Executive Cover & Directory Index..." : "Preparing the faculty dossiers...");
  const html = bookletHtml(teachers, includeCover);
  onProgress?.(teachers.length, teachers.length, `Rendering ${teachers.length} dossiers into one PDF...`);
  await shareHtmlAsPdf(html, `Fajr-Academy-All-Faculty-Portfolios-Booklet-${academyDateKey()}`);
}

interface ZipBuilder {
  utils: { cfb_new: () => unknown; cfb_add: (cfb: unknown, name: string, content: Uint8Array) => void };
  write: (cfb: unknown, options: { fileType: "zip"; type: "array"; compression?: boolean }) => ArrayLike<number>;
}

/**
 * One PDF per teacher packed into a .zip, as the website's "ZIP Archive" option. The zip is written with the
 * container writer that ships inside the xlsx library (no extra dependency); files are stored, not compressed,
 * since PDFs are compressed already.
 */
export async function shareTeachersZip(teachers: Teacher[], onProgress?: PortfolioProgress): Promise<void> {
  if (teachers.length === 0) return;
  if (Platform.OS === "web") throw new Error("The ZIP archive is only available in the phone app.");
  const cfbLib = (XLSX as unknown as { CFB?: ZipBuilder }).CFB;
  if (!cfbLib) throw new Error("This build cannot create ZIP files.");

  const zip = cfbLib.utils.cfb_new();
  for (let i = 0; i < teachers.length; i++) {
    const teacher = teachers[i];
    onProgress?.(i + 1, teachers.length, `${teacher.fullName || teacher.teacherId || `Teacher #${i + 1}`}...`);
    const { uri } = await Print.printToFileAsync({ html: portfolioHtml(teacher), ...A4 });
    const pdf = new File(uri);
    const bytes = await pdf.bytes();
    cfbLib.utils.cfb_add(zip, `${portfolioFileName(teacher, i)}.pdf`, bytes);
    try {
      pdf.delete();
    } catch {
      // A temporary print file left behind is cleared with the cache
    }
  }

  onProgress?.(teachers.length, teachers.length, "Packaging ZIP archive...");
  const out = cfbLib.write(zip, { fileType: "zip", type: "array", compression: false });
  const zipName = `Fajr-Academy-Teacher-Portfolios-${academyDateKey()}.zip`;
  const file = new File(Paths.cache, zipName);
  if (file.exists) file.delete();
  file.create();
  await file.write(out instanceof Uint8Array ? out : Uint8Array.from(out));
  if (!(await Sharing.isAvailableAsync())) throw new Error("This phone cannot share or save files from the app.");
  await Sharing.shareAsync(file.uri, { mimeType: "application/zip", dialogTitle: zipName });
}

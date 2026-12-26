/**
 * The official teacher ID card (the website's src/components/TeacherOfficialIDCard.tsx), drawn the way the finished
 * student/teacher app draws it (fajr-academy-app/src/screens/teacher/settings/id-card.ts): the same artwork from the
 * website's public folder, the same fields and fallbacks, exported as HTML turned into PDF.
 */
import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import { absoluteUrl } from "@/api/client";
import { CARD_ACCENT_COLOR, CARD_DESIGNATION_COLOR, CARD_TEXT_BOTTOM, CARD_TEXT_PADDING, CARD_TEXT_TOP, idCardTextSizes, printablePhotoUrl } from "@/lib/id-card-photo";
import { escapeHtml } from "@/lib/format";
import { shareHtmlAsPdf } from "@/lib/files";

import type { Teacher } from "@/screens/teachers/parts/types";

export type CardSide = "front" | "back";

/** The website draws the card at 320 x 520; every measure below is a share of that */
export const CARD_WIDTH = 320;
export const CARD_HEIGHT = 520;
/** The card's own artwork colours (the same in light and dark: it is a printed object) */
export const CARD_BACKGROUND = "#121A36";
export const CARD_PHOTO_BG = "#f1f5f9";
export const CARD_PLACEHOLDER = "#94a3b8";
/** The portrait takes the top 250 of the card's 520 */
export const PORTRAIT_HEIGHT = 250;

export const CARD_TEMPLATE_URL = absoluteUrl("/teacher-id-template.png");
export const CARD_BACK_URL = absoluteUrl("/teacher-id-back.png");
/** The blank Illustrator master the website offers next to the export buttons */
export const MASTER_TEMPLATE_PATH = "/teacher-id-template.ai";

export interface IdCardFields {
  fullName: string;
  designation: string;
  idNumber: string;
  bloodGroup: string;
  /** "" when the teacher has no photo (the card then shows a person outline) */
  photoUrl: string;
  /** Text sizes on the 320-wide card: long names and titles are set smaller */
  nameSize: number;
  designationSize: number;
  designationSpacing: number;
}

type CardTeacher = Pick<Teacher, "_id" | "fullName" | "designation" | "teacherId" | "bloodGroup" | "avatar">;

/** What the front of the card prints, with the same fallbacks as the website's card */
export function idCardFields(teacher: CardTeacher | null): IdCardFields {
  const fullName = (teacher?.fullName || "OFFICIAL NAME").toUpperCase();
  const designation = (teacher?.designation || "ADMINISTRATOR").toUpperCase();
  const idNumber = teacher?.teacherId || (teacher?._id ? `FJRA-${String(teacher._id).slice(-4).toUpperCase()}` : "FJRA-0001");
  return {
    fullName,
    designation,
    idNumber,
    bloodGroup: teacher?.bloodGroup || "A+",
    photoUrl: teacher?.avatar ? absoluteUrl(teacher.avatar) : "",
    ...idCardTextSizes(fullName, designation),
  };
}

/** The teacher with the photo a PDF can print (see printablePhotoUrl) */
async function printable(teacher: CardTeacher): Promise<CardTeacher> {
  return teacher.avatar ? { ...teacher, avatar: await printablePhotoUrl(absoluteUrl(teacher.avatar)) } : teacher;
}

/** One side of the card as HTML, scaled by `k` (1 = the website's 320 x 520 px) */
function cardInner(teacher: CardTeacher | null, side: CardSide, k: number): string {
  const px = (n: number) => `${Math.round(n * k * 10) / 10}px`;
  if (side === "back") return `<img src="${CARD_BACK_URL}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;" />`;
  const f = idCardFields(teacher);
  const shadow = "text-shadow:0 1px 3px rgba(0,0,0,0.45);";
  const line = `color:#ffffff;font-weight:700;margin:0;${shadow}`;
  const portrait = f.photoUrl
    ? `<img src="${escapeHtml(f.photoUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;object-position:top;display:block;" />`
    : `<svg width="${px(112)}" height="${px(112)}" viewBox="0 0 24 24" fill="none" stroke="${CARD_PLACEHOLDER}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/></svg>`;
  return `
    <img src="${CARD_TEMPLATE_URL}" alt="" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;" />
    <div style="position:absolute;left:0;top:0;right:0;height:${px(PORTRAIT_HEIGHT)};overflow:hidden;background:${CARD_PHOTO_BG};display:flex;align-items:center;justify-content:center;">${portrait}</div>
    <div style="position:absolute;left:0;right:0;top:${px(CARD_TEXT_TOP)};bottom:${px(CARD_TEXT_BOTTOM)};padding:0 ${px(CARD_TEXT_PADDING)};text-align:center;">
      <p style="${line}font-weight:900;font-size:${px(f.nameSize)};line-height:1.15;letter-spacing:0.025em;overflow-wrap:break-word;text-wrap:balance;">${escapeHtml(f.fullName)}</p>
      <div style="width:${px(40)};height:${px(3)};border-radius:${px(3)};background:${CARD_ACCENT_COLOR};margin:${px(10)} auto 0;"></div>
      <p style="${line}color:${CARD_DESIGNATION_COLOR};font-size:${px(f.designationSize)};line-height:1.35;letter-spacing:${f.designationSpacing}em;margin-top:${px(10)};overflow-wrap:break-word;text-wrap:balance;">${escapeHtml(f.designation)}</p>
      <p style="${line}font-size:${px(14.5)};letter-spacing:0.05em;margin-top:${px(16)};">ID: ${escapeHtml(f.idNumber)}</p>
      <p style="${line}font-size:${px(14.5)};letter-spacing:0.05em;margin-top:${px(4)};">Blood Group: ${escapeHtml(f.bloodGroup)}</p>
    </div>`;
}

const PAGE_HEAD = `<!DOCTYPE html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />`;
const FONT = "font-family: 'Inter', 'Roboto', 'Helvetica Neue', Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact;";

/** One side on an A4 page, drawn larger than on screen so it prints crisply (the website saves a PNG of each side) */
export function idCardHtml(teacher: CardTeacher | null, side: CardSide): string {
  const k = 1.4;
  return `${PAGE_HEAD}<style>
  @page { margin: 0; } html, body { margin: 0; padding: 0; background: #ffffff; } body { ${FONT} }
  .page { display: flex; flex-direction: column; align-items: center; padding-top: 40px; }
  .card { position: relative; width: ${CARD_WIDTH * k}px; height: ${CARD_HEIGHT * k}px; border-radius: ${24 * k}px; overflow: hidden; background: ${CARD_BACKGROUND}; }
</style></head><body><div class="page"><div class="card">${cardInner(teacher, side, k)}</div></div></body></html>`;
}

export function idCardFileName(teacher: CardTeacher | null, side: CardSide): string {
  return `ID-Card-${teacher?.teacherId || "Teacher"}-${side.toUpperCase()}`;
}

/** Shares one side as a PDF */
export async function shareIdCardSide(teacher: CardTeacher, side: CardSide): Promise<void> {
  await shareHtmlAsPdf(idCardHtml(await printable(teacher), side), idCardFileName(teacher, side));
}

/** CR80 card: 54 x 87.5 mm, in the printer's points (72 per inch) */
const CR80 = { width: Math.round((54 / 25.4) * 72 * 100) / 100, height: Math.round((87.5 / 25.4) * 72 * 100) / 100 };

/**
 * The website's "Download .AI File (Illustrator)": a PDF with a CR80-sized front page and back page, saved with the
 * .ai extension (Illustrator opens PDF-based .ai files). The card is scaled to fill the 54 mm width exactly.
 */
export async function shareIdCardAi(teacher: CardTeacher): Promise<void> {
  if (Platform.OS === "web") throw new Error("The .AI file is only available in the phone app.");
  const card = await printable(teacher);
  const k = (54 / 25.4) * 96 / CARD_WIDTH;
  const pageStyle = `position:relative;width:54mm;height:87.5mm;overflow:hidden;background:${CARD_BACKGROUND};page-break-after:always;`;
  const html = `${PAGE_HEAD}<style>@page { size: 54mm 87.5mm; margin: 0; } html, body { margin: 0; padding: 0; } body { ${FONT} }</style></head><body>
    <div style="${pageStyle}">${cardInner(card, "front", k)}</div>
    <div style="${pageStyle.replace("page-break-after:always;", "")}">${cardInner(card, "back", k)}</div>
  </body></html>`;
  const { uri } = await Print.printToFileAsync({ html, ...CR80 });
  const rawId = (teacher.teacherId || teacher.fullName || "Teacher").replace(/[^a-zA-Z0-9_-]/g, "_");
  const name = `ID-Card-${rawId}.ai`;
  let target = uri;
  try {
    const destination = new File(Paths.cache, name);
    if (destination.exists) destination.delete();
    await new File(uri).move(destination);
    target = destination.uri;
  } catch {
    // Keep the printer's own file name if the rename fails
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error("This phone cannot share or save files from the app.");
  await Sharing.shareAsync(target, { mimeType: "application/illustrator", dialogTitle: name });
}

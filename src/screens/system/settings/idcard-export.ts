import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import { absoluteUrl } from "@/api/client";
import { escapeHtml } from "@/lib/format";
import { CARD_ACCENT_COLOR, CARD_DESIGNATION_COLOR, CARD_TEXT_BOTTOM, CARD_TEXT_PADDING, CARD_TEXT_TOP, printablePhotoUrl } from "@/lib/id-card-photo";
import { safeFileName } from "@/lib/files";
import { BACK_TEMPLATE, CARD_WIDTH, FRONT_TEMPLATE } from "@/screens/system/settings/IdCard";
import { cardText, type CardProfile } from "@/screens/system/settings/types";

/**
 * The app's version of the website's ID card downloads (downloadIDCardAI in src/components/TeacherOfficialIDCard.tsx).
 * The website photographs the card on screen into a PNG, or into a jsPDF at the CR80 card size (54 × 87.5 mm)
 * that it saves with an .ai extension for Illustrator. A phone cannot photograph a view without an extra library,
 * so the app rebuilds the same card in HTML and prints it to a PDF of the same card size: one page per side.
 */

export type CardSide = "front" | "back" | "both";

const CARD_MM_W = 54;
const CARD_MM_H = 87.5;
/** The card size in PDF points (1 mm = 72 / 25.4 pt) */
const PAGE_W = Math.round((CARD_MM_W * 72) / 25.4);
const PAGE_H = Math.round((CARD_MM_H * 72) / 25.4);

/** Website card pixels -> millimetres on the printed card */
const mm = (px: number) => `${((px * CARD_MM_W) / CARD_WIDTH).toFixed(2)}mm`;

/**
 * Embeds an image as a data URI so the PDF never prints before it has loaded. Falls back to the web address
 * when the download fails (the print engine then fetches it itself).
 */
async function inlineImage(url: string): Promise<string> {
  if (Platform.OS === "web") return url;
  try {
    const target = new File(Paths.cache, `idcard-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    const file = await File.downloadFileAsync(url, target);
    const base64 = await file.base64();
    const lower = url.toLowerCase();
    const mime = lower.includes(".png") ? "image/png" : lower.includes(".webp") ? "image/webp" : "image/jpeg";
    try {
      file.delete();
    } catch {
      // A leftover cache file is harmless
    }
    return `data:${mime};base64,${base64}`;
  } catch {
    return url;
  }
}

/** lucide's UserCircle, which the website shows when there is no photo */
const NO_PHOTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${mm(112)}" height="${mm(112)}" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/></svg>`;

async function frontPage(profile: CardProfile): Promise<string> {
  const text = cardText(profile);
  const [template, photo] = await Promise.all([inlineImage(absoluteUrl(FRONT_TEMPLATE)), profile.avatar ? printablePhotoUrl(profile.avatar).then(inlineImage) : Promise.resolve("")]);
  return `<div class="page">
  <img class="bg" src="${escapeHtml(template)}"/>
  <div class="photo">${photo ? `<img src="${escapeHtml(photo)}"/>` : NO_PHOTO_SVG}</div>
  <div class="details">
    <div class="name" style="font-size:${mm(text.nameSize)}">${escapeHtml(text.fullName)}</div>
    <div class="accent"></div>
    <div class="designation" style="font-size:${mm(text.designationSize)};letter-spacing:${text.designationSpacing}em">${escapeHtml(text.designation)}</div>
    <div class="line" style="margin-top:${mm(16)}">ID: ${escapeHtml(text.id)}</div>
    <div class="line" style="margin-top:${mm(4)}">Blood Group: ${escapeHtml(text.bloodGroup)}</div>
  </div>
</div>`;
}

async function backPage(): Promise<string> {
  const back = await inlineImage(absoluteUrl(BACK_TEMPLATE));
  return `<div class="page"><img class="bg" src="${escapeHtml(back)}"/></div>`;
}

function documentHtml(pages: string[], title: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title><style>
  @page { size: ${CARD_MM_W}mm ${CARD_MM_H}mm; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body { font-family: Inter, -apple-system, Roboto, Helvetica, Arial, sans-serif; }
  .page { position: relative; width: ${CARD_MM_W}mm; height: ${CARD_MM_H}mm; overflow: hidden; background: #121A36; page-break-after: always; }
  .page:last-child { page-break-after: auto; }
  .bg { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; }
  .photo { position: absolute; top: 0; left: 0; right: 0; height: ${mm(250)}; overflow: hidden; background: #f1f5f9; display: flex; align-items: center; justify-content: center; }
  .photo img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
  .details { position: absolute; top: ${mm(CARD_TEXT_TOP)}; left: 0; right: 0; bottom: ${mm(CARD_TEXT_BOTTOM)}; padding: 0 ${mm(CARD_TEXT_PADDING)}; text-align: center; color: #fff; text-shadow: 0 1px 3px rgba(0,0,0,0.45); }
  .name { font-weight: 900; letter-spacing: 0.025em; line-height: 1.15; overflow-wrap: break-word; text-wrap: balance; }
  .accent { width: ${mm(40)}; height: ${mm(3)}; border-radius: ${mm(3)}; background: ${CARD_ACCENT_COLOR}; margin: ${mm(10)} auto 0; }
  .designation { color: ${CARD_DESIGNATION_COLOR}; font-weight: 700; line-height: 1.35; margin-top: ${mm(10)}; overflow-wrap: break-word; text-wrap: balance; }
  .line { font-size: ${mm(15)}; font-weight: 700; letter-spacing: 0.05em; }
</style></head><body>${pages.join("")}</body></html>`;
}

/**
 * Builds the card PDF for one side or both and opens the share sheet.
 * `format: "ai"` saves it as the website's Illustrator print file (a PDF with an .ai name).
 */
export async function shareIdCard(profile: CardProfile, side: CardSide, format: "pdf" | "ai"): Promise<void> {
  const text = cardText(profile);
  const pages: string[] = [];
  if (side === "front" || side === "both") pages.push(await frontPage(profile));
  if (side === "back" || side === "both") pages.push(await backPage());

  const rawId = text.id.replace(/[^a-zA-Z0-9_-]/g, "_");
  const suffix = side === "front" ? "-FRONT" : side === "back" ? "-BACK" : "";
  const title = `ID Card - ${text.id}`;
  const html = documentHtml(pages, title);

  if (Platform.OS === "web") {
    await Print.printAsync({ html, width: PAGE_W, height: PAGE_H });
    return;
  }

  const { uri } = await Print.printToFileAsync({ html, width: PAGE_W, height: PAGE_H });
  const name = `${safeFileName(`ID-Card-${rawId}${suffix}`)}.${format}`;
  const destination = new File(Paths.cache, name);
  if (destination.exists) destination.delete();
  await new File(uri).move(destination);
  if (!(await Sharing.isAvailableAsync())) throw new Error("This phone cannot share or save files from the app.");
  await Sharing.shareAsync(destination.uri, { mimeType: "application/pdf", dialogTitle: name, UTI: "com.adobe.pdf" });
}

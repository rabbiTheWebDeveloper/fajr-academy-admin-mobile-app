import { Image } from "react-native";

/**
 * The photo on the official ID cards (teacher, staff and student). Mirrors the website's
 * src/components/IDCardPhoto.tsx and the text sizes of src/components/TeacherOfficialIDCard.tsx.
 */

const CLOUDINARY_UPLOAD = "/image/upload/";

/**
 * The card's photo window is 320 × 250 (32:25). Photos are uploaded in any shape, and a plain top-anchored crop cuts
 * the face off when a photo has space above the head. For Cloudinary photos, ask Cloudinary for a 640 × 500 crop
 * centred on the detected face (centre crop when no face is found). Other addresses are returned unchanged.
 */
export function idCardPhotoUrl(url: string): string {
  const at = url.indexOf(CLOUDINARY_UPLOAD);
  if (!url.startsWith("https://res.cloudinary.com/") || at === -1) return url;
  const head = url.slice(0, at + CLOUDINARY_UPLOAD.length);
  return `${head}c_fill,g_face,w_640,h_500,q_auto/${url.slice(head.length)}`;
}

/**
 * The address to print in a PDF: the face-centred crop when it loads, else the original photo (e.g. when the
 * Cloudinary account allows only pre-approved transformations). A PDF page cannot swap the picture afterwards.
 */
export async function printablePhotoUrl(url: string): Promise<string> {
  const cropped = idCardPhotoUrl(url);
  if (!url || cropped === url) return url;
  try {
    return (await Image.prefetch(cropped)) ? cropped : url;
  } catch {
    return url;
  }
}

/** Where the name and details of the teacher / staff card sit on its 320 × 520 drawing */
export const CARD_TEXT_TOP = 272;
export const CARD_TEXT_BOTTOM = 70;
export const CARD_TEXT_PADDING = 20;
export const CARD_ACCENT_COLOR = "#fbbf24";
export const CARD_DESIGNATION_COLOR = "#fef3c7";

/**
 * Text sizes of the teacher / staff card. Shorter names get bigger type; long names step down and may wrap. The full
 * designation is always shown: long titles get smaller, tighter type and wrap instead of being cut off with "...".
 * `designationSpacing` is a share of the font size (em).
 */
export function idCardTextSizes(fullName: string, designation: string): { nameSize: number; designationSize: number; designationSpacing: number } {
  return {
    nameSize: fullName.length > 24 ? 15 : fullName.length > 17 ? 18 : 22,
    designationSize: designation.length > 36 ? 10.5 : designation.length > 24 ? 11 : 12,
    designationSpacing: designation.length > 36 ? 0.12 : designation.length > 24 ? 0.15 : 0.2,
  };
}

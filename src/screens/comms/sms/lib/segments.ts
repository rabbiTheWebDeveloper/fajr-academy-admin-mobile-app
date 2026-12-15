// Mirrors the website's src/lib/sms/segments.ts, copied unchanged so the app counts and validates exactly as the server does.
/**
 * SMS length maths. A single SMS holds 160 GSM-7 characters or 70 UCS-2 characters
 * (any Bangla, emoji or other non-GSM character switches the whole message to UCS-2).
 * Longer messages are split into parts of 153 (GSM-7) or 67 (UCS-2) characters.
 */

const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\u001BÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?" +
  "¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXTENDED = "^{}\\[~]|€\f";

const BASIC_SET = new Set(Array.from(GSM_BASIC));
const EXTENDED_SET = new Set(Array.from(GSM_EXTENDED));

export type SmsEncoding = "GSM-7" | "UCS-2";

export interface SegmentInfo {
  encoding: SmsEncoding;
  /** Length in encoding units (GSM extended characters count as 2). */
  units: number;
  segments: number;
  perSegment: number;
  /** Units left before another part is needed. */
  remaining: number;
}

export const MAX_SEGMENTS = 10;
export const MAX_MESSAGE_CHARS = 1000;

export function segmentInfo(text: string): SegmentInfo {
  const chars = Array.from(text ?? "");
  let gsm = true;
  let units = 0;
  for (const ch of chars) {
    if (BASIC_SET.has(ch)) units += 1;
    else if (EXTENDED_SET.has(ch)) units += 2;
    else {
      gsm = false;
      break;
    }
  }

  if (!gsm) {
    // UCS-2 counts UTF-16 code units, so emoji take two.
    units = (text ?? "").length;
    const perSegment = units <= 70 ? 70 : 67;
    const segments = units === 0 ? 0 : Math.ceil(units / perSegment);
    return { encoding: "UCS-2", units, segments, perSegment, remaining: segments * perSegment - units };
  }

  const perSegment = units <= 160 ? 160 : 153;
  const segments = units === 0 ? 0 : Math.ceil(units / perSegment);
  return { encoding: "GSM-7", units, segments, perSegment, remaining: segments * perSegment - units };
}

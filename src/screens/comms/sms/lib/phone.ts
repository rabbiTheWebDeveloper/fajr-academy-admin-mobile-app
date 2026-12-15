// Mirrors the website's src/lib/sms/phone.ts, copied unchanged so the app counts and validates exactly as the server does.
/**
 * Phone number parsing for the Bulk SMS module.
 * Shared by the admin UI (live validation) and the API (authoritative validation).
 *
 * Bangladeshi mobiles are normalised to the 11-digit local form (01XXXXXXXXX), which every
 * BD SIM can send to. Other countries are accepted only when written in international
 * form with a leading "+", and are flagged so the UI can warn about international rates.
 */

export type ParsedPhone =
  | { ok: true; number: string; international: boolean }
  | { ok: false; reason: string };

const BD_LOCAL = /^01[3-9]\d{8}$/;

export function parsePhone(raw: string | null | undefined): ParsedPhone {
  const input = String(raw ?? "").trim();
  if (!input) return { ok: false, reason: "Empty number" };

  const hasPlus = input.startsWith("+");
  const digits = input.replace(/\D/g, "");

  // Bangladesh: 01XXXXXXXXX, 1XXXXXXXXX, 8801XXXXXXXXX, 008801XXXXXXXXX, +8801XXXXXXXXX
  let local: string | null = null;
  if (BD_LOCAL.test(digits)) local = digits;
  else if (/^1[3-9]\d{8}$/.test(digits) && !hasPlus) local = `0${digits}`;
  else if (/^8801[3-9]\d{8}$/.test(digits)) local = digits.slice(2);
  else if (/^008801[3-9]\d{8}$/.test(digits)) local = digits.slice(4);
  if (local) return { ok: true, number: local, international: false };

  if (digits.startsWith("880")) return { ok: false, reason: "Not a valid Bangladeshi mobile number" };

  if (hasPlus && digits.length >= 8 && digits.length <= 15) {
    return { ok: true, number: `+${digits}`, international: true };
  }
  if (digits.length < 10) return { ok: false, reason: "Too short" };
  return { ok: false, reason: "Use 01XXXXXXXXX, or +country code for numbers outside Bangladesh" };
}

export interface ParsedListEntry {
  raw: string;
  number: string;
  name: string;
  international: boolean;
}

export interface ParsedList {
  valid: ParsedListEntry[];
  invalid: { raw: string; reason: string }[];
  duplicates: number;
}

/**
 * Parses a pasted list of numbers. Entries are separated by new lines, commas or semicolons.
 * Text after the number is used as the recipient's name for {name}, e.g. "01712345678 Rahim".
 */
export function parseNumberList(text: string): ParsedList {
  const result: ParsedList = { valid: [], invalid: [], duplicates: 0 };
  const seen = new Set<string>();

  for (const token of String(text ?? "").split(/[\n,;]+/)) {
    const raw = token.trim();
    if (!raw) continue;
    // Number (digits, spaces, dashes, brackets), then an optional name that starts with a letter.
    const match = raw.match(/^(\+?[\d\s\-().]{8,24}?)\s*(?:[-–:|]\s*)?([^\d+\s\-–:|].*)?$/);
    const numberPart = match ? match[1] : raw;
    const name = (match?.[2] ?? "").trim().slice(0, 60);
    const parsed = parsePhone(numberPart);
    if (!parsed.ok) {
      result.invalid.push({ raw, reason: parsed.reason });
      continue;
    }
    if (seen.has(parsed.number)) {
      result.duplicates += 1;
      continue;
    }
    seen.add(parsed.number);
    result.valid.push({ raw, number: parsed.number, name, international: parsed.international });
  }
  return result;
}

/** Fills {name} and tidies the punctuation left behind when the name is empty. */
export function personalize(template: string, name: string): string {
  const filled = template.replace(/\{name\}/gi, name.trim());
  if (name.trim()) return filled;
  return filled
    .replace(/[ \t]+([,.!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[ \t]+/gm, "");
}

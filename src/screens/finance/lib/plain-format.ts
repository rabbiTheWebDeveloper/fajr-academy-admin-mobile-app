import { MONTH_NAMES, MONTH_SHORT, academyClock } from "@/lib/format";

/**
 * Number and date wording that the website takes from the browser's Intl (toLocaleString, toLocaleDateString,
 * Date.parse of "November 2026"). It is written out by hand here so every phone prints exactly what the
 * website prints, whatever locale data the phone has, and reads dates on the academy's (Dhaka) clock.
 */

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 1234567.5 -> "12,34,567.5": lakh grouping with up to `maxDecimals` decimals, as toLocaleString("en-IN") gives. The sign is left to the caller. */
export function groupIndian(value: number, maxDecimals = 2): string {
  const fixed = Math.abs(Number.isFinite(value) ? value : 0).toFixed(maxDecimals);
  const [whole, rawFraction = ""] = fixed.split(".");
  const fraction = rawFraction.replace(/0+$/, "");
  const head = whole.slice(0, -3);
  const tail = whole.slice(-3);
  const grouped = head ? `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${tail}` : tail;
  return fraction ? `${grouped}.${fraction}` : grouped;
}

/** 1234567.5 -> "1,234,567.5": thousands grouping with up to 3 decimals, as Number#toLocaleString("en-US") gives (sign kept) */
export function groupWestern(value: number): string {
  const n = Number.isFinite(value) ? value : 0;
  const [whole, rawFraction = ""] = Math.abs(n).toFixed(3).split(".");
  const fraction = rawFraction.replace(/0+$/, "");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${n < 0 ? "-" : ""}${grouped}${fraction ? `.${fraction}` : ""}`;
}

/** 12345 -> "12,345": a count with lakh grouping (count.toLocaleString("en-IN") on the website) */
export const formatCount = (count: number) => `${count < 0 ? "-" : ""}${groupIndian(count, 0)}`;

/** "November 2026" or "Nov 2026" -> "2026-11"; null when the text is not a month */
export function monthKeyFromName(text: string): string | null {
  const match = /^\s*([A-Za-z]{3,9})\.?,?\s+(\d{4})\s*$/.exec(text);
  if (!match) return null;
  const word = match[1].toLowerCase();
  const index = MONTH_NAMES.findIndex((name) => name.toLowerCase().startsWith(word));
  return index < 0 ? null : `${match[2]}-${pad2(index + 1)}`;
}

/** The academy's wall clock of an instant, split into the parts the labels below need */
function clockParts(at: Date | string | number) {
  const d = academyClock(at instanceof Date ? at : new Date(at));
  const hours24 = d.getUTCHours();
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth(),
    day: d.getUTCDate(),
    hours12: hours24 % 12 === 0 ? 12 : hours24 % 12,
    minutes: d.getUTCMinutes(),
    meridiem: hours24 < 12 ? "AM" : "PM",
  };
}

/** "09:15 AM" */
export function clock2Digit(at: Date | string | number): string {
  const p = clockParts(at);
  return `${pad2(p.hours12)}:${pad2(p.minutes)} ${p.meridiem}`;
}

/** "November 8, 2026" */
export function longDayLabel(at: Date | string | number): string {
  const p = clockParts(at);
  return `${MONTH_NAMES[p.month]} ${p.day}, ${p.year}`;
}

/** "Nov 08, 2026, 03:45 PM" */
export function stampLabel(at: Date | string | number): string {
  const p = clockParts(at);
  return `${MONTH_SHORT[p.month]} ${pad2(p.day)}, ${p.year}, ${clock2Digit(at)}`;
}

/** "08 Nov 2026" */
export function dayMonthYear2Digit(at: Date | string | number): string {
  const p = clockParts(at);
  return `${pad2(p.day)} ${MONTH_SHORT[p.month]} ${p.year}`;
}

/** "08/11/2026" */
export function slashDate(at: Date | string | number): string {
  const p = clockParts(at);
  return `${pad2(p.day)}/${pad2(p.month + 1)}/${p.year}`;
}

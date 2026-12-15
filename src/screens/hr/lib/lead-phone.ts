// Mirrors the part of the website's src/lib/lead-phone.ts that the E-Application form uses (leadPhoneKey and
// MIN_PHONE_DIGITS), unchanged, so the app judges a mobile number exactly as the server does.
//
// The same person's number is written many ways (01712345678, 8801712345678, +880 1712-345678), so numbers are
// compared by a canonical key of digits.

/** 01712345678: local form with the trunk 0 */
const BD_LOCAL = /^01[3-9]\d{8}$/;
/** 1712345678: typed without the 0 */
const BD_BARE = /^1[3-9]\d{8}$/;
/** 88001712345678: country code followed by the trunk 0 as well */
const BD_DOUBLE_ZERO = /^8800(1[3-9]\d{8})$/;

/** Anything shorter is not a phone number. */
export const MIN_PHONE_DIGITS = 6;

/** The canonical digits for a phone number, or "" when it has no digits. */
export function leadPhoneKey(raw: unknown): string {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) digits = digits.slice(2); // 00 = international call prefix

  const doubleZero = BD_DOUBLE_ZERO.exec(digits);
  if (doubleZero) return `880${doubleZero[1]}`;
  if (BD_LOCAL.test(digits)) return `880${digits.slice(1)}`;
  if (BD_BARE.test(digits)) return `880${digits}`;
  return digits;
}

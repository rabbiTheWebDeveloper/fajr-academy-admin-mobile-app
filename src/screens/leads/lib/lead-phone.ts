// Copied unchanged from the website's src/lib/lead-phone.ts: the server decides "same lead" with this key.
// Decides when two phone numbers are "the same lead". The same person's number is written many ways
// (01712345678, 8801712345678, +880 1712-345678), so numbers are compared by a canonical key of digits.
//
// Bangladeshi mobiles (the bulk of the leads) are folded to the international form, so every way of writing
// one matches. Any other country is compared by its full international digits, which is what the phone input
// produces. Two different numbers never share a key, so a genuinely new lead is never refused.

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

/**
 * The strings an older lead could have stored this number as, for finding leads saved before they carried a
 * key. An exact `$in` match, so it uses the existing clientNumber index. Numbers saved with spaces or dashes
 * are not covered; those need the backfill script.
 */
export function phoneLookupVariants(raw: unknown): string[] {
  const trimmed = String(raw ?? "").trim();
  const key = leadPhoneKey(raw);
  if (!key) return [];

  const variants = new Set<string>([trimmed, trimmed.replace(/\D/g, ""), key, `+${key}`]);
  if (key.startsWith("880") && key.length === 13) {
    const national = key.slice(3);
    variants.add(`0${national}`);
    variants.add(national);
    variants.add(`00${key}`);
    variants.add(`+880${national}`);
    variants.add(`+8800${national}`);
  }
  variants.delete("");
  return [...variants];
}

/** True when two numbers are the same phone number. */
export const isSamePhone = (a: unknown, b: unknown) => {
  const keyA = leadPhoneKey(a);
  return keyA !== "" && keyA === leadPhoneKey(b);
};

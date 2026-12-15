/**
 * Phone numbers for the student forms. The website uses react-phone-number-input (libphonenumber), which the app
 * does not have, so this keeps the same storage format (international "+8801712345678") with a smaller country
 * table and a simpler validity rule. Like libphonenumber it ignores spaces, dashes, dots and brackets
 * ("+880 1712-345678" is fine). Bangladesh numbers are checked closely: mobiles (+880 1[3-9] and 8 digits) and
 * land lines (+880, an area code starting 2-9, 6 to 10 digits in all, libphonenumber's BD fixed-line lengths).
 * Other countries are checked by the international length only (8 to 15 digits), as the app has no per-country
 * numbering plans.
 */

export interface Country {
  code: string;
  name: string;
  dial: string;
}

/** Bangladesh first (the website's default country), then the countries students most often call from */
export const COUNTRIES: Country[] = [
  { code: "BD", name: "Bangladesh", dial: "880" },
  { code: "US", name: "United States", dial: "1" },
  { code: "CA", name: "Canada", dial: "1" },
  { code: "GB", name: "United Kingdom", dial: "44" },
  { code: "AU", name: "Australia", dial: "61" },
  { code: "NZ", name: "New Zealand", dial: "64" },
  { code: "IN", name: "India", dial: "91" },
  { code: "PK", name: "Pakistan", dial: "92" },
  { code: "NP", name: "Nepal", dial: "977" },
  { code: "LK", name: "Sri Lanka", dial: "94" },
  { code: "MV", name: "Maldives", dial: "960" },
  { code: "AE", name: "United Arab Emirates", dial: "971" },
  { code: "SA", name: "Saudi Arabia", dial: "966" },
  { code: "QA", name: "Qatar", dial: "974" },
  { code: "KW", name: "Kuwait", dial: "965" },
  { code: "OM", name: "Oman", dial: "968" },
  { code: "BH", name: "Bahrain", dial: "973" },
  { code: "JO", name: "Jordan", dial: "962" },
  { code: "IQ", name: "Iraq", dial: "964" },
  { code: "LB", name: "Lebanon", dial: "961" },
  { code: "EG", name: "Egypt", dial: "20" },
  { code: "MA", name: "Morocco", dial: "212" },
  { code: "TR", name: "Turkey", dial: "90" },
  { code: "MY", name: "Malaysia", dial: "60" },
  { code: "SG", name: "Singapore", dial: "65" },
  { code: "BN", name: "Brunei", dial: "673" },
  { code: "ID", name: "Indonesia", dial: "62" },
  { code: "TH", name: "Thailand", dial: "66" },
  { code: "PH", name: "Philippines", dial: "63" },
  { code: "HK", name: "Hong Kong", dial: "852" },
  { code: "CN", name: "China", dial: "86" },
  { code: "JP", name: "Japan", dial: "81" },
  { code: "KR", name: "South Korea", dial: "82" },
  { code: "IT", name: "Italy", dial: "39" },
  { code: "DE", name: "Germany", dial: "49" },
  { code: "FR", name: "France", dial: "33" },
  { code: "ES", name: "Spain", dial: "34" },
  { code: "PT", name: "Portugal", dial: "351" },
  { code: "NL", name: "Netherlands", dial: "31" },
  { code: "BE", name: "Belgium", dial: "32" },
  { code: "IE", name: "Ireland", dial: "353" },
  { code: "CH", name: "Switzerland", dial: "41" },
  { code: "AT", name: "Austria", dial: "43" },
  { code: "SE", name: "Sweden", dial: "46" },
  { code: "NO", name: "Norway", dial: "47" },
  { code: "DK", name: "Denmark", dial: "45" },
  { code: "FI", name: "Finland", dial: "358" },
  { code: "PL", name: "Poland", dial: "48" },
  { code: "GR", name: "Greece", dial: "30" },
  { code: "RU", name: "Russia", dial: "7" },
  { code: "ZA", name: "South Africa", dial: "27" },
  { code: "NG", name: "Nigeria", dial: "234" },
  { code: "KE", name: "Kenya", dial: "254" },
];

export const DEFAULT_COUNTRY = "BD";

/** "BD" -> "🇧🇩" */
export function flagOf(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return "🌐";
  return String.fromCodePoint(...code.split("").map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export function countryByCode(code: string): Country {
  return COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];
}

/** The country of an international number (longest matching dial code), or the fallback */
export function countryOfPhone(value: string | null | undefined, fallback = DEFAULT_COUNTRY): string {
  const digits = (value || "").trim();
  if (!digits.startsWith("+")) {
    // A local Bangladeshi number ("01712345678")
    return fallback;
  }
  const bare = digits.slice(1).replace(/\D/g, "");
  let best: Country | null = null;
  for (const country of COUNTRIES) {
    if (bare.startsWith(country.dial) && (!best || country.dial.length > best.dial.length)) best = country;
  }
  return best?.code ?? fallback;
}

/** Whether a number is a valid international number (the website's isValidPhoneNumber, simplified) */
export function isValidPhoneNumber(value?: string): boolean {
  // Separators people (and older records) put in a number do not count
  const text = (value || "").trim().replace(/[\s\-.()]/g, "");
  if (!/^\+\d+$/.test(text)) return false;
  if (text.startsWith("+880")) {
    const national = text.slice(4);
    return /^1[3-9]\d{8}$/.test(national) || /^[2-9]\d{5,9}$/.test(national);
  }
  const digits = text.length - 1;
  return digits >= 8 && digits <= 15;
}

/** Digits a person can dial: "+880 1712-345678" -> "+8801712345678" */
export function dialable(phone: string): string {
  return phone.replace(/[^\d+]/g, "");
}

/** The number for a wa.me link: international digits, local Bangladeshi numbers given the 88 prefix */
export function whatsappDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (/^01[3-9]\d{8}$/.test(digits)) return `88${digits}`;
  return digits;
}

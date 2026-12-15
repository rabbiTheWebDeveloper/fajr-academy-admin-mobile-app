// Country calling codes for the phone number field and the flag beside a lead's number.
// The website gets these from the react-phone-number-input package; the app carries the plain ITU list.
import { leadPhoneKey } from "@/screens/leads/lib/lead-phone";

export interface Country {
  /** ISO 3166 two-letter code */
  iso: string;
  name: string;
  /** Calling code without the "+" */
  dial: string;
}

const LIST: [iso: string, name: string, dial: string][] = [
  ["AF", "Afghanistan", "93"], ["AL", "Albania", "355"], ["DZ", "Algeria", "213"], ["AS", "American Samoa", "1"],
  ["AD", "Andorra", "376"], ["AO", "Angola", "244"], ["AI", "Anguilla", "1"], ["AG", "Antigua and Barbuda", "1"],
  ["AR", "Argentina", "54"], ["AM", "Armenia", "374"], ["AW", "Aruba", "297"], ["AU", "Australia", "61"],
  ["AT", "Austria", "43"], ["AZ", "Azerbaijan", "994"], ["BS", "Bahamas", "1"], ["BH", "Bahrain", "973"],
  ["BD", "Bangladesh", "880"], ["BB", "Barbados", "1"], ["BY", "Belarus", "375"], ["BE", "Belgium", "32"],
  ["BZ", "Belize", "501"], ["BJ", "Benin", "229"], ["BM", "Bermuda", "1"], ["BT", "Bhutan", "975"],
  ["BO", "Bolivia", "591"], ["BA", "Bosnia and Herzegovina", "387"], ["BW", "Botswana", "267"], ["BR", "Brazil", "55"],
  ["IO", "British Indian Ocean Territory", "246"], ["VG", "British Virgin Islands", "1"], ["BN", "Brunei", "673"], ["BG", "Bulgaria", "359"],
  ["BF", "Burkina Faso", "226"], ["BI", "Burundi", "257"], ["KH", "Cambodia", "855"], ["CM", "Cameroon", "237"],
  ["CA", "Canada", "1"], ["CV", "Cape Verde", "238"], ["KY", "Cayman Islands", "1"], ["CF", "Central African Republic", "236"],
  ["TD", "Chad", "235"], ["CL", "Chile", "56"], ["CN", "China", "86"], ["CO", "Colombia", "57"],
  ["KM", "Comoros", "269"], ["CG", "Congo (Brazzaville)", "242"], ["CD", "Congo (Kinshasa)", "243"], ["CK", "Cook Islands", "682"],
  ["CR", "Costa Rica", "506"], ["CI", "Côte d'Ivoire", "225"], ["HR", "Croatia", "385"], ["CU", "Cuba", "53"],
  ["CW", "Curaçao", "599"], ["CY", "Cyprus", "357"], ["CZ", "Czechia", "420"], ["DK", "Denmark", "45"],
  ["DJ", "Djibouti", "253"], ["DM", "Dominica", "1"], ["DO", "Dominican Republic", "1"], ["EC", "Ecuador", "593"],
  ["EG", "Egypt", "20"], ["SV", "El Salvador", "503"], ["GQ", "Equatorial Guinea", "240"], ["ER", "Eritrea", "291"],
  ["EE", "Estonia", "372"], ["SZ", "Eswatini", "268"], ["ET", "Ethiopia", "251"], ["FK", "Falkland Islands", "500"],
  ["FO", "Faroe Islands", "298"], ["FJ", "Fiji", "679"], ["FI", "Finland", "358"], ["FR", "France", "33"],
  ["GF", "French Guiana", "594"], ["PF", "French Polynesia", "689"], ["GA", "Gabon", "241"], ["GM", "Gambia", "220"],
  ["GE", "Georgia", "995"], ["DE", "Germany", "49"], ["GH", "Ghana", "233"], ["GI", "Gibraltar", "350"],
  ["GR", "Greece", "30"], ["GL", "Greenland", "299"], ["GD", "Grenada", "1"], ["GP", "Guadeloupe", "590"],
  ["GU", "Guam", "1"], ["GT", "Guatemala", "502"], ["GG", "Guernsey", "44"], ["GN", "Guinea", "224"],
  ["GW", "Guinea-Bissau", "245"], ["GY", "Guyana", "592"], ["HT", "Haiti", "509"], ["HN", "Honduras", "504"],
  ["HK", "Hong Kong", "852"], ["HU", "Hungary", "36"], ["IS", "Iceland", "354"], ["IN", "India", "91"],
  ["ID", "Indonesia", "62"], ["IR", "Iran", "98"], ["IQ", "Iraq", "964"], ["IE", "Ireland", "353"],
  ["IM", "Isle of Man", "44"], ["IL", "Israel", "972"], ["IT", "Italy", "39"], ["JM", "Jamaica", "1"],
  ["JP", "Japan", "81"], ["JE", "Jersey", "44"], ["JO", "Jordan", "962"], ["KZ", "Kazakhstan", "7"],
  ["KE", "Kenya", "254"], ["KI", "Kiribati", "686"], ["XK", "Kosovo", "383"], ["KW", "Kuwait", "965"],
  ["KG", "Kyrgyzstan", "996"], ["LA", "Laos", "856"], ["LV", "Latvia", "371"], ["LB", "Lebanon", "961"],
  ["LS", "Lesotho", "266"], ["LR", "Liberia", "231"], ["LY", "Libya", "218"], ["LI", "Liechtenstein", "423"],
  ["LT", "Lithuania", "370"], ["LU", "Luxembourg", "352"], ["MO", "Macao", "853"], ["MG", "Madagascar", "261"],
  ["MW", "Malawi", "265"], ["MY", "Malaysia", "60"], ["MV", "Maldives", "960"], ["ML", "Mali", "223"],
  ["MT", "Malta", "356"], ["MH", "Marshall Islands", "692"], ["MQ", "Martinique", "596"], ["MR", "Mauritania", "222"],
  ["MU", "Mauritius", "230"], ["YT", "Mayotte", "262"], ["MX", "Mexico", "52"], ["FM", "Micronesia", "691"],
  ["MD", "Moldova", "373"], ["MC", "Monaco", "377"], ["MN", "Mongolia", "976"], ["ME", "Montenegro", "382"],
  ["MS", "Montserrat", "1"], ["MA", "Morocco", "212"], ["MZ", "Mozambique", "258"], ["MM", "Myanmar", "95"],
  ["NA", "Namibia", "264"], ["NR", "Nauru", "674"], ["NP", "Nepal", "977"], ["NL", "Netherlands", "31"],
  ["NC", "New Caledonia", "687"], ["NZ", "New Zealand", "64"], ["NI", "Nicaragua", "505"], ["NE", "Niger", "227"],
  ["NG", "Nigeria", "234"], ["NU", "Niue", "683"], ["NF", "Norfolk Island", "672"], ["KP", "North Korea", "850"],
  ["MK", "North Macedonia", "389"], ["MP", "Northern Mariana Islands", "1"], ["NO", "Norway", "47"], ["OM", "Oman", "968"],
  ["PK", "Pakistan", "92"], ["PW", "Palau", "680"], ["PS", "Palestine", "970"], ["PA", "Panama", "507"],
  ["PG", "Papua New Guinea", "675"], ["PY", "Paraguay", "595"], ["PE", "Peru", "51"], ["PH", "Philippines", "63"],
  ["PL", "Poland", "48"], ["PT", "Portugal", "351"], ["PR", "Puerto Rico", "1"], ["QA", "Qatar", "974"],
  ["RE", "Réunion", "262"], ["RO", "Romania", "40"], ["RU", "Russia", "7"], ["RW", "Rwanda", "250"],
  ["KN", "Saint Kitts and Nevis", "1"], ["LC", "Saint Lucia", "1"], ["PM", "Saint Pierre and Miquelon", "508"], ["VC", "Saint Vincent and the Grenadines", "1"],
  ["WS", "Samoa", "685"], ["SM", "San Marino", "378"], ["ST", "São Tomé and Príncipe", "239"], ["SA", "Saudi Arabia", "966"],
  ["SN", "Senegal", "221"], ["RS", "Serbia", "381"], ["SC", "Seychelles", "248"], ["SL", "Sierra Leone", "232"],
  ["SG", "Singapore", "65"], ["SX", "Sint Maarten", "1"], ["SK", "Slovakia", "421"], ["SI", "Slovenia", "386"],
  ["SB", "Solomon Islands", "677"], ["SO", "Somalia", "252"], ["ZA", "South Africa", "27"], ["KR", "South Korea", "82"],
  ["SS", "South Sudan", "211"], ["ES", "Spain", "34"], ["LK", "Sri Lanka", "94"], ["SD", "Sudan", "249"],
  ["SR", "Suriname", "597"], ["SE", "Sweden", "46"], ["CH", "Switzerland", "41"], ["SY", "Syria", "963"],
  ["TW", "Taiwan", "886"], ["TJ", "Tajikistan", "992"], ["TZ", "Tanzania", "255"], ["TH", "Thailand", "66"],
  ["TL", "Timor-Leste", "670"], ["TG", "Togo", "228"], ["TK", "Tokelau", "690"], ["TO", "Tonga", "676"],
  ["TT", "Trinidad and Tobago", "1"], ["TN", "Tunisia", "216"], ["TR", "Türkiye", "90"], ["TM", "Turkmenistan", "993"],
  ["TC", "Turks and Caicos Islands", "1"], ["TV", "Tuvalu", "688"], ["UG", "Uganda", "256"], ["UA", "Ukraine", "380"],
  ["AE", "United Arab Emirates", "971"], ["GB", "United Kingdom", "44"], ["US", "United States", "1"], ["UY", "Uruguay", "598"],
  ["UZ", "Uzbekistan", "998"], ["VU", "Vanuatu", "678"], ["VA", "Vatican City", "39"], ["VE", "Venezuela", "58"],
  ["VN", "Vietnam", "84"], ["VI", "U.S. Virgin Islands", "1"], ["WF", "Wallis and Futuna", "681"], ["YE", "Yemen", "967"],
  ["ZM", "Zambia", "260"], ["ZW", "Zimbabwe", "263"],
];

export const COUNTRIES: Country[] = LIST.map(([iso, name, dial]) => ({ iso, name, dial }));
export const COUNTRY_BY_ISO = new Map(COUNTRIES.map((country) => [country.iso, country]));
export const DEFAULT_COUNTRY = "BD";

// Several countries share one calling code. These own the bare code; the others are told apart below.
const CODE_OWNERS: Record<string, string> = { "1": "US", "7": "RU", "44": "GB", "39": "IT", "262": "RE", "599": "CW", "212": "MA", "61": "AU", "47": "NO", "358": "FI", "590": "GP" };

// Longer prefixes that single out a country inside a shared calling code (North American area codes, Kazakhstan)
const PREFIX_OWNERS: Record<string, string> = {
  "76": "KZ", "77": "KZ",
  "1684": "AS", "1264": "AI", "1268": "AG", "1242": "BS", "1246": "BB", "1441": "BM", "1284": "VG", "1345": "KY",
  "1767": "DM", "1809": "DO", "1829": "DO", "1849": "DO", "1473": "GD", "1671": "GU", "1876": "JM", "1658": "JM",
  "1664": "MS", "1670": "MP", "1787": "PR", "1939": "PR", "1869": "KN", "1758": "LC", "1784": "VC", "1721": "SX",
  "1868": "TT", "1649": "TC", "1340": "VI",
};
const CANADA_AREA_CODES =
  "204 226 236 249 250 257 263 289 306 343 354 365 367 368 382 403 416 418 428 431 437 438 450 460 468 474 506 514 519 548 579 581 584 587 604 613 639 647 672 683 705 709 742 753 778 780 782 807 819 825 867 873 879 902 905 942";
for (const area of CANADA_AREA_CODES.split(" ")) PREFIX_OWNERS[`1${area}`] = "CA";

const DIAL_OWNERS = new Map<string, string>();
for (const country of COUNTRIES) {
  const owner = CODE_OWNERS[country.dial];
  if (!owner || owner === country.iso) DIAL_OWNERS.set(country.dial, country.iso);
}

/** The country an international number (digits only, no "+") belongs to, by its longest known prefix */
function countryOfDigits(digits: string): Country | null {
  for (let length = 4; length >= 1; length--) {
    const prefix = digits.slice(0, length);
    const iso = PREFIX_OWNERS[prefix] ?? DIAL_OWNERS.get(prefix);
    if (iso) return COUNTRY_BY_ISO.get(iso) ?? null;
  }
  return null;
}

const digitsOf = (text: string) => text.replace(/\D/g, "");
const isInternational = (text: string) => /^\s*(\+|00)/.test(text);
const internationalDigits = (text: string) => {
  const digits = digitsOf(text);
  return /^\s*00/.test(text) ? digits.slice(2) : digits;
};
/** The lead key of a Bangladeshi mobile, however it was written (01712…, 1712…, 8801712…) */
const isBdMobileKey = (key: string) => /^8801[3-9]\d{8}$/.test(key);

/**
 * The country of a number saved without "+" or "00". A Bangladeshi mobile is told by its key; any other number
 * of 11 or more digits that does not start with a trunk 0 is read as a full international number.
 */
function countryOfBareNumber(number: string): Country | null {
  if (isBdMobileKey(leadPhoneKey(number))) return COUNTRY_BY_ISO.get("BD") ?? null;
  const digits = digitsOf(number);
  return digits.length >= 11 && !digits.startsWith("0") ? countryOfDigits(digits) : null;
}

/** 🇧🇩 for "BD": the two regional-indicator letters phones draw as a flag */
export function flagEmoji(iso: string): string {
  if (!/^[A-Z]{2}$/.test(iso)) return "";
  return String.fromCodePoint(...[...iso].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}

/**
 * The country a stored lead number belongs to, for the flag in the list. Numbers saved without a country code
 * fall back to the lead's own country text, then to Bangladesh (where most leads are). Returns null when the
 * lead names a country the list does not know.
 */
export function countryForLead(number: string, countryText?: string): Country | null {
  if (isInternational(number)) {
    const found = countryOfDigits(internationalDigits(number));
    if (found) return found;
  } else {
    const found = countryOfBareNumber(number);
    if (found) return found;
  }
  const text = (countryText || "").trim().toLowerCase();
  if (!text) return COUNTRY_BY_ISO.get(DEFAULT_COUNTRY) ?? null;
  return COUNTRIES.find((country) => country.name.toLowerCase() === text || country.iso.toLowerCase() === text) ?? null;
}

/**
 * Splits a stored number into the country picker's choice and the rest, for the phone field. Older leads were
 * saved without "+": those are read as the list's flag reads them. When the country cannot be told, `iso` is ""
 * and the number is kept exactly as stored, so editing it never puts +880 in front of a foreign number.
 */
export function parsePhone(value: string): { iso: string; national: string } {
  const trimmed = value.trim();
  if (!digitsOf(trimmed)) return { iso: DEFAULT_COUNTRY, national: trimmed };
  if (isInternational(trimmed)) {
    const digits = internationalDigits(trimmed);
    const country = countryOfDigits(digits);
    return country ? { iso: country.iso, national: digits.slice(country.dial.length) } : { iso: "", national: trimmed };
  }
  const country = countryOfBareNumber(trimmed);
  if (!country) return { iso: "", national: trimmed };
  // A Bangladeshi mobile is shown as stored; it folds to the same +880 number whichever way it is written.
  // Any other bare number that starts with 880 (a landline, a mistyped mobile) is split after the code like
  // every other country, or editing it would put a second 880 in front.
  if (country.iso === "BD" && isBdMobileKey(leadPhoneKey(trimmed))) return { iso: "BD", national: trimmed };
  return { iso: country.iso, national: digitsOf(trimmed).slice(country.dial.length) };
}

/** The country a typed "+…" number points at, or null while it cannot be told */
export function countryOfTyped(text: string): string | null {
  return isInternational(text) ? (countryOfDigits(internationalDigits(text))?.iso ?? null) : null;
}

// Countries whose numbers are dialled in full from abroad, leading zero included
const KEEPS_LEADING_ZERO = new Set(["IT", "VA", "CI", "CG", "BJ"]);

/** Drops the prefix people dial inside the country ("0" almost everywhere) before the calling code is added */
function stripTrunkPrefix(iso: string, digits: string): string {
  if (KEEPS_LEADING_ZERO.has(iso)) return digits;
  if (iso === "RU" || iso === "KZ") return digits.length === 11 && digits.startsWith("8") ? digits.slice(1) : digits;
  if (iso === "HU") return digits.startsWith("06") ? digits.slice(2) : digits;
  return digits.startsWith("0") ? digits.slice(1) : digits;
}

/**
 * The full international number ("+8801712345678") for what was typed beside the chosen country, as the
 * website's phone input reports it. Returns "" when nothing was typed. With no country chosen (`iso` "", an
 * older number whose country is unknown) only a "+…" number or a Bangladeshi mobile can be completed; anything
 * else is reported as typed until a country is picked.
 */
export function composePhone(iso: string, typed: string): string {
  const digits = digitsOf(typed);
  if (!digits) return "";
  if (isInternational(typed)) return `+${internationalDigits(typed)}`;
  if (iso === "BD" || !iso) {
    // Every way of writing a Bangladeshi mobile folds to the same number
    const key = leadPhoneKey(digits);
    if (isBdMobileKey(key)) return `+${key}`;
    if (!iso) return typed.trim();
  }
  const dial = COUNTRY_BY_ISO.get(iso)?.dial ?? "";
  return `+${dial}${stripTrunkPrefix(iso, digits)}`;
}

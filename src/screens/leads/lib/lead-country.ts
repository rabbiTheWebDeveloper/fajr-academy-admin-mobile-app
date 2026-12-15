// The website's src/lib/lead-country.ts, for the app's filters: a lead's country as a two-letter code. The website
// builds its name list from react-phone-number-input; the app uses its own country list (countries.ts).
import { COUNTRIES, COUNTRY_BY_ISO } from "@/screens/leads/lib/countries";

/** In the country filter this stands for leads whose country is not known at all */
export const UNKNOWN_COUNTRY = "__none__";

/** Everyday names people type that are not the official English name */
const ALIASES: Record<string, string> = {
  uk: "GB",
  "u.k.": "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  "northern ireland": "GB",
  britain: "GB",
  "great britain": "GB",
  "united kingdom": "GB",
  usa: "US",
  "u.s.a.": "US",
  "u.s.": "US",
  america: "US",
  "united states of america": "US",
  uae: "AE",
  "u.a.e.": "AE",
  emirates: "AE",
  dubai: "AE",
  ksa: "SA",
  saudi: "SA",
  "saudi arabia": "SA",
  korea: "KR",
  "south korea": "KR",
  russia: "RU",
  "bangla desh": "BD",
};

let byName: Map<string, string> | null = null;
const nameMap = () => {
  if (!byName) byName = new Map(COUNTRIES.map((country) => [country.name.toLowerCase(), country.iso]));
  return byName;
};

/** The code for a typed country ("Bangladesh", "bd", "UK"), or null when it does not name a country */
export function countryCodeFromText(text: unknown): string | null {
  const value = String(text ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!value) return null;
  if (value.length === 2 && COUNTRY_BY_ISO.has(value.toUpperCase())) return value.toUpperCase();
  return ALIASES[value] ?? nameMap().get(value) ?? null;
}

/** "Bangladesh" for "BD"; "Unknown" for the no-country entry */
export function countryName(code: string): string {
  if (code === UNKNOWN_COUNTRY) return "Unknown";
  return COUNTRY_BY_ISO.get(code)?.name ?? code;
}

/** A value from the country filter as a code: older saved filters hold names ("Bangladesh") */
export function filterValueToCode(value: string): string {
  if (value === UNKNOWN_COUNTRY) return value;
  if (value.length === 2 && COUNTRY_BY_ISO.has(value.toUpperCase())) return value.toUpperCase();
  return countryCodeFromText(value) ?? value;
}

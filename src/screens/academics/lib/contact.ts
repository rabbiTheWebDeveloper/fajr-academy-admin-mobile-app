/**
 * A phone number as WhatsApp wants it (country code, digits only). Student phones are stored in mixed forms
 * (01…, 8801…, +8801…), and wa.me cannot open a chat for a local "01…" number, so it gets the 88 prefix.
 * Anything else is passed through as digits. Same rule as src/screens/teacher-ops/lib/contact.ts.
 */
export function whatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("01")) return `88${digits}`;
  return digits;
}

/**
 * A phone number as WhatsApp wants it (country code, digits only). Teachers' numbers are stored the
 * Bangladeshi way ("01712…" or "+8801712…"), so a local number gets 88 in front.
 */
export function whatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) return digits.slice(2);
  if (/^01\d{9}$/.test(digits)) return `88${digits}`;
  if (/^1\d{9}$/.test(digits)) return `880${digits}`;
  return digits;
}

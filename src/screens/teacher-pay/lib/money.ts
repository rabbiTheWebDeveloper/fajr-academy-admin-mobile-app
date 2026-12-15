/**
 * Small formatting helpers for the teacher-pay screens.
 * On screen, money goes through formatMoney ("৳30,000"). The exported salary sheets keep the website's own
 * text, which those pages build with Intl.NumberFormat("en-US", { style: "currency", currency: "BDT" }).
 */
import { formatNumber } from "@/lib/format";

/** 30000 -> "BDT 30,000.00": the amount text of the website's salary PDFs */
export function formatBdt(amount: number | null | undefined): string {
  const n = Number(amount);
  const safe = Number.isFinite(n) ? n : 0;
  const [whole, fraction] = Math.abs(safe).toFixed(2).split(".");
  return `${safe < 0 ? "-" : ""}BDT ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction}`;
}

/** 30000 -> "30,000": the website's bare toLocaleString() figures (payment-info sheet) */
export function formatPlain(amount: number | null | undefined): string {
  return amount ? formatNumber(amount, 3) : "0";
}

/**
 * A teacher's phone number as WhatsApp wants it (country code, digits only).
 * Local Bangladeshi numbers ("017…") get the 88 prefix; anything else is passed through as digits.
 */
export function whatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("01")) return `88${digits}`;
  return digits;
}

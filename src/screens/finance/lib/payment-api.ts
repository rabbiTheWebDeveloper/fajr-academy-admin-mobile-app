// Saving a change to one payment (PUT /api/payments/{id}) without letting a hidden photo reach the screen.
//
// The website's GET /api/payments and GET /api/payments/{id} pass their answer through the female-photos rule
// (photoSafe), but its PUT returns the freshly populated payment as it is (api/payments/[id]/route.js: `payment:
// populatedPayment`). That reply carries the student's photo, their teacher's photo and the office accounts' photos
// unfiltered, and it has no gender to apply the rule here. So whenever the app shows the saved payment again (the
// details sheet), it reads the payment back through GET, which applies the rule for the person signed in.
import { api } from "@/api/client";
import type { Payment } from "@/screens/finance/lib/finance-shared";

interface PaymentReply {
  success?: boolean;
  payment?: Payment;
  message?: string;
}

/** Empties every photo field anywhere in a value (names and initials stay), like the website rule does for a hidden photo */
function withoutPhotos<V>(value: V): V {
  if (Array.isArray(value)) return value.map(withoutPhotos) as V;
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, child]) => [key, /avatar/i.test(key) && typeof child === "string" ? "" : withoutPhotos(child)])
  ) as V;
}

/** The PUT itself; throws with the server's own message when it refuses. Its payment must not be shown as it is. */
async function put(id: string, body: Record<string, unknown>, fallbackMessage: string): Promise<Payment | undefined> {
  const data = await api.put<PaymentReply>(`/api/payments/${id}`, body);
  if (!data?.success) throw new Error(data?.message || fallbackMessage);
  return data.payment;
}

/** Saves a change when nothing of the reply is shown (the list is reloaded instead) */
export async function savePaymentChange(id: string, body: Record<string, unknown>, fallbackMessage: string): Promise<void> {
  await put(id, body, fallbackMessage);
}

/**
 * Saves a change and returns the payment ready to show: read back through GET /api/payments/{id}, which applies the
 * female-photos rule. When that read fails the change is still saved, so the PUT reply is used with every photo emptied.
 * Undefined only when neither answer carried the payment.
 */
export async function updatePayment(id: string, body: Record<string, unknown>, fallbackMessage: string): Promise<Payment | undefined> {
  const reply = await put(id, body, fallbackMessage);
  try {
    const data = await api.get<PaymentReply>(`/api/payments/${id}`);
    if (data?.success && data.payment) return data.payment;
  } catch {
    // Handled below: the change itself went through
  }
  return reply ? withoutPhotos(reply) : undefined;
}

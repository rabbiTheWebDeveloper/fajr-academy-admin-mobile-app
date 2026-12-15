import { Share } from "react-native";

import { API_URL, SITE_URL, absoluteUrl, api } from "@/api/client";
import { toast } from "@/ui";

import { GATEWAY_APK } from "@/screens/comms/sms/types";

/** The shape every Bulk SMS admin route answers with */
export interface SmsReply<T> {
  success: boolean;
  message?: string;
  data?: T;
}

const BASE = "/api/admin/sms";

/** The website's smsApi for writes: the server's own message comes back in errors (api throws ApiError with it) */
export const smsApi = {
  post: <T>(path: string, body: unknown) => api.post<SmsReply<T>>(`${BASE}${path}`, body),
  patch: <T>(path: string, body: unknown) => api.patch<SmsReply<T>>(`${BASE}${path}`, body),
  delete: <T>(path: string) => api.delete<SmsReply<T>>(`${BASE}${path}`),
};

/** The server address to type into the gateway app: the same server this app talks to */
export const SERVER_ADDRESS = API_URL || SITE_URL;

/** Full download link of the gateway app */
export const APK_URL = absoluteUrl(GATEWAY_APK.path);

/** Shares the gateway app's download link (to WhatsApp, email…): the phone's stand-in for the website's QR code */
export async function shareApkLink(): Promise<void> {
  try {
    await Share.share({ message: `Fajr SMS Gateway app (Android): ${APK_URL}` });
  } catch {
    toast.error("Could not open the share menu.");
  }
}

/**
 * A number in the form WhatsApp links want (country code, digits only).
 * The SMS module stores Bangladeshi mobiles as 01XXXXXXXXX and other countries as +<digits>.
 */
export function whatsAppNumber(to: string): string {
  const digits = to.replace(/\D/g, "");
  return to.startsWith("+") ? digits : digits.startsWith("0") ? `88${digits}` : digits;
}

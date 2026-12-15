import { Platform } from "react-native";

import { API_URL, ApiError, request } from "@/api/client";
import { Session } from "@/api/session";
import { shareFileBytes } from "@/screens/accounts/lib/shareFile";
import { UNLOCK_HEADER } from "@/screens/accounts/lib/shared";

/**
 * The Accounts API (src/app/api/admin/accounts on the website).
 *
 * When a super admin has set the Accounts PIN, every request except /lock and /lock/unlock must carry the unlock
 * token as the `x-accounts-unlock` request header. The token comes back in the JSON body of POST /lock/unlock
 * (and of PUT /lock): it is not a cookie, so the app's normal login cookie handling is left alone and the token
 * simply rides along as an extra header. A 423 reply means the token is missing, expired or from an older PIN.
 */

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResult<T> {
  success: boolean;
  message?: string;
  data?: T;
  pagination?: Pagination;
}

export const API_BASE = "/api/admin/accounts";

export type Params = Record<string, string | number | boolean | null | undefined>;

export interface AccountsCallOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  params?: Params;
  body?: unknown;
  /** The PIN and password checks answer a wrong guess with 401; that must not sign the person out */
  keepSessionOn401?: boolean;
}

/** A request bound to the open Accounts screen's unlock token */
export type AccountsCall = <T = unknown>(path: string, options?: AccountsCallOptions) => Promise<ApiResult<T>>;

export async function accountsRequest<T>(path: string, options: AccountsCallOptions, unlockToken: string | null, onLocked?: () => void): Promise<ApiResult<T>> {
  try {
    const reply = await request<ApiResult<T>>(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      params: options.params,
      body: options.body,
      keepSessionOn401: options.keepSessionOn401,
      headers: unlockToken ? { [UNLOCK_HEADER]: unlockToken } : undefined,
    });
    if (!reply.success) throw new ApiError(reply.message || "The request failed. Please try again.", 200, reply);
    return reply;
  } catch (error) {
    if (error instanceof ApiError && error.status === 423) onLocked?.();
    throw error;
  }
}

/** The `data` the server sent with an error (lockedUntil after too many wrong PINs, attemptsLeft…) */
export function errorData(error: unknown): { lockedUntil?: string; attemptsLeft?: number } | undefined {
  if (!(error instanceof ApiError)) return undefined;
  const body = error.data as { data?: { lockedUntil?: string; attemptsLeft?: number } } | null | undefined;
  return body?.data ?? undefined;
}

function queryString(params: Params): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

/**
 * Downloads a CSV from the Accounts API and opens the share sheet (the website's downloadFile). It cannot go
 * through `request` (that one reads JSON) or `downloadAndShare` (that one cannot add the unlock header), so it
 * sends the login the same way the app's API client does: the auth_token cookie set by hand in token mode, the
 * system cookie store in jar mode and in the browser build.
 */
export async function downloadAccountsCsv(path: string, params: Params, fileName: string, unlockToken: string | null, onLocked?: () => void): Promise<void> {
  const headers: Record<string, string> = { Accept: "text/csv" };
  if (unlockToken) headers[UNLOCK_HEADER] = unlockToken;
  const token = Session.token();
  const useJar = Platform.OS === "web" || Session.mode() === "jar";
  if (!useJar && token) headers.Cookie = `auth_token=${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  let response: Response;
  try {
    response = await fetch(`${API_URL}${API_BASE}${path}${queryString(params)}`, { headers, credentials: useJar ? "include" : "omit", signal: controller.signal });
  } catch {
    throw new Error("Could not reach Fajr Academy. Check your internet connection and try again.");
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 423) onLocked?.();
  if (!response.ok) {
    const json = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(json?.message || `Download failed (${response.status})`);
  }
  await shareFileBytes(await response.text(), fileName, "text/csv");
}

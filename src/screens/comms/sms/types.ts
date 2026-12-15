/**
 * Records and replies of the Bulk SMS admin API (/api/admin/sms/...), mirroring the website's
 * src/components/dashboard/bulk-sms/types.ts. The website's Tailwind chip classes are replaced by theme tones.
 */
import type { Tone } from "@/theme/palette";

export type SmsStatus = "queued" | "sending" | "sent" | "delivered" | "failed" | "cancelled";
export type StatusCounts = Record<SmsStatus, number>;
export type CampaignState = "queued" | "sending" | "completed" | "cancelled";

export interface TeacherOption {
  _id: string;
  fullName: string;
  teacherId: string;
  status: string;
  /** Never drawn: /api/admin/sms/recipients returns it without the female-photos rule, so the picker shows initials */
  avatar: string;
  category: { _id: string; name: string } | null;
  /** Normalised number, or null when the teacher's phone cannot receive SMS */
  phone: string | null;
  rawPhone: string;
  international: boolean;
}

export interface CampaignRow {
  _id: string;
  message: string;
  total: number;
  teacherCount: number;
  customCount: number;
  encoding: "GSM-7" | "UCS-2";
  maxSegments: number;
  preferredDevice: { _id: string; name: string } | null;
  createdBy: { id: string; name: string } | null;
  createdAt: string;
  cancelledAt: string | null;
  counts: StatusCounts;
  state: CampaignState;
}

export interface SmsStats {
  queued: number;
  sending: number;
  sentToday: number;
  failedToday: number;
  phonesOnline: number;
  phonesTotal: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MessageRow {
  _id: string;
  to: string;
  recipientName: string;
  recipientType: "teacher" | "custom";
  body: string;
  segments: number;
  status: SmsStatus;
  error: string;
  device: { name: string } | null;
  attempts: number;
  sentAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
  createdAt: string;
}

export interface DeviceRow {
  _id: string;
  name: string;
  status: "pending" | "active" | "paused";
  online: boolean;
  model: string;
  osVersion: string;
  appVersion: string;
  sim: string | null;
  battery: number | null;
  charging: boolean | null;
  lastSeenAt: string | null;
  pairedAt: string | null;
  pairingExpiresAt: string | null;
  sendIntervalSeconds: number;
  dailyLimit: number;
  sentToday: number;
  failedToday: number;
  sending: number;
}

/** GET /api/admin/sms/campaigns */
export interface CampaignListReply {
  success: boolean;
  data: { campaigns: CampaignRow[]; stats: SmsStats };
  pagination: Pagination;
}

/** GET /api/admin/sms/campaigns/:id */
export interface CampaignDetailReply {
  success: boolean;
  data: { campaign: CampaignRow; messages: MessageRow[] };
  pagination: Pagination;
}

/** GET /api/admin/sms/devices */
export interface DeviceListReply {
  success: boolean;
  data: DeviceRow[];
}

/** GET /api/admin/sms/recipients */
export interface RecipientsReply {
  success: boolean;
  data: { teachers: TeacherOption[]; categories: { _id: string; name: string }[] };
}

/** POST /api/admin/sms/campaigns */
export interface QueueResult {
  campaignId: string;
  queued: number;
  totalParts: number;
  skippedTeachers: string[];
  invalidNumbers: { raw: string; reason: string }[];
}

/** POST /api/admin/sms/devices and PATCH /api/admin/sms/devices/:id ("new_code") */
export interface PairingReply {
  device: DeviceRow | null;
  pairingCode: string | null;
  expiresAt: string | null;
}

/** The gateway app, served from the website's public/downloads. Static files skip the login proxy, so a phone can download it directly. */
export const GATEWAY_APK = { path: "/downloads/app-release.apk", fileName: "fajr-sms-gateway.apk" };

/** Label and look of each message status (the website's STATUS_META) */
export const STATUS_META: Record<SmsStatus, { label: string; tone: Tone; solid?: boolean }> = {
  queued: { label: "Waiting", tone: "neutral" },
  sending: { label: "Sending", tone: "primary" },
  sent: { label: "Sent", tone: "success" },
  delivered: { label: "Delivered", tone: "success", solid: true },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** Label and look of each campaign state (the website's STATE_META) */
export const STATE_META: Record<CampaignState, { label: string; tone: Tone }> = {
  queued: { label: "Waiting for phone", tone: "warning" },
  sending: { label: "Sending", tone: "primary" },
  completed: { label: "Finished", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

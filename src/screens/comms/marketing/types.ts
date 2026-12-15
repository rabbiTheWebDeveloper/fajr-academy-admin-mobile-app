import type { Tone } from "@/theme/palette";

/** Types of the website's Email Marketing page (/email-markating, src/app/(dashboard)/email-markating/_components/types.ts) */

export type ContactCategory = "company" | "business_owner" | "person" | "partner" | "institution" | "other";
export type ContactStatus = "active" | "replied" | "unsubscribed" | "bounced";

export interface MarketingContact {
  _id: string;
  name: string;
  email: string;
  company: string;
  designation: string;
  category: ContactCategory;
  phone: string;
  website: string;
  location: string;
  notes: string;
  tags: string[];
  status: ContactStatus;
  totalSent: number;
  totalReplies: number;
  lastEmailedAt?: string | null;
  lastRepliedAt?: string | null;
  createdBy: string;
  createdAt: string;
}

export interface SentMessageItem {
  _id: string;
  threadId: string;
  direction: "outbound" | "inbound";
  recipientEmail: string;
  recipientName: string;
  companyName: string;
  recipientCategory: ContactCategory;
  fromEmail: string;
  toEmail: string;
  subject: string;
  snippet: string;
  templateKey: string;
  campaignName: string;
  status: "sent" | "failed" | "received";
  error?: string;
  sentBy: string;
  sentAt: string;
  replyCount: number;
  unreadReplies: number;
  lastReplyAt?: string | null;
  lastReplySnippet?: string;
}

export interface InboxThreadItem {
  threadId: string;
  subject: string;
  recipientEmail: string;
  recipientName: string;
  companyName: string;
  recipientCategory: ContactCategory;
  campaignName: string;
  matchedOutreach: boolean;
  latestSnippet: string;
  lastMessageAt: string;
  inboundCount: number;
  unreadCount: number;
}

export interface ThreadMessage {
  _id: string;
  threadId: string;
  direction: "outbound" | "inbound";
  recipientEmail: string;
  recipientName: string;
  companyName: string;
  recipientCategory: ContactCategory;
  fromEmail: string;
  fromName: string;
  toEmail: string;
  ccEmails?: string[];
  subject: string;
  htmlBody: string;
  textBody: string;
  snippet: string;
  messageId?: string;
  campaignName?: string;
  status: "sent" | "failed" | "received";
  error?: string;
  isRead: boolean;
  sentBy: string;
  sentAt: string;
}

export interface OverviewData {
  success: boolean;
  message?: string;
  mailbox: {
    user: string;
    fromName: string;
    configured: boolean;
    smtpHost: string;
    imapHost: string;
    smtpVerified: boolean | null;
    smtpError: string | null;
  };
  stats: {
    totalSent: number;
    totalFailed: number;
    totalInbound: number;
    matchedReplies: number;
    unreadReplies: number;
    totalContacts: number;
    totalOutboundThreads: number;
    repliedThreadsCount: number;
    replyRate: number;
    lastSyncedAt: string | null;
  };
  campaigns: string[];
  actor: { fullName: string; role: string };
}

export interface ComposeRecipient {
  contactId?: string;
  email: string;
  name: string;
  company: string;
  designation: string;
  category: ContactCategory;
}

export const CATEGORY_META: Record<ContactCategory, { label: string; tone: Tone }> = {
  company: { label: "Company", tone: "info" },
  business_owner: { label: "Business Owner", tone: "warning" },
  person: { label: "Individual", tone: "success" },
  partner: { label: "Partner", tone: "violet" },
  institution: { label: "Institution", tone: "primary" },
  other: { label: "Other", tone: "neutral" },
};

export const CATEGORY_OPTIONS = (Object.keys(CATEGORY_META) as ContactCategory[]).map((value) => ({ value, label: CATEGORY_META[value].label }));

export const STATUS_TONE: Record<string, Tone> = { active: "info", replied: "success", unsubscribed: "neutral", bounced: "danger", sent: "success", failed: "danger", received: "info" };

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Readable text of a message: the plain-text part, or the HTML with its tags taken out */
export function messageText(message: Pick<ThreadMessage, "textBody" | "htmlBody" | "snippet">): string {
  if (message.textBody?.trim()) return message.textBody.trim();
  const html = message.htmlBody || "";
  if (!html) return message.snippet || "";
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rarr;/g, "→")
    .replace(/&bull;/g, "•")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// The records GET/POST/PUT/PATCH /api/leads send back (the website's lead page declares the same shapes).
import type { FollowUpEntry, LeadSource, LeadStatus } from "@/screens/leads/lib/lead-config";

/** An office user as the lead routes populate it */
export interface LeadUser {
  _id: string;
  fullName: string;
  email?: string;
  avatar?: string;
  role?: string;
  designation?: string;
}

export type CrmAgent = LeadUser;

/** What the family filled in on the website's free-trial form */
export interface TrialBooking {
  studentName?: string;
  studentGender?: string;
  studentAge?: number;
  preferredDate?: string;
  preferredTime?: string;
  teacherLanguage?: string;
  teacherGender?: string;
  courseSlug?: string;
  visitorNote?: string;
  visitorTimeZone?: string;
  submittedAt?: string;
}

export interface Lead {
  _id: string;
  clientNumber: string;
  clientName?: string;
  clientEmail?: string;
  leadSource: LeadSource;
  crmInChargeId?: LeadUser | null;
  leadAddedBy?: LeadUser | null;
  status: LeadStatus;
  country?: string;
  address?: string;
  feesNegotiation?: string;
  trialClassDate?: string | null;
  lastFollowUpAt?: string | null;
  lastFollowUpBy?: LeadUser | null;
  lastUpdateBy?: LeadUser | null;
  lastUpdatedAt: string;
  followUpCount: number;
  /** Times the same number was submitted again after the lead existed */
  reapplyCount?: number;
  lastReappliedAt?: string | null;
  /** The list carries only the newest entry; the lead detail returns the whole history */
  followUps?: FollowUpEntry[];
  /** Filled in when the lead came through the website's free-trial form */
  trialBooking?: TrialBooking;
  createdAt: string;
  updatedAt: string;
}

/** What the number check returns for a phone number that is already a lead */
export interface DuplicateLead {
  _id: string;
  clientName?: string;
  clientNumber: string;
  status: LeadStatus;
  leadSource: LeadSource;
  crmInChargeId?: { _id: string; fullName: string } | null;
  reapplyCount?: number;
  createdAt: string;
}

export interface LeadListReply {
  success: boolean;
  message?: string;
  leads?: Lead[];
  total?: number;
  page?: number;
  totalPages?: number;
  /** Leads per status under the other filters, plus "all" */
  tabCounts?: Record<string, number>;
  /** Leads per source under the other filters, plus "all" */
  sourceCounts?: Record<string, number>;
  /** Leads per country (two-letter code, "__none__" = unknown) under the other filters */
  countryCounts?: CountryCount[];
  /** Every active user: the people a lead can be assigned to */
  crmAgents?: CrmAgent[];
}

export interface CountryCount {
  country: string;
  label: string;
  count: number;
}

export type DetailsTab = "overview" | "history";

/** The body of POST /api/leads and PUT /api/leads/[id] */
export interface LeadWritePayload {
  clientNumber: string;
  clientName: string;
  clientEmail: string;
  leadSource: LeadSource;
  crmInChargeId: string | null;
  status: LeadStatus;
  country: string;
  address: string;
  feesNegotiation: string;
  /** An ISO instant, or null for "not scheduled" */
  trialClassDate: string | null;
}

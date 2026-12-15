// The lead routes, exactly as the website calls them. Each call throws an ApiError carrying the server's own
// message when the reply is not a success, so screens can show errorMessage(e).
import { api } from "@/api/client";
import type { FollowUpChannel, LeadStatus } from "@/screens/leads/lib/lead-config";
import type { DuplicateLead, Lead, LeadWritePayload } from "@/screens/leads/lib/types";

interface LeadReply {
  success: boolean;
  message?: string;
  lead: Lead;
}

export interface CreateLeadReply extends LeadReply {
  /** False when the number was already a lead: nothing new was created */
  created: boolean;
  /** True when the request was written into an existing lead's history as "applied again" */
  duplicate: boolean;
}

interface NumberCheckReply {
  success: boolean;
  /** False while the number is too short to be a phone number */
  valid: boolean;
  exists: boolean;
  lead?: DuplicateLead;
}

/** One lead with its whole follow-up history (oldest entry first) */
export async function fetchLead(id: string): Promise<Lead> {
  const reply = await api.get<LeadReply>(`/api/leads/${id}`);
  return reply.lead;
}

export const createLead = (body: LeadWritePayload) => api.post<CreateLeadReply>("/api/leads", body);

export const editLead = (id: string, body: LeadWritePayload) => api.put<LeadReply>(`/api/leads/${id}`, body);

export const setLeadStatus = (id: string, status: LeadStatus) => api.patch<LeadReply>(`/api/leads/${id}`, { status });

/** `agentId` "" leaves the lead unassigned */
export const assignLead = (id: string, agentId: string) => api.patch<LeadReply>(`/api/leads/${id}`, { crmInChargeId: agentId || null });

/** Adds a follow-up to the lead's history. Without a channel and note it is the quick "+1 call". */
export const logFollowUp = (id: string, details?: { channel: FollowUpChannel; note: string }) =>
  api.patch<LeadReply>(`/api/leads/${id}`, { action: "log_follow_up", ...details });

export const deleteLead = (id: string) => api.delete<{ success: boolean; message?: string }>(`/api/leads/${id}`);

/** Is this phone number already a lead? Resolves null while the number is too short to tell. */
export async function checkLeadNumber(number: string): Promise<{ lead: DuplicateLead | null } | null> {
  const reply = await api.get<NumberCheckReply>("/api/leads/check", { number });
  if (!reply.success || !reply.valid) return null;
  return { lead: reply.exists && reply.lead ? reply.lead : null };
}

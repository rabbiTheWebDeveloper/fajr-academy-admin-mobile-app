import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { academyClock, academyDateKey, academyInstant } from "@/lib/format";
import { checkLeadNumber, createLead, editLead, type CreateLeadReply } from "@/screens/leads/lib/api";
import { LEAD_SOURCES, LEAD_SOURCE_META, LEAD_STATUSES, type LeadSource, type LeadStatus } from "@/screens/leads/lib/lead-config";
import { STATUS_META } from "@/screens/leads/lib/lead-meta";
import { MIN_PHONE_DIGITS } from "@/screens/leads/lib/lead-phone";
import type { CrmAgent, DuplicateLead, Lead, LeadWritePayload } from "@/screens/leads/lib/types";
import { PhoneField } from "@/screens/leads/parts/PhoneField";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Banner, Button, DateField, Icon, Input, Row, Select, Sheet, T, TimeField, toast } from "@/ui";

interface FormState {
  clientNumber: string;
  clientName: string;
  clientEmail: string;
  leadSource: LeadSource;
  crmInChargeId: string;
  status: LeadStatus;
  country: string;
  address: string;
  feesNegotiation: string;
  /** The trial class in academy (Bangladesh) time: "YYYY-MM-DD" and "HH:MM", or "" */
  trialDate: string;
  trialTime: string;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

function trialParts(iso?: string | null): { trialDate: string; trialTime: string } {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return { trialDate: "", trialTime: "" };
  const clock = academyClock(date);
  return { trialDate: academyDateKey(date), trialTime: `${pad2(clock.getUTCHours())}:${pad2(clock.getUTCMinutes())}` };
}

function formFor(lead: Lead | null, status: LeadStatus): FormState {
  if (!lead) {
    return { clientNumber: "", clientName: "", clientEmail: "", leadSource: "whatsapp", crmInChargeId: "", status, country: "", address: "", feesNegotiation: "", trialDate: "", trialTime: "" };
  }
  return {
    clientNumber: lead.clientNumber,
    clientName: lead.clientName || "",
    clientEmail: lead.clientEmail || "",
    leadSource: lead.leadSource,
    crmInChargeId: lead.crmInChargeId?._id || "",
    status: lead.status,
    country: lead.country || "",
    address: lead.address || "",
    feesNegotiation: lead.feesNegotiation || "",
    ...trialParts(lead.trialClassDate),
  };
}

const STATUS_OPTIONS = LEAD_STATUSES.map((status) => ({ value: status, label: STATUS_META[status].label }));
const SOURCE_OPTIONS = LEAD_SOURCES.map((source) => ({ value: source, label: `${LEAD_SOURCE_META[source].emoji} ${LEAD_SOURCE_META[source].label}` }));

function SectionTitle({ children }: { children: string }) {
  const { c } = useTheme();
  return (
    <View style={{ paddingTop: 14, borderTopWidth: 1, borderTopColor: c.border, borderStyle: "dashed" }}>
      <T variant="label" color="faint">
        {children}
      </T>
    </View>
  );
}

interface LeadFormSheetProps {
  /** "add" opens the Add Lead form, a lead opens its Edit form, null keeps the sheet closed */
  target: "add" | Lead | null;
  /** The status a new lead starts with (the status tab on show) */
  defaultStatus: LeadStatus;
  agents: CrmAgent[];
  onClose: () => void;
  /** A lead was added (or logged as applied again) */
  onCreated: (reply: CreateLeadReply) => void;
  onUpdated: () => void;
  /** "View that lead" on the duplicate-number warning */
  onOpenLead: (id: string) => void;
}

/** The Add Lead and Edit Lead forms. Only the phone number is required. */
export function LeadFormSheet({ target, defaultStatus, agents, onClose, onCreated, onUpdated, onOpenLead }: LeadFormSheetProps) {
  const { c } = useTheme();
  const editing = target !== null && target !== "add" ? target : null;
  const isAdd = target === "add";
  const [form, setForm] = useState<FormState>(() => formFor(null, defaultStatus));
  const [showMore, setShowMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Is the number being typed already a lead? Kept with the number it was checked for, so a late answer for
  // an earlier number is never shown.
  const [numberCheck, setNumberCheck] = useState<{ number: string; lead: DuplicateLead | null } | null>(null);

  // Every opening starts from a fresh form (or the lead being edited). Read through a ref so a status tab
  // change behind an open form does not wipe what was typed.
  const defaultStatusRef = useRef(defaultStatus);
  defaultStatusRef.current = defaultStatus;
  useEffect(() => {
    if (target === null) return;
    setForm(formFor(target === "add" ? null : target, defaultStatusRef.current));
    setShowMore(false);
    setNumberCheck(null);
  }, [target]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  // Add Lead: check the typed number against existing leads, a moment after typing stops
  useEffect(() => {
    if (!isAdd) return undefined;
    const number = form.clientNumber.trim();
    if (number.replace(/\D/g, "").length < MIN_PHONE_DIGITS) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      checkLeadNumber(number)
        .then((result) => {
          if (active && result) setNumberCheck({ number, lead: result.lead });
        })
        .catch(() => {});
    }, 450);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isAdd, form.clientNumber]);
  const duplicateLead = isAdd && numberCheck && numberCheck.number === form.clientNumber.trim() ? numberCheck.lead : null;

  const agentOptions = useMemo(() => [{ value: "", label: "Unassigned" }, ...agents.map((agent) => ({ value: agent._id, label: `${agent.fullName} (${agent.role || "Staff"})` }))], [agents]);

  const submit = async () => {
    if (!form.clientNumber.trim()) {
      toast.error("Client phone number is required.");
      return;
    }
    if (form.trialDate && !form.trialTime) {
      toast.error("Pick a time for the trial class, or clear its date.");
      return;
    }
    const payload: LeadWritePayload = {
      clientNumber: form.clientNumber.trim(),
      clientName: form.clientName.trim(),
      clientEmail: form.clientEmail.trim(),
      leadSource: form.leadSource,
      crmInChargeId: form.crmInChargeId || null,
      status: form.status,
      country: form.country.trim(),
      address: form.address.trim(),
      feesNegotiation: form.feesNegotiation.trim(),
      // The trial time is entered as academy time, so it is sent as the exact instant it stands for
      trialClassDate: form.trialDate ? academyInstant(form.trialDate, form.trialTime).toISOString() : null,
    };

    setSubmitting(true);
    try {
      if (editing) {
        await editLead(editing._id, payload);
        successFeedback();
        toast.success("Lead updated successfully!");
        onUpdated();
      } else {
        const reply = await createLead(payload);
        successFeedback();
        toast.success(reply.message || "Lead added successfully!");
        onCreated(reply);
      }
    } catch (e) {
      toast.error(errorMessage(e, editing ? "Failed to update lead" : "Failed to add lead"));
    } finally {
      setSubmitting(false);
    }
  };

  const trialFields = (
    <Row gap={10} align="flex-start">
      <DateField
        label="Trial Class Date"
        value={form.trialDate}
        clearable
        onChange={(trialDate) => setForm((prev) => ({ ...prev, trialDate, trialTime: trialDate ? prev.trialTime : "" }))}
        containerStyle={{ flex: 1.3 }}
      />
      <TimeField label="Time" value={form.trialTime} onChange={(trialTime) => set("trialTime", trialTime)} disabled={!form.trialDate} containerStyle={{ flex: 1 }} />
    </Row>
  );

  const locationFields = (
    <>
      <Input label="Country" value={form.country} onChangeText={(text) => set("country", text)} placeholder="e.g. Bangladesh" autoCapitalize="words" autoComplete="country" />
      <Input label="City / Address" value={form.address} onChangeText={(text) => set("address", text)} placeholder="e.g. Dhaka" autoCapitalize="words" />
      <Input
        label={isAdd ? "Fees / Discussion Notes" : "Fees Negotiation / Discussion Notes"}
        value={form.feesNegotiation}
        onChangeText={(text) => set("feesNegotiation", text)}
        placeholder="e.g. Agreed $40/mo, wants Saturday trial"
        multiline
        maxLength={1000}
      />
    </>
  );

  // "Log as applied again" does not fit beside Cancel on a narrow phone, so for a known number the buttons are
  // stacked, the main one on top at full width
  const stackFooter = !!duplicateLead;
  const cancelButton = <Button title="Cancel" variant="secondary" block style={stackFooter ? undefined : { flex: 1 }} onPress={onClose} />;
  const saveButton = (
    <Button
      title={submitting ? "Saving..." : editing ? "Save Changes" : duplicateLead ? "Log as applied again" : "Create Lead"}
      icon={editing ? "save" : duplicateLead ? "rotate-ccw" : "plus"}
      block
      style={stackFooter ? undefined : { flex: 1.4 }}
      loading={submitting}
      disabled={!form.clientNumber.trim()}
      onPress={() => void submit()}
    />
  );

  return (
    <Sheet
      visible={target !== null}
      onClose={onClose}
      title={isAdd ? "Add New Lead" : "Edit Lead Details"}
      subtitle={isAdd ? "Only phone number is required" : "Update contact info, stage, or trial class schedule"}
      full
      footer={
        stackFooter ? (
          <View style={{ gap: 8 }}>
            {saveButton}
            {cancelButton}
          </View>
        ) : (
          <Row>
            {cancelButton}
            {saveButton}
          </Row>
        )
      }
    >
      <PhoneField
        label={isAdd ? "Phone Number" : "Client Phone Number"}
        required
        value={form.clientNumber}
        onChange={(clientNumber) => set("clientNumber", clientNumber)}
        placeholder="01700 000000"
        hint={isAdd ? "Used for WhatsApp click-to-chat" : undefined}
      />

      {duplicateLead ? (
        <Banner tone="warning" title="This number is already a lead">
          <View style={{ gap: 6 }}>
            <T variant="small" color="warning">
              <T variant="smallStrong" color="warning">
                {duplicateLead.clientName || "Unnamed lead"}
              </T>
              {` · ${STATUS_META[duplicateLead.status]?.label ?? duplicateLead.status} · assigned to ${duplicateLead.crmInChargeId?.fullName || "nobody yet"}`}
              {(duplicateLead.reapplyCount ?? 0) > 0 ? ` · applied again x${duplicateLead.reapplyCount}` : ""}
            </T>
            <T variant="small" color="warning">
              Saving will <T variant="smallStrong" color="warning">not</T> create a new lead. It is added to that lead's history as “applied again”.
            </T>
            <Button title="View that lead" icon="external-link" variant="outline" size="sm" onPress={() => onOpenLead(duplicateLead._id)} />
          </View>
        </Banner>
      ) : null}

      <Input
        label={isAdd ? "Client / Student Name" : "Client / Student Full Name"}
        value={form.clientName}
        onChangeText={(text) => set("clientName", text)}
        placeholder="e.g. Ahmed Rahman"
        autoCapitalize="words"
        autoComplete="name"
      />
      <Input
        label="Client Email"
        value={form.clientEmail}
        onChangeText={(text) => set("clientEmail", text)}
        placeholder="e.g. client@gmail.com"
        hint="Optional. Helps Meta match the lead to the ad it came from."
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />

      {isAdd ? (
        <View style={{ gap: 6 }}>
          <T variant="smallStrong" color="muted">
            Lead Source
          </T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Lead Source">
            {LEAD_SOURCES.map((source) => {
              const selected = form.leadSource === source;
              return (
                <Pressable
                  key={source}
                  onPress={() => set("leadSource", source)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  style={{ width: "48%", flexGrow: 1, height: 46, borderRadius: radius.md, borderWidth: 2, borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primarySoft : c.surface, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
                >
                  <Text style={{ fontSize: 15 }}>{LEAD_SOURCE_META[source].emoji}</Text>
                  <T variant="bodyStrong" color={selected ? "primary" : "muted"}>
                    {LEAD_SOURCE_META[source].label}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <Select<LeadSource> label="Lead Source" value={form.leadSource} options={SOURCE_OPTIONS} onChange={(value) => set("leadSource", value)} />
      )}

      {isAdd ? <SectionTitle>Pipeline</SectionTitle> : null}
      <Select<LeadStatus> label={isAdd ? "Status" : "Pipeline Status"} value={form.status} options={STATUS_OPTIONS} onChange={(value) => set("status", value)} />
      <Select<string> label="CRM In-Charge" value={form.crmInChargeId} options={agentOptions} onChange={(value) => set("crmInChargeId", value)} searchable />
      {trialFields}

      {isAdd ? (
        <>
          <Pressable
            onPress={() => setShowMore((v) => !v)}
            accessibilityRole="button"
            accessibilityState={{ expanded: showMore }}
            style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 46, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}
          >
            <Icon name="map-pin" size={16} color={c.primary} />
            <T variant="bodyStrong" style={{ flex: 1 }}>
              Location & Notes{" "}
              <T variant="small" color="faint">
                (optional)
              </T>
            </T>
            <Icon name={showMore ? "chevron-up" : "chevron-down"} size={16} color={c.textFaint} />
          </Pressable>
          {showMore ? locationFields : null}
        </>
      ) : (
        locationFields
      )}
    </Sheet>
  );
}

import React from "react";
import { Pressable, Text, View } from "react-native";

import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { countryForLead, flagEmoji } from "@/screens/leads/lib/countries";
import { LEAD_SOURCE_META } from "@/screens/leads/lib/lead-config";
import { STATUS_META, SOURCE_TONE, formatDateTime, formatRelativeTime, latestActivity, trialBadge } from "@/screens/leads/lib/lead-meta";
import { leadPhoneKey } from "@/screens/leads/lib/lead-phone";
import type { DetailsTab, Lead } from "@/screens/leads/lib/types";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors } from "@/theme/palette";
import { Badge, Card, Divider, Icon, IconButton, MIcon, Row, T, type IconName } from "@/ui";

export interface LeadCardActions {
  onStatus: (lead: Lead) => void;
  onAssign: (lead: Lead) => void;
  onQuickFollowUp: (lead: Lead) => void;
  onOpen: (lead: Lead, tab: DetailsTab) => void;
  onEdit: (lead: Lead) => void;
  /** Left out for roles that may not delete leads */
  onDelete?: (lead: Lead) => void;
}

/** A small tappable pill inside the card (status, CRM agent, applied again…) */
function Pill({ label, icon, mIcon, tone, onPress, accessibilityLabel, chevron }: { label: string; icon?: IconName; mIcon?: "whatsapp"; tone: Parameters<typeof toneColors>[1]; onPress: () => void; accessibilityLabel: string; chevron?: boolean }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 30, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: t.bg, opacity: pressed ? 0.7 : 1, maxWidth: "100%" })}
    >
      {mIcon ? <MIcon name={mIcon} size={13} color={t.fg} /> : icon ? <Icon name={icon} size={12} color={t.fg} /> : null}
      <Text numberOfLines={1} style={{ color: t.fg, fontSize: 11.5, fontWeight: "700", flexShrink: 1 }}>
        {label}
      </Text>
      {chevron ? <Icon name="chevron-down" size={12} color={t.fg} /> : null}
    </Pressable>
  );
}

/** Who added or last changed the lead, and when. A long name is cut short rather than the time, which never shrinks. */
function AuditLine({ dot, label, name, when }: { dot: string; label: string; name: string; when: string }) {
  return (
    <Row gap={6}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} />
      <T variant="caption" color="faint">
        {label}
      </T>
      <T variant="caption" weight="700" numberOfLines={1} style={{ flexShrink: 1 }}>
        {name}
      </T>
      <T variant="caption" color="faint" numberOfLines={1}>
        ({when})
      </T>
    </Row>
  );
}

/** One lead in the list: contact, stage, owner, trial, the latest history line and the quick actions */
function LeadCardInner({ lead, actions }: { lead: Lead; actions: LeadCardActions }) {
  const { c } = useTheme();
  const status = STATUS_META[lead.status] ?? STATUS_META.other;
  const source = LEAD_SOURCE_META[lead.leadSource] ?? LEAD_SOURCE_META.other;
  const trial = trialBadge(lead.trialClassDate);
  const latest = latestActivity(lead);
  const country = countryForLead(lead.clientNumber, lead.country);
  const reapplied = lead.reapplyCount ?? 0;
  const location = [lead.address, lead.country].filter(Boolean).join(", ");

  return (
    <Card padding={14} onPress={() => actions.onOpen(lead, "overview")}>
      <View style={{ gap: 12 }}>
        {/* The name and number get the whole width: the number is the lead's identity (one lead per number) */}
        <Row align="center" gap={10}>
          <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: c.primarySoft, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: c.primaryText, fontWeight: "900", fontSize: 15 }}>{(lead.clientName || "L")[0].toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="title" numberOfLines={1}>
              {lead.clientName || "Unnamed Lead"}
            </T>
            <Pressable
              onPress={() => void copyText(lead.clientNumber, `Copied ${lead.clientNumber}`)}
              accessibilityRole="button"
              accessibilityLabel={`Copy phone number ${lead.clientNumber}`}
              style={({ pressed }) => ({ minHeight: 40, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}
            >
              <Row gap={6}>
                {country ? <Text style={{ fontSize: 13 }}>{flagEmoji(country.iso)}</Text> : <Icon name="globe" size={12} color={c.textFaint} />}
                <T variant="mono" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {lead.clientNumber}
                </T>
                <Icon name="copy" size={12} color={c.textFaint} />
              </Row>
            </Pressable>
          </View>
        </Row>

        <Row wrap gap={6}>
          <Pill label={status.label} icon={status.icon} tone={status.tone} chevron onPress={() => actions.onStatus(lead)} accessibilityLabel={`Status ${status.label}. Change status`} />
          <Badge label={`${source.emoji} ${source.label}`} tone={SOURCE_TONE[lead.leadSource] ?? "neutral"} />
          {reapplied > 0 ? <Pill label={`Applied again x${reapplied}`} icon="rotate-ccw" tone="warning" onPress={() => actions.onOpen(lead, "history")} accessibilityLabel="This number applied again. Open the history" /> : null}
          <Pill label={lead.crmInChargeId?.fullName || "Unassigned"} icon="user" tone="neutral" chevron onPress={() => actions.onAssign(lead)} accessibilityLabel="Assign CRM agent" />
        </Row>

        {lead.trialClassDate || latest || lead.feesNegotiation || location ? (
          <View style={{ gap: 8 }}>
            {location ? (
              <Row gap={6}>
                <Icon name="map-pin" size={13} color={c.textFaint} />
                <T variant="small" color="muted" numberOfLines={1} style={{ flex: 1 }}>
                  {location}
                </T>
              </Row>
            ) : null}
            {lead.trialClassDate ? (
              <Row gap={6}>
                <Icon name="calendar" size={13} color={c.violet} />
                <T variant="caption" color="faint">
                  Trial:
                </T>
                <T variant="smallStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {formatDateTime(lead.trialClassDate)}
                </T>
                {trial ? <Badge label={trial.text} tone={trial.tone} /> : null}
              </Row>
            ) : null}
            {latest ? (
              <Row gap={6} align="flex-start">
                <Icon name="message-square" size={13} color={c.warning} style={{ marginTop: 2 }} />
                <T variant="small" color="muted" numberOfLines={2} style={{ flex: 1 }}>
                  <T variant="small" color="faint">
                    Latest:{" "}
                  </T>
                  {latest}
                </T>
              </Row>
            ) : null}
            {lead.feesNegotiation ? (
              <View style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.sm, padding: 8 }}>
                <T variant="small" color="muted" numberOfLines={2}>
                  {lead.feesNegotiation}
                </T>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={{ gap: 4 }}>
          <AuditLine dot={c.success} label="Added by:" name={lead.leadAddedBy?.fullName || "System"} when={formatDateTime(lead.createdAt)} />
          <AuditLine dot={c.primary} label="Updated by:" name={lead.lastUpdateBy?.fullName || lead.leadAddedBy?.fullName || "System"} when={formatRelativeTime(lead.lastUpdatedAt)} />
        </View>

        <Divider />

        <Row gap={6}>
          <Badge label={`${lead.followUpCount || 0} calls`} tone="warning" />
          <Pill label="+1" icon="phone-call" tone="warning" onPress={() => actions.onQuickFollowUp(lead)} accessibilityLabel="Quick log 1 follow-up call" />
          <T variant="caption" color="faint" numberOfLines={1} style={{ flexShrink: 1 }}>
            Last: {formatRelativeTime(lead.lastFollowUpAt)}
          </T>
        </Row>

        <Row justify="space-between" gap={2}>
          <IconButton icon="phone" size={40} color={c.primary} accessibilityLabel={`Call ${lead.clientNumber}`} onPress={() => void callPhone(lead.clientNumber)} />
          <Pressable onPress={() => void openWhatsApp(leadPhoneKey(lead.clientNumber))} accessibilityRole="button" accessibilityLabel="Chat on WhatsApp" hitSlop={4} style={({ pressed }) => ({ width: 40, height: 40, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
            <MIcon name="whatsapp" size={20} color={c.success} />
          </Pressable>
          <IconButton icon="eye" size={40} accessibilityLabel="View details" onPress={() => actions.onOpen(lead, "overview")} />
          <IconButton icon="message-square" size={40} accessibilityLabel="Notes and follow-up history" onPress={() => actions.onOpen(lead, "history")} />
          <IconButton icon="edit-2" size={40} accessibilityLabel="Edit lead" onPress={() => actions.onEdit(lead)} />
          {actions.onDelete ? <IconButton icon="trash-2" size={40} color={c.danger} accessibilityLabel="Delete lead" onPress={() => actions.onDelete?.(lead)} /> : null}
        </Row>
      </View>
    </Card>
  );
}

export const LeadCard = React.memo(LeadCardInner);

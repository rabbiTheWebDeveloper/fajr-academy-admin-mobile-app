import React from "react";
import { Pressable, Text, View } from "react-native";

import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { LEAD_SOURCE_META } from "@/screens/leads/lib/lead-config";
import { STATUS_META, SOURCE_TONE, formatDateTime, formatRelativeTime } from "@/screens/leads/lib/lead-meta";
import { leadPhoneKey } from "@/screens/leads/lib/lead-phone";
import type { DetailsTab, Lead, LeadUser } from "@/screens/leads/lib/types";
import { FollowUpHistory } from "@/screens/leads/parts/FollowUpHistory";
import { WebsiteBooking } from "@/screens/leads/parts/WebsiteBooking";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Badge, Button, Icon, InfoGrid, MIcon, Row, Sheet, T, type IconName } from "@/ui";

const DETAILS_TABS: { value: DetailsTab; label: string; icon: IconName }[] = [
  { value: "overview", label: "Overview", icon: "info" },
  { value: "history", label: "Follow-up history", icon: "clock" },
];

/**
 * The Overview / Follow-up history tabs. Drawn like the kit's Segmented, but the history tab carries the
 * applied-again count as an amber badge with a rotate icon, as on the website: a bare number there read as the
 * number of history entries. Each tab is as wide as its content needs, so the badge fits beside the label.
 */
function DetailsTabs({ value, onChange, reapplied }: { value: DetailsTab; onChange: (tab: DetailsTab) => void; reapplied: number }) {
  const { c, isDark } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 4, gap: 4 }}>
      {DETAILS_TABS.map((option) => {
        const active = option.value === value;
        const fg = active ? (isDark ? c.gold : c.navy) : c.textMuted;
        const showBadge = option.value === "history" && reapplied > 0;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={showBadge ? `${option.label}. Applied again ${reapplied} ${reapplied === 1 ? "time" : "times"}` : option.label}
            style={{
              flexGrow: 1,
              flexShrink: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              minHeight: 40,
              paddingHorizontal: 8,
              borderRadius: radius.sm + 2,
              backgroundColor: active ? (isDark ? c.navy : c.surface) : "transparent",
              ...(active && !isDark ? { shadowColor: c.shadow, shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 } : null),
            }}
          >
            <Icon name={option.icon} size={14} color={fg} />
            <T variant="smallStrong" weight="700" color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>
              {option.label}
            </T>
            {showBadge ? <Badge label={String(reapplied)} icon="rotate-ccw" tone="warning" style={{ alignSelf: "center" }} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

function Person({ title, user, fallback, when, tone }: { title: string; user?: LeadUser | null; fallback: string; when: string; tone: Tone }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  const name = user?.fullName || fallback;
  return (
    <Row align="flex-start" gap={10}>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: t.bg, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: t.fg, fontWeight: "800", fontSize: 13 }}>{(name || "S")[0].toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="label" color="faint">
          {title}
        </T>
        <T variant="bodyStrong">{name}</T>
        {user?.role ? (
          <T variant="caption" color="muted" style={{ textTransform: "capitalize" }}>
            {user.designation || user.role}
          </T>
        ) : null}
        <T variant="caption" color="faint">
          {when}
        </T>
      </View>
    </Row>
  );
}

interface LeadDetailsSheetProps {
  lead: Lead | null;
  tab: DetailsTab;
  onTab: (tab: DetailsTab) => void;
  onClose: () => void;
  onEdit: (lead: Lead) => void;
  /** A follow-up was saved from the history tab */
  onChanged: (lead: Lead) => void;
}

/** A lead's overview (contact, owner, trial, notes, who added and changed it) and its follow-up history */
export function LeadDetailsSheet({ lead, tab, onTab, onClose, onEdit, onChanged }: LeadDetailsSheetProps) {
  const { c } = useTheme();
  if (!lead) return <Sheet visible={false} onClose={onClose} />;

  const status = STATUS_META[lead.status] ?? STATUS_META.other;
  const source = LEAD_SOURCE_META[lead.leadSource] ?? LEAD_SOURCE_META.other;
  const reapplied = lead.reapplyCount ?? 0;

  return (
    <Sheet visible onClose={onClose} title={lead.clientName || "Unnamed Lead"} subtitle={lead.clientNumber} full footer={<Button title="Edit Lead" icon="edit-2" block onPress={() => onEdit(lead)} />}>
      <Row wrap gap={6}>
        <Badge label={status.label} icon={status.icon} tone={status.tone} />
        <Badge label={`${source.emoji} ${source.label}`} tone={SOURCE_TONE[lead.leadSource] ?? "neutral"} />
      </Row>

      <DetailsTabs value={tab} onChange={onTab} reapplied={reapplied} />

      {tab === "overview" ? (
        <>
          {reapplied > 0 ? (
            <Pressable
              onPress={() => onTab("history")}
              accessibilityRole="button"
              style={{ flexDirection: "row", gap: 10, alignItems: "center", padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.warning, backgroundColor: c.warningSoft }}
            >
              <Icon name="rotate-ccw" size={16} color={c.warningText} />
              <T variant="small" color="warning" style={{ flex: 1 }}>
                <T variant="smallStrong" color="warning">
                  Applied again {reapplied} {reapplied === 1 ? "time" : "times"}.
                </T>{" "}
                Last on {formatDateTime(lead.lastReappliedAt)}. Tap to read the history.
              </T>
            </Pressable>
          ) : null}

          {lead.trialBooking ? <WebsiteBooking booking={lead.trialBooking} /> : null}

          <Row gap={8}>
            <Button title={lead.clientNumber} icon="copy" variant="secondary" block style={{ flex: 1 }} onPress={() => void copyText(lead.clientNumber, `Copied ${lead.clientNumber}`)} accessibilityLabel={`Copy ${lead.clientNumber}`} />
            <Button title="Call" icon="phone" variant="outline" onPress={() => void callPhone(lead.clientNumber)} />
          </Row>
          <Pressable
            onPress={() => void openWhatsApp(leadPhoneKey(lead.clientNumber))}
            accessibilityRole="button"
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 46, borderRadius: radius.md, backgroundColor: c.success, opacity: pressed ? 0.85 : 1 })}
          >
            <MIcon name="whatsapp" size={18} color="#ffffff" />
            <Text style={{ color: "#ffffff", fontWeight: "700", fontSize: 14 }}>Chat on WhatsApp</Text>
          </Pressable>

          <InfoGrid
            showEmpty
            items={[
              {
                label: "CRM In-Charge",
                value: (
                  <View>
                    <T variant="bodyStrong">{lead.crmInChargeId?.fullName || "Unassigned"}</T>
                    {lead.crmInChargeId?.email ? (
                      <T variant="caption" color="faint" selectable>
                        {lead.crmInChargeId.email}
                      </T>
                    ) : null}
                  </View>
                ),
              },
              { label: "Client Email", value: lead.clientEmail ? <T variant="bodyStrong" selectable>{lead.clientEmail}</T> : "Not specified" },
              { label: "Trial Class Scheduled", value: formatDateTime(lead.trialClassDate) },
              {
                label: "Follow-up Statistics",
                value: (
                  <View>
                    <T variant="bodyStrong">{lead.followUpCount || 0} calls recorded</T>
                    <T variant="caption" color="faint">
                      Last call: {formatDateTime(lead.lastFollowUpAt)}
                    </T>
                  </View>
                ),
              },
              { label: "Location", value: [lead.address, lead.country].filter(Boolean).join(", ") || "Not specified" },
            ]}
          />

          <View style={{ gap: 6, padding: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
            <Row gap={6}>
              <Icon name="dollar-sign" size={14} color={c.primary} />
              <T variant="label" color="faint">
                Fees Negotiation & Discussion Notes
              </T>
            </Row>
            <T variant="body" color={lead.feesNegotiation ? "text" : "muted"} selectable>
              {lead.feesNegotiation || "No fees negotiation notes recorded yet."}
            </T>
          </View>

          <View style={{ gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border }}>
            <Row gap={6}>
              <Icon name="user-check" size={14} color={c.primary} />
              <T variant="label" color="faint">
                Staff Attribution & Audit Trail
              </T>
            </Row>
            <Person title="Created By" user={lead.leadAddedBy} fallback="System / Unspecified" when={formatDateTime(lead.createdAt)} tone="success" />
            <Person
              title="Last Modified By"
              user={lead.lastUpdateBy}
              fallback={lead.leadAddedBy?.fullName || "System"}
              when={`${formatDateTime(lead.lastUpdatedAt)} (${formatRelativeTime(lead.lastUpdatedAt)})`}
              tone="primary"
            />
          </View>
        </>
      ) : (
        <FollowUpHistory key={lead._id} leadId={lead._id} onChanged={onChanged} />
      )}
    </Sheet>
  );
}

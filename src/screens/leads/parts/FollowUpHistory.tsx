import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { fetchLead, logFollowUp } from "@/screens/leads/lib/api";
import {
  FOLLOW_UP_CHANNELS,
  FOLLOW_UP_CHANNEL_LABELS,
  LEAD_SOURCE_META,
  LEAD_STATUS_LABELS,
  MAX_FOLLOW_UP_NOTE,
  type FollowUpChannel,
  type FollowUpEntry,
} from "@/screens/leads/lib/lead-config";
import { formatDateTime, formatRelativeTime } from "@/screens/leads/lib/lead-meta";
import type { Lead } from "@/screens/leads/lib/types";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Badge, Banner, Button, Card, EmptyState, Icon, Input, MIcon, Row, Skeleton, T, type IconName } from "@/ui";

const CHANNEL_ICONS: Record<FollowUpChannel, IconName> = { call: "phone", whatsapp: "message-circle", message: "message-square", meeting: "users" };

/** What a history entry shows: icon, headline and tone */
function describe(entry: FollowUpEntry): { icon: IconName; title: string; tone: Tone; highlight: boolean } {
  switch (entry.type) {
    case "applied_again": {
      const via = entry.source ? ` via ${LEAD_SOURCE_META[entry.source]?.label ?? entry.source}` : "";
      return { icon: "rotate-ccw", title: `Applied again${via}`, tone: "warning", highlight: true };
    }
    case "status_change": {
      const from = entry.fromStatus ? LEAD_STATUS_LABELS[entry.fromStatus] : "—";
      const to = entry.toStatus ? LEAD_STATUS_LABELS[entry.toStatus] : "—";
      return { icon: "arrow-right", title: `Status: ${from} → ${to}`, tone: "primary", highlight: false };
    }
    case "assigned":
      return { icon: "user-check", title: entry.note || "Assignee changed", tone: "violet", highlight: false };
    default: {
      // Notes saved before channels existed have none, so they are not called a "call"
      const channel = entry.channel;
      return { icon: channel ? CHANNEL_ICONS[channel] : "message-square", title: channel ? `${FOLLOW_UP_CHANNEL_LABELS[channel]} follow-up` : "Follow-up note", tone: "success", highlight: false };
    }
  }
}

const Entry = React.memo(function Entry({ entry }: { entry: FollowUpEntry }) {
  const { c } = useTheme();
  const { icon, title, tone, highlight } = describe(entry);
  const t = toneColors(c, tone);
  // For an assignment the headline already is the note
  const body = entry.type === "assigned" ? "" : entry.note;
  return (
    <Row align="flex-start" gap={10}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: t.bg, alignItems: "center", justifyContent: "center", marginTop: 2 }}>
        <Icon name={icon} size={15} color={t.fg} />
      </View>
      <View style={{ flex: 1, minWidth: 0, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: highlight ? t.solid : c.border, backgroundColor: highlight ? t.bg : c.surface, gap: 3 }}>
        <T variant="bodyStrong">{title}</T>
        <T variant="caption" color="faint">
          {formatRelativeTime(entry.at)} · {formatDateTime(entry.at)}
        </T>
        {body ? (
          <T variant="body" selectable style={{ marginTop: 2 }}>
            {body}
          </T>
        ) : null}
        <T variant="caption" color="muted">
          {entry.byName || "System"}
        </T>
      </View>
    </Row>
  );
});

interface FollowUpHistoryProps {
  leadId: string;
  /** Called with the updated lead after a follow-up is saved, so the list and overview can refresh */
  onChanged: (lead: Lead) => void;
}

/** "Log a follow-up" and the lead's whole timeline, newest first */
export function FollowUpHistory({ leadId, onChanged }: FollowUpHistoryProps) {
  const { c } = useTheme();
  const [entries, setEntries] = useState<FollowUpEntry[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [version, setVersion] = useState(0);

  const [channel, setChannel] = useState<FollowUpChannel>("call");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  // The list only carries the newest entry, so the whole history is fetched here
  useEffect(() => {
    let active = true;
    fetchLead(leadId)
      .then((lead) => {
        if (!active) return;
        setEntries(lead.followUps ?? []);
        setLoadError("");
      })
      .catch((e: unknown) => {
        if (active) setLoadError(errorMessage(e, "Could not load the history."));
      });
    return () => {
      active = false;
    };
  }, [leadId, version]);

  const submit = async () => {
    setSaving(true);
    setSaveError("");
    try {
      const reply = await logFollowUp(leadId, { channel, note: note.trim() });
      setNote("");
      setVersion((v) => v + 1);
      successFeedback();
      onChanged(reply.lead);
    } catch (e) {
      setSaveError(errorMessage(e, "Could not save the follow-up."));
    } finally {
      setSaving(false);
    }
  };

  const newestFirst = useMemo(() => (entries ? [...entries].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()) : []), [entries]);
  const appliedAgain = newestFirst.filter((entry) => entry.type === "applied_again").length;

  return (
    <View style={{ gap: 16 }}>
      <Card padding={12} style={{ gap: 10, backgroundColor: c.surfaceAlt }}>
        <View>
          <T variant="bodyStrong">Log a follow-up</T>
          <T variant="caption" color="muted">
            Write what happened. It is saved with the time and your name.
          </T>
        </View>

        <Row gap={6} accessibilityLabel="How you contacted them">
          {FOLLOW_UP_CHANNELS.map((option) => {
            const on = channel === option;
            const fg = on ? c.primaryText : c.textMuted;
            return (
              <Pressable
                key={option}
                onPress={() => setChannel(option)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={{ flex: 1, height: 56, borderRadius: radius.md, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.surface, alignItems: "center", justifyContent: "center", gap: 3 }}
              >
                {option === "whatsapp" ? <MIcon name="whatsapp" size={17} color={fg} /> : <Icon name={CHANNEL_ICONS[option]} size={16} color={fg} />}
                <T variant="caption" color={fg} weight="700">
                  {FOLLOW_UP_CHANNEL_LABELS[option]}
                </T>
              </Pressable>
            );
          })}
        </Row>

        <Input value={note} onChangeText={setNote} multiline maxLength={MAX_FOLLOW_UP_NOTE} placeholder="e.g. Parent asked for a Saturday evening trial. Call back on Friday." accessibilityLabel="Follow-up note" />

        {saveError ? <Banner tone="danger" message={saveError} /> : null}

        <Button title={saving ? "Saving…" : note.trim() ? "Save follow-up" : "Save without a note"} icon="send" block loading={saving} onPress={() => void submit()} />
      </Card>

      <View style={{ gap: 10 }}>
        <Row justify="space-between">
          <T variant="bodyStrong">
            History{" "}
            {entries ? (
              <T variant="body" color="muted">
                ({entries.length})
              </T>
            ) : null}
          </T>
          {appliedAgain > 0 ? <Badge label={`Applied again ×${appliedAgain}`} icon="rotate-ccw" tone="warning" /> : null}
        </Row>

        {entries === null && !loadError ? (
          <View style={{ gap: 8 }} accessibilityLabel="Loading history">
            {[0, 1, 2].map((row) => (
              <Skeleton key={row} height={64} rounded={12} />
            ))}
          </View>
        ) : null}

        {loadError ? (
          <Banner tone="danger" message={loadError}>
            <Button
              title="Try again"
              icon="refresh-cw"
              size="sm"
              variant="outline"
              onPress={() => {
                setLoadError("");
                setVersion((v) => v + 1);
              }}
            />
          </Banner>
        ) : null}

        {entries && entries.length === 0 ? <EmptyState compact icon="message-square" title="No history yet" message="Log the first follow-up above. Status changes and repeat applications show up here too." /> : null}

        {newestFirst.map((entry, index) => (
          <Entry key={entry._id ?? `${entry.at}-${index}`} entry={entry} />
        ))}
      </View>
    </View>
  );
}

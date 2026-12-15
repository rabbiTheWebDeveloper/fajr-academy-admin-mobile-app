import React from "react";
import { View } from "react-native";

import { formatDate, formatNumber } from "@/lib/format";
import type { Retention } from "@/screens/system/audit/types";
import { useTheme } from "@/theme/ThemeContext";
import { toneColors, type Tone } from "@/theme/palette";
import { Banner, Button, ButtonRow, Card, Icon, SectionHeader, Skeleton, T, type IconName } from "@/ui";

interface RetentionCardProps {
  retention: Retention | null;
  loading: boolean;
  purging: boolean;
  /** The last purge result, as the website shows it next to the buttons */
  message: string;
  onPurgeExpired: () => void;
  onPurgeAll: () => void;
}

function Figure({ label, value, icon, tone }: { label: string; value: string; icon: IconName; tone: Tone }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ flexBasis: "47%", flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, backgroundColor: t.bg }}>
      <Icon name={icon} size={16} color={t.fg} />
      <View style={{ flex: 1 }}>
        <T variant="title" color={t.fg}>
          {value}
        </T>
        <T variant="caption" color={t.fg} style={{ opacity: 0.8 }}>
          {label}
        </T>
      </View>
    </View>
  );
}

/** The website's "Log Retention Policy" panel: the TTL window, the counts and the two purge buttons */
export function RetentionCard({ retention, loading, purging, message, onPurgeExpired, onPurgeAll }: RetentionCardProps) {
  const days = retention?.days ?? 30;
  return (
    <Card style={{ gap: 14 }}>
      <SectionHeader title="Log Retention Policy" icon="calendar" />
      {message ? <Banner tone={message.startsWith("Purge failed") ? "danger" : "success"} message={message} /> : null}
      <ButtonRow>
        <Button title={purging ? "Purging…" : "Purge Expired"} icon="trash-2" variant="gold" size="sm" disabled={purging} onPress={onPurgeExpired} />
        <Button title={purging ? "Purging…" : "Purge All Logs"} icon="trash-2" variant="danger" size="sm" disabled={purging} onPress={onPurgeAll} />
      </ButtonRow>

      {loading && !retention ? (
        <Skeleton height={120} rounded={12} />
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Figure label="Retention Window" value={retention ? `${retention.days} days` : "—"} icon="calendar" tone="violet" />
          <Figure label="Total Logs" value={retention ? formatNumber(retention.totalLogs) : "—"} icon="file-text" tone="neutral" />
          <Figure label="Active Logs (kept)" value={retention ? formatNumber(retention.activeLogs) : "—"} icon="check-circle" tone="success" />
          <Figure label="Expired (pending TTL)" value={retention ? formatNumber(retention.expiredLogs) : "—"} icon="trash-2" tone={(retention?.expiredLogs ?? 0) > 0 ? "danger" : "neutral"} />
        </View>
      )}

      <Banner tone="info" icon="shield" title="How auto-deletion works">
        <View style={{ gap: 6 }}>
          <T variant="small" color="info">
            {`A MongoDB TTL index on createdAt automatically deletes logs older than ${days} days (cutoff: ${retention ? formatDate(retention.cutoffDate, "short") : "—"}). MongoDB's background thread runs every ~60 seconds — no cron job needed.`}
          </T>
          <T variant="small" color="info">
            {"To change the window, set AUDIT_LOG_RETENTION_DAYS in the server's .env and restart. Use Purge Expired to delete expired logs immediately."}
          </T>
        </View>
      </Banner>
    </Card>
  );
}

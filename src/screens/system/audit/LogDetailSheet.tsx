import React, { useMemo } from "react";
import { ScrollView, View } from "react-native";

import { copyText } from "@/lib/device";
import { titleCase } from "@/lib/format";
import { SEVERITY_LOOK, STATUS_LOOK, hasChanges, type AuditLog } from "@/screens/system/audit/types";
import { formatStamp } from "@/screens/system/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Badge, Button, IconButton, InfoGrid, Row, Sheet, T } from "@/ui";

/** The website prints each side of the change with JSON.stringify(value, null, 2) */
function pretty(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) || "null";
  } catch {
    return String(value);
  }
}

/** A "Before" or "After" block: the JSON in a scrollable monospace box, with a copy button */
function JsonBlock({ title, text, tone }: { title: string; text: string; tone: Tone }) {
  const { c } = useTheme();
  const t = toneColors(c, tone);
  return (
    <View style={{ gap: 6 }}>
      <Row justify="space-between">
        <T variant="label" color="muted">
          {title}
        </T>
        <IconButton icon="copy" size={32} accessibilityLabel={`Copy ${title.toLowerCase()}`} onPress={() => void copyText(text, `${title} copied`)} />
      </Row>
      <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: `${t.solid}33`, backgroundColor: t.bg, maxHeight: 280 }}>
        <ScrollView nestedScrollEnabled style={{ maxHeight: 280 }} contentContainerStyle={{ padding: 10 }}>
          <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator>
            <T variant="mono" selectable style={{ fontWeight: "400", fontSize: 11.5, lineHeight: 16 }}>
              {text}
            </T>
          </ScrollView>
        </ScrollView>
      </View>
    </View>
  );
}

/** Everything one audit entry recorded, including the before / after snapshot (the website's "Diff" row) */
export function LogDetailSheet({ log, onClose }: { log: AuditLog | null; onClose: () => void }) {
  const before = useMemo(() => (log ? pretty(log.changes?.before ?? null) : ""), [log]);
  const after = useMemo(() => (log ? pretty(log.changes?.after ?? null) : ""), [log]);
  if (!log) return <Sheet visible={false} onClose={onClose} />;

  const status = STATUS_LOOK[log.status] ?? { tone: "neutral" as const, icon: "info" as const };
  const severity = SEVERITY_LOOK[log.severity] ?? { tone: "neutral" as const };

  return (
    <Sheet visible onClose={onClose} full title={`${log.action} · ${log.resource}`} subtitle={formatStamp(log.createdAt)} footer={<Button title="Close" variant="secondary" block onPress={onClose} />}>
      <T variant="body">{log.description}</T>
      <Row gap={6} wrap>
        <Badge label={titleCase(log.status)} tone={status.tone} icon={status.icon} />
        <Badge label={titleCase(log.severity)} tone={severity.tone} icon={severity.icon} />
      </Row>
      <InfoGrid
        items={[
          { label: "Actor", value: log.actor?.name || "System" },
          { label: "Role", value: titleCase(log.actor?.role) },
          { label: "Email", value: log.actor?.email, full: true },
          { label: "IP", value: log.actor?.ip, mono: true },
          { label: "HTTP status", value: log.endpoint ? String(log.statusCode ?? "") : undefined },
          { label: "Endpoint", value: log.endpoint ? `${log.method || ""} ${log.endpoint}`.trim() : undefined, mono: true, full: true },
          { label: "Resource ID", value: log.resourceId ?? undefined, mono: true, full: true },
        ]}
      />
      {hasChanges(log) ? (
        <>
          <JsonBlock title="Before" text={before} tone="danger" />
          <JsonBlock title="After" text={after} tone="success" />
        </>
      ) : (
        <T variant="small" color="faint">
          This entry has no before / after snapshot.
        </T>
      )}
    </Sheet>
  );
}

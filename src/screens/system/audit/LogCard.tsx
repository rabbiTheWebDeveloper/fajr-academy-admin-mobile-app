import React from "react";
import { View } from "react-native";

import { titleCase } from "@/lib/format";
import { SEVERITY_LOOK, STATUS_LOOK, hasChanges, type AuditLog } from "@/screens/system/audit/types";
import { formatStamp } from "@/screens/system/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Card, Icon, IconChip, Row, T } from "@/ui";

/** One row of the website's audit table: when, who, what, on which resource, and how it ended */
function LogCardBase({ log, onPress }: { log: AuditLog; onPress: (log: AuditLog) => void }) {
  const { c } = useTheme();
  const status = STATUS_LOOK[log.status] ?? { tone: "neutral" as const, icon: "info" as const };
  const severity = SEVERITY_LOOK[log.severity] ?? { tone: "neutral" as const };
  const critical = log.severity === "critical";

  return (
    <Card onPress={() => onPress(log)} tone={critical ? "danger" : undefined} padding={14} style={{ gap: 10 }}>
      <Row gap={10} align="flex-start">
        <IconChip icon="user" tone="violet" size={34} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {log.actor?.name || "System"}
          </T>
          <T variant="small" color="muted" numberOfLines={1}>
            {titleCase(log.actor?.role) || "—"}
          </T>
        </View>
        <Row gap={4}>
          <Icon name="clock" size={12} color={c.textFaint} />
          <T variant="caption" color="faint">
            {formatStamp(log.createdAt)}
          </T>
        </Row>
      </Row>

      <Row gap={8} wrap>
        <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm - 2, backgroundColor: c.surfaceAlt }}>
          <T variant="mono">{log.action}</T>
        </View>
        <T variant="smallStrong" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
          {log.resource}
        </T>
      </Row>

      <T variant="small" numberOfLines={2}>
        {log.description}
      </T>

      <Row gap={6} wrap>
        <Badge label={titleCase(log.status)} tone={status.tone} icon={status.icon} />
        <Badge label={titleCase(log.severity)} tone={severity.tone} icon={severity.icon} />
        {hasChanges(log) ? <Badge label="Diff" tone="violet" icon="git-pull-request" /> : null}
      </Row>
    </Card>
  );
}

export const LogCard = React.memo(LogCardBase);

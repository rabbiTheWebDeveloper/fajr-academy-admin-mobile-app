import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import type { Palette } from "@/theme/palette";
import { Row, T } from "@/ui";

import { STATUS_META, type SmsStatus, type StatusCounts } from "@/screens/comms/sms/types";

/** Order of the segments in the bar, as on the website */
const BAR_ORDER: SmsStatus[] = ["delivered", "sent", "sending", "queued", "failed", "cancelled"];

/** Colour of each status in the bar; "sent" is a lighter green than "delivered" */
function barLook(c: Palette, status: SmsStatus): { color: string; opacity: number } {
  switch (status) {
    case "delivered":
      return { color: c.success, opacity: 1 };
    case "sent":
      return { color: c.success, opacity: 0.55 };
    case "sending":
      return { color: c.primary, opacity: 1 };
    case "failed":
      return { color: c.danger, opacity: 1 };
    case "cancelled":
      return { color: c.textFaint, opacity: 0.6 };
    default:
      return { color: c.borderStrong, opacity: 1 };
  }
}

/** A campaign's progress: one stacked bar of message statuses and a legend with the counts */
export function StatusBar({ counts, total }: { counts: StatusCounts; total: number }) {
  const { c } = useTheme();
  const shown = BAR_ORDER.filter((status) => counts[status] > 0);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: c.surfaceAlt }}>
        {shown.map((status) => {
          const look = barLook(c, status);
          return <View key={status} style={{ width: `${(counts[status] / Math.max(1, total)) * 100}%`, backgroundColor: look.color, opacity: look.opacity }} />;
        })}
      </View>
      <Row gap={12} wrap>
        {shown.map((status) => {
          const look = barLook(c, status);
          return (
            <Row key={status} gap={5}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: look.color, opacity: look.opacity }} />
              <T variant="caption" color="muted">
                {STATUS_META[status].label}{" "}
                <T variant="caption" weight="800">
                  {counts[status]}
                </T>
              </T>
            </Row>
          );
        })}
      </Row>
    </View>
  );
}

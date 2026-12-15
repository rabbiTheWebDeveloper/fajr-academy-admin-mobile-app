// One day of a person's month (the website's employee-modal day rows), with what the day is and the Edit / Mark button.
import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Button, Row, T } from "@/ui";
import { LEAVE_TYPE_LABELS, dayLabel, formatMinutes, type AttendanceState, type DayKind, type MonthDay } from "@/screens/hr/lib/attendance-config";
import { HrBadge } from "@/screens/hr/parts";

/** The day's badge, exactly as the website words it */
export function DayKindBadge({ kind, recordState }: { kind: DayKind; recordState?: AttendanceState }) {
  if (recordState === "completed" || kind === "present") return <Badge label="Present" tone="success" />;
  if (recordState === "working") return <Badge label="Working" tone="primary" />;
  if (kind === "missed") return <Badge label="Missed" tone="danger" />;
  if (kind === "leave") return <Badge label="On Leave" tone="violet" />;
  if (kind === "off") return <Badge label="Weekly Off" tone="neutral" />;
  if (kind === "pending") return <Badge label="Pending" tone="warning" />;
  if (kind === "upcoming") return <Badge label="Upcoming" tone="neutral" />;
  if (kind === "nobody-in") return <Badge label="Nobody in" tone="neutral" />;
  return <Badge label="Not counted" tone="neutral" />;
}

function Cell({ label, value, color }: { label: string; value: string; color?: "primary" | "warning" }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <T variant="caption" color="muted">
        {label}
      </T>
      <T variant="smallStrong" color={color} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

interface Props {
  day: MonthDay;
  isToday: boolean;
  /** Set when the viewer may do something with this day: add or change it, or (viewOnly) open its record to delete it */
  onEdit?: (day: MonthDay) => void;
  /** The viewer may delete the record but not change it, so the button opens it rather than offering an edit */
  viewOnly?: boolean;
}

export const DayCard = React.memo(function DayCard({ day, isToday, onEdit, viewOnly }: Props) {
  const { c } = useTheme();
  const rec = day.record;
  const out = rec?.checkOut?.timeString || (rec?.state === "working" ? "Working" : rec?.state === "missing-checkout" ? "Not recorded" : "—");

  return (
    <View style={{ padding: 12, gap: 8, borderRadius: radius.md, backgroundColor: isToday ? c.primarySoft : c.surface, borderWidth: 1, borderColor: isToday ? c.primary : c.border }}>
      <Row justify="space-between">
        <Row gap={6}>
          <T variant="bodyStrong">{dayLabel(day.date)}</T>
          {isToday ? <Badge label="Today" tone="primary" solid /> : null}
        </Row>
        <DayKindBadge kind={day.kind} recordState={rec?.state} />
      </Row>

      {rec ? (
        <Row gap={8} align="flex-start" style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.sm, padding: 8 }}>
          <Cell label="In" value={rec.checkIn?.timeString || "—"} />
          <Cell label="Out" value={out} color={rec.checkOut ? undefined : rec.state === "working" ? "primary" : "warning"} />
          <Cell label="Duration" value={rec.state === "completed" ? formatMinutes(rec.workingMinutes) : "—"} />
        </Row>
      ) : null}

      {rec || day.leave || onEdit ? (
        <Row justify="space-between" gap={8}>
          <Row wrap gap={6} style={{ flex: 1, minWidth: 0 }}>
            {rec ? <HrBadge source={rec.source} /> : null}
            {day.leave ? <Badge label={LEAVE_TYPE_LABELS[day.leave.leaveType] || "Leave"} tone="violet" /> : null}
            {rec?.checkIn?.area ? (
              <T variant="caption" color="muted" numberOfLines={1} style={{ maxWidth: 150 }}>
                {rec.checkIn.area}
              </T>
            ) : null}
            {rec?.notes ? (
              <T variant="caption" color="muted" numberOfLines={1} style={{ fontStyle: "italic", maxWidth: 150 }}>
                “{rec.notes}”
              </T>
            ) : null}
          </Row>
          {onEdit ? (
            viewOnly ? (
              <Button title="View" icon="eye" size="sm" variant="outline" onPress={() => onEdit(day)} />
            ) : (
              <Button title={rec ? "Edit" : "Mark"} icon={rec ? "edit-2" : "plus"} size="sm" variant={rec ? "outline" : "secondary"} onPress={() => onEdit(day)} />
            )
          ) : null}
        </Row>
      ) : null}
    </View>
  );
});

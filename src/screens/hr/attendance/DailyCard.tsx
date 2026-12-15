// One check-in record on the Daily log tab (the website's daily-log.tsx cards).
import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Card, Icon, Row, T } from "@/ui";
import { dayLabel, formatMinutes, type AttendanceEvent, type AttendanceRow } from "@/screens/hr/lib/attendance-config";
import { roleLabel } from "@/screens/hr/lib/hr-config";
import { HrBadge, StateBadge } from "@/screens/hr/parts";

export const hoursOf = (record: AttendanceRow) => (record.state === "completed" ? formatMinutes(record.workingMinutes) : "—");

function Cell({ label, value, place, valueColor }: { label: string; value: string; place?: string; valueColor?: "primary" | "warning" }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <T variant="caption" color="muted">
        {label}
      </T>
      <T variant="smallStrong" color={valueColor} numberOfLines={1}>
        {value}
      </T>
      {place ? (
        <T variant="caption" color="faint" numberOfLines={1}>
          {place}
        </T>
      ) : null}
    </View>
  );
}

const placeOf = (event: AttendanceEvent | null) => (event ? event.area || event.address : "");

export const DailyCard = React.memo(function DailyCard({ record, onOpen }: { record: AttendanceRow; onOpen: (record: AttendanceRow) => void }) {
  const { c } = useTheme();
  const employee = record.employee;
  const checkOut = record.checkOut ? record.checkOut.timeString : record.state === "working" ? "Still working" : "Not recorded";

  return (
    <Card padding={14} onPress={() => onOpen(record)} style={{ gap: 10 }}>
      <Row justify="space-between">
        <Row gap={6}>
          <T variant="smallStrong">{dayLabel(record.dateString)}</T>
          {record.notes ? <Icon name="file-text" size={13} color={c.textFaint} /> : null}
        </Row>
        <Row gap={6}>
          <HrBadge source={record.source} />
          <StateBadge state={record.state} />
        </Row>
      </Row>

      {employee ? (
        <Row gap={10}>
          <Avatar uri={employee.avatar || null} name={employee.fullName} size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong" numberOfLines={1}>
              {employee.fullName || "Unnamed user"}
            </T>
            <T variant="caption" color="muted">
              {roleLabel(employee.role)}
            </T>
          </View>
        </Row>
      ) : (
        <T variant="small" color="muted" style={{ fontStyle: "italic" }}>
          Deleted account
        </T>
      )}

      <Row gap={8} align="flex-start" style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, padding: 10 }}>
        <Cell label="Check-in" value={record.checkIn?.timeString ?? "—"} place={placeOf(record.checkIn)} />
        <Cell label="Check-out" value={checkOut} place={placeOf(record.checkOut)} valueColor={record.checkOut ? undefined : record.state === "working" ? "primary" : "warning"} />
        <View style={{ alignItems: "flex-end" }}>
          <T variant="caption" color="muted">
            Hours
          </T>
          <T variant="smallStrong">{hoursOf(record)}</T>
        </View>
      </Row>

      {record.notes ? (
        <T variant="small" color="muted" numberOfLines={1} style={{ fontStyle: "italic" }}>
          “{record.notes}”
        </T>
      ) : null}
    </Card>
  );
});

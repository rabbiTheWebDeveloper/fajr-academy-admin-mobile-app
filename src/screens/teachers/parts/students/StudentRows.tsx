import React from "react";
import { View } from "react-native";

import { callPhone } from "@/lib/device";
import { formatDate } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Button, Card, IconButton, Row, T } from "@/ui";

import { assignmentDuration, statusTone, taka } from "@/screens/teachers/parts/helpers";
import type { AssignedStudent, HistoryEntry } from "@/screens/teachers/parts/types";

const fmt = (d?: string | null) => (d ? formatDate(d, "medium") : "—");

/** One student currently assigned to the teacher */
export const AssignedRow = React.memo(function AssignedRow({ s, onUnassign }: { s: AssignedStudent; onUnassign: (s: AssignedStudent) => void }) {
  const { c } = useTheme();
  return (
    <Card style={{ gap: 10 }} padding={14}>
      <Row gap={12} align="flex-start">
        <Avatar name={s.fullName || "S"} size={40} />
        <View style={{ flex: 1, gap: 4 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {s.fullName}
          </T>
          <Row wrap gap={6}>
            <Badge label={s.studentId || "No ID"} tone="neutral" />
            {s.course?.title ? <Badge label={s.course.title} tone="violet" /> : null}
            <Badge label={s.status || "—"} tone={statusTone(s.status)} />
          </Row>
        </View>
        {s.phone ? <IconButton icon="phone" accessibilityLabel={`Call ${s.phone}`} color={c.primary} onPress={() => void callPhone(s.phone as string)} /> : null}
      </Row>
      <Row wrap gap={6}>
        {s.phone ? (
          <T variant="caption" color="muted">
            {s.phone}
          </T>
        ) : null}
        <Badge label={`Assigned: ${fmt(s.assignedAt)}${s.estimatedAssignDate ? " (estimated)" : ""}`} icon="calendar" tone="success" />
        <Badge label={`Monthly Fee: ${taka(Number(s.monthlyFee) || 0)}`} tone="primary" />
      </Row>
      {s.note ? (
        <T variant="small" color="muted" style={{ fontStyle: "italic" }}>
          “{s.note}”
        </T>
      ) : null}
      <Button title="Unassign" icon="user-minus" variant="dangerSoft" size="sm" onPress={() => onUnassign(s)} />
    </Card>
  );
});

/** One assign / unassign record of the teacher's student history */
export const HistoryRow = React.memo(function HistoryRow({ h, onUnassign, onReassign }: { h: HistoryEntry; onUnassign: (h: HistoryEntry) => void; onReassign: (h: HistoryEntry) => void }) {
  const { c } = useTheme();
  // A record with no unassign date ends where the next assignment began; with neither, the length is unknown
  const endedAt = h.unassignedAt || h.inferredUnassignedAt;
  const duration = h.isActive || endedAt ? assignmentDuration(h.assignedAt, endedAt) : "";
  return (
    <Card style={{ gap: 10, borderColor: h.isActive ? c.success : c.border }} padding={14}>
      <Row gap={12} align="flex-start">
        <Avatar name={h.student?.fullName || "S"} size={40} />
        <View style={{ flex: 1, gap: 4 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {h.student?.fullName || "Unknown Student"}
          </T>
          <Row wrap gap={6}>
            <Badge label={h.student?.studentId || "No ID"} tone="neutral" />
            {h.student?.course?.title ? <Badge label={h.student.course.title} tone="violet" /> : null}
            <Badge label={h.isActive ? "Currently Assigned" : "Unassigned"} tone={h.isActive ? "success" : "warning"} solid />
          </Row>
        </View>
      </Row>
      <Row wrap gap={6}>
        <Badge label={`Assigned: ${fmt(h.assignedAt)}${h.estimatedAssignDate ? " (estimated)" : ""}`} icon="calendar" tone="success" />
        {h.unassignedAt ? (
          <Badge label={`Unassigned: ${fmt(h.unassignedAt)}`} icon="calendar" tone="warning" />
        ) : h.inferredUnassignedAt ? (
          <Badge label={`Unassigned: ${fmt(h.inferredUnassignedAt)} (next assignment)`} icon="calendar" tone="warning" />
        ) : !h.isActive ? (
          <Badge label="Unassign date not recorded" icon="calendar" tone="neutral" />
        ) : null}
        {duration ? <Badge label={`Duration: ${duration}`} icon="clock" tone="neutral" /> : null}
        <Badge label={`Monthly Fee: ${taka(Number(h.student?.monthlyFee) || 0)}`} tone="primary" />
      </Row>
      {h.student?.phone ? (
        <T variant="caption" color="faint">
          Phone: {h.student.phone}
        </T>
      ) : null}
      {h.note ? (
        <T variant="small" color="muted" style={{ fontStyle: "italic" }}>
          Reason/Note: “{h.note}”
        </T>
      ) : null}
      {h.isActive ? (
        <Button title="Unassign" icon="user-minus" variant="dangerSoft" size="sm" onPress={() => onUnassign(h)} />
      ) : (
        <Button title="Re-assign" icon="plus" variant="outline" size="sm" onPress={() => onReassign(h)} />
      )}
    </Card>
  );
});

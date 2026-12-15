import React from "react";
import { View } from "react-native";

import { formatDate } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Card, Icon, Row, T } from "@/ui";

import { CopyIdButton } from "@/screens/staff/list/StaffSheets";
import { STATUS_TONE, deptLabel, isUserAccount, type StaffMember } from "@/screens/staff/list/types";
import { capFirst, photoUrl, taka } from "@/screens/staff/shared";

/** One staff member: the website's table row (member, staff ID, department, designation, salary, status, joined) */
export const StaffCard = React.memo(function StaffCard({ staff, onPress }: { staff: StaffMember; onPress: (staff: StaffMember) => void }) {
  const { c } = useTheme();
  return (
    <Card onPress={() => onPress(staff)} padding={14}>
      <Row gap={12} align="flex-start">
        <Avatar uri={photoUrl(staff.avatar)} name={staff.fullName} size={44} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {staff.fullName}
          </T>
          <Row gap={6}>
            <T variant="small" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {staff.email || "—"}
            </T>
            {isUserAccount(staff) ? <Badge label="User" tone="violet" /> : null}
          </Row>
          <T variant="small" color="muted" numberOfLines={1}>
            {staff.designation || "—"}
          </T>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <T variant="bodyStrong">{taka(staff.basicSalary)}</T>
          <Badge label={capFirst(staff.status)} tone={STATUS_TONE[staff.status ?? ""] ?? "neutral"} />
        </View>
      </Row>
      <Row gap={8} wrap style={{ marginTop: 10 }}>
        <Row gap={2}>
          <Badge label={staff.staffId || "—"} tone="primary" />
          {staff.staffId ? <CopyIdButton value={staff.staffId} /> : null}
        </Row>
        <Badge label={deptLabel(staff.department) || "—"} tone="neutral" />
        <Row gap={4} style={{ marginLeft: "auto" }}>
          <Icon name="calendar" size={12} color={c.textFaint} />
          <T variant="caption" color="faint">
            {staff.joiningDate ? formatDate(staff.joiningDate, "medium") : "—"}
          </T>
        </Row>
      </Row>
    </Card>
  );
});

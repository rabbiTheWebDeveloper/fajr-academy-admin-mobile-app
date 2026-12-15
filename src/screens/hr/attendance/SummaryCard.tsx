// One person's month on the Employees tab (the website's employee-summary.tsx cards).
import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Button, Card, Icon, Row, T, type IconName } from "@/ui";
import { averageDay, formatMinutes, type AttendanceEmployee, type CountingRules, type EmployeeAttendanceRow, type HrViewer } from "@/screens/hr/lib/attendance-config";
import { IdPill, RoleBadge, StateBadge } from "@/screens/hr/parts";

export const NO_RIGHTS: HrViewer = {
  canUpdate: false,
  canCreate: false,
  canDelete: false,
  canEditProfile: false,
  canSeeCard: false,
};

export function isBeforeCounting(rules: CountingRules, month: string, items?: EmployeeAttendanceRow[]): boolean {
  if (items && items.length > 0 && items.every((i) => !i.counts?.counted)) return true;
  return month < rules.countFrom.slice(0, 7);
}

/** The button's words follow what the viewer may do: someone with no edit rights only gets to look. */
export function openLabel(viewer: HrViewer): { icon: IconName; long: string } {
  const canEdit = viewer.canUpdate || viewer.canCreate;
  return { icon: canEdit ? "edit" : "eye", long: canEdit ? "View & Edit Attendance" : "View Attendance" };
}

function Today({ row, currentMonth, todayIsOff }: { row: EmployeeAttendanceRow; currentMonth: boolean; todayIsOff: boolean }) {
  if (row.todayState) return <StateBadge state={row.todayState} />;
  if (currentMonth && todayIsOff) {
    return (
      <T variant="caption" color="muted" weight="700">
        Weekly off
      </T>
    );
  }
  return (
    <T variant="caption" color="muted">
      {currentMonth ? "Not in yet" : "—"}
    </T>
  );
}

function Figure({ label, value, color }: { label: string; value: string | number; color: "text" | "success" | "danger" | "violet" }) {
  return (
    <View style={{ flex: 1, alignItems: "center" }}>
      <T variant="caption" color="muted">
        {label}
      </T>
      <T variant="title" color={color} weight="800">
        {value}
      </T>
    </View>
  );
}

interface Props {
  row: EmployeeAttendanceRow;
  /** Today's state only exists for the current month, so older months show a dash */
  currentMonth: boolean;
  todayIsOff: boolean;
  /** Decides whether the button offers editing or only viewing */
  viewer: HrViewer;
  onOpen: (employee: AttendanceEmployee) => void;
}

export const SummaryCard = React.memo(function SummaryCard({ row, currentMonth, todayIsOff, viewer, onOpen }: Props) {
  const { c } = useTheme();
  const counts = row.counts;
  // The same fallbacks as the website's table
  const totalDays = counts?.totalDays !== null && counts?.totalDays !== undefined ? counts.totalDays : "—";
  const attended = counts?.attended !== null && counts?.attended !== undefined ? counts.attended : row.days;
  const missed = counts?.missed !== null && counts?.missed !== undefined ? counts.missed : 0;
  const leave = counts?.leave !== null && counts?.leave !== undefined ? counts.leave : 0;
  const open = openLabel(viewer);
  const employee = row.employee;

  return (
    <Card padding={14} onPress={() => onOpen(employee)} style={{ gap: 12 }}>
      <Row justify="space-between" align="flex-start" gap={10}>
        <Row gap={12} style={{ flex: 1, minWidth: 0 }}>
          <Avatar uri={employee.avatar || null} name={employee.fullName} size={44} />
          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
            <Row gap={6}>
              <T variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
                {employee.fullName || "Unnamed user"}
              </T>
              {employee.employeeId ? <IdPill value={employee.employeeId} /> : null}
            </Row>
            <Row wrap gap={6}>
              <RoleBadge role={employee.role} />
              {employee.designation ? (
                <T variant="small" color="muted" numberOfLines={1}>
                  {employee.designation}
                </T>
              ) : null}
              {!employee.isActive ? (
                <T variant="caption" color="danger" weight="700">
                  Inactive
                </T>
              ) : null}
            </Row>
          </View>
        </Row>
        <Today row={row} currentMonth={currentMonth} todayIsOff={todayIsOff} />
      </Row>

      <Row gap={4} style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.md, paddingVertical: 8 }}>
        <Figure label="Total" value={totalDays} color="text" />
        <Figure label="Attended" value={attended} color="success" />
        <Figure label="Miss" value={missed} color="danger" />
        <Figure label="Leave" value={leave} color="violet" />
      </Row>

      <Row justify="space-between">
        <Row gap={6}>
          <Icon name="clock" size={14} color={c.textMuted} />
          <T variant="small" color="muted">
            Hours:{" "}
            <T variant="smallStrong">
              {row.days ? formatMinutes(row.minutes) : "—"}
            </T>
            {` · avg ${averageDay(row)}`}
          </T>
        </Row>
        <T variant="small" color="muted">
          No check-out:{" "}
          <T variant="smallStrong" color={row.missingCheckouts > 0 ? "warning" : "muted"}>
            {row.missingCheckouts}
          </T>
        </T>
      </Row>

      <Button title={open.long} icon={open.icon} variant="outline" size="sm" block onPress={() => onOpen(employee)} />
    </Card>
  );
});

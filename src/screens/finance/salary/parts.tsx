import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius, type Tone } from "@/theme/palette";
import { Avatar, Badge, T, type IconName, type TProps } from "@/ui";
import { TEACHER_STATUS_LABELS, chipMonthLabel, formatTaka, type RecordStatus, type ReportTeacher, type SalaryMonth, type TeacherStatus } from "@/screens/finance/lib/salary-report";

const STATUS_LOOK: Record<TeacherStatus, { tone: Tone; icon: IconName }> = {
  paid: { tone: "success", icon: "check-circle" },
  partial: { tone: "info", icon: "loader" },
  pending: { tone: "warning", icon: "clock" },
};

/** Paid / Partly paid / Due for a teacher; a single record is "paid" or "pending" and reads Paid / Due */
export function SalaryStatusBadge({ status, detail }: { status: TeacherStatus | RecordStatus; detail?: string }) {
  const look = STATUS_LOOK[status];
  return <Badge label={`${TEACHER_STATUS_LABELS[status]}${detail ? ` · ${detail}` : ""}`} tone={look.tone} icon={look.icon} />;
}

/** One month of a teacher's salary: "Jul ৳21,000", green when paid, amber while due */
export function MonthChip({ month, withYear }: { month: SalaryMonth; withYear: boolean }) {
  const { c } = useTheme();
  const paid = month.status === "paid";
  return (
    <View
      accessibilityLabel={`${chipMonthLabel(month.month, true)}: ${formatTaka(month.amount)}, ${paid ? "paid" : "not paid yet"}`}
      style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, backgroundColor: paid ? c.successSoft : c.warningSoft }}
    >
      <T variant="caption" color={paid ? "success" : "warning"} style={{ opacity: 0.8 }}>
        {chipMonthLabel(month.month, withYear)}
      </T>
      <T variant="caption" color={paid ? "success" : "warning"} weight="700">
        {formatTaka(month.amount)}
      </T>
    </View>
  );
}

/** Photo or initials, name, then "ID · designation"; a teacher who has left says so */
export function TeacherCell({ teacher, note }: { teacher: ReportTeacher; note?: string }) {
  const left = teacher.status !== "" && teacher.status !== "active";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
      <Avatar uri={teacher.avatar || undefined} name={teacher.fullName || "Teacher"} size={38} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <T variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {teacher.fullName || "Unnamed teacher"}
          </T>
          {left ? <Badge label={teacher.status.charAt(0).toUpperCase() + teacher.status.slice(1)} tone="danger" /> : null}
        </View>
        <T variant="small" color="muted" numberOfLines={1}>
          <T variant="mono" color="muted">
            {teacher.teacherId || "—"}
          </T>
          {teacher.designation ? ` · ${teacher.designation}` : ""}
        </T>
        {note ? (
          <T variant="caption" color="muted" numberOfLines={2} style={{ fontStyle: "italic" }}>
            Note: {note}
          </T>
        ) : null}
      </View>
    </View>
  );
}

/** Amount in taka; a zero due is shown muted so the real dues stand out */
export function Money({ amount, tone = "default", variant = "smallStrong" }: { amount: number; tone?: "default" | "paid" | "due"; variant?: TProps["variant"] }) {
  const color: TProps["color"] = tone === "paid" ? "success" : tone === "due" ? (amount > 0 ? "warning" : "muted") : "text";
  return (
    <T variant={variant} color={color} numberOfLines={1}>
      {formatTaka(amount)}
    </T>
  );
}

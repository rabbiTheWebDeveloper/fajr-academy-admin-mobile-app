import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius, type Tone } from "@/theme/palette";
import { Avatar, Badge, Icon, Row, T } from "@/ui";

import { MiniStatGrid } from "@/screens/classes/parts";
import { ContactButtons } from "@/screens/classes/overview/people";
import { avatarUri } from "@/screens/classes/overview/types";
import { dialable, type ReportRow, type ReportTotals } from "@/screens/classes/reports/types";

/** Green from 80 %, amber from 50 %, as the website colours its percentage cells */
function completionTone(pct: number): Tone {
  if (pct >= 80) return "success";
  if (pct >= 50) return "warning";
  return "neutral";
}

function attendanceTone(pct: number): Tone {
  if (pct >= 80) return "info";
  if (pct >= 50) return "warning";
  return "danger";
}

/**
 * One teacher's month: the website's table row as a card, the numeric columns in a grid. Beside the serial and
 * the photo a 360 px phone has little width left, so the call and WhatsApp buttons stand one above the other,
 * the name may take two lines and the teacher ID and the phone get a line each.
 */
export const ReportRowCard = React.memo(function ReportRowCard({ row }: { row: ReportRow }) {
  const { c } = useTheme();
  const phone = dialable(row.phoneNumber);

  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: 14, gap: 12 }}>
      <Row gap={10}>
        <T variant="caption" color="faint" weight="800" style={{ width: 24, textAlign: "center" }}>
          {row.serial}
        </T>
        <Avatar uri={avatarUri(row.avatar)} name={row.teacherName} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={2}>
            {row.teacherName}
          </T>
          <T variant="caption" color="faint" numberOfLines={1} style={{ fontFamily: "monospace" }}>
            {row.teacherId}
          </T>
          {phone ? (
            <Row gap={4} align="flex-start">
              <Icon name="phone" size={10} color={c.textFaint} style={{ marginTop: 3 }} />
              <T variant="caption" color="faint" numberOfLines={1} style={{ flexShrink: 1, fontFamily: "monospace" }}>
                {phone}
              </T>
            </Row>
          ) : null}
          <Badge label={`Active days ${row.activeDays} / ${row.totalDays}`} tone="primary" style={{ marginTop: 4 }} />
        </View>
        <ContactButtons phone={phone ?? undefined} name={row.teacherName} stacked />
      </Row>
      <MiniStatGrid
        columns={5}
        items={[
          { label: "Total", value: row.totalClasses, tone: "violet" },
          { label: "Complete", value: row.completedClasses, tone: "success" },
          { label: "Remaining", value: row.remainingClasses, tone: row.remainingClasses > 0 ? "danger" : undefined },
          { label: "Sched", value: row.scheduledClasses, tone: "violet" },
          { label: "Live", value: row.inProgressClasses, tone: row.inProgressClasses > 0 ? "warning" : undefined },
          { label: "Avg/Day", value: row.averageClass },
          { label: "Comp %", value: `${row.classPercentage}%`, tone: completionTone(row.classPercentage) },
          { label: "Present", value: row.studentAttendance, tone: "info" },
          { label: "Absent", value: row.studentAbsent, tone: "danger" },
          { label: "Att. %", value: `${row.attendancePercentage}%`, tone: attendanceTone(row.attendancePercentage) },
        ]}
      />
    </View>
  );
});

/** The website's table footer: the month's totals across all teachers on show */
export function ReportTotalsCard({ totals }: { totals: ReportTotals }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.surfaceAlt, borderRadius: radius.lg, borderWidth: 2, borderColor: c.borderStrong, padding: 14, gap: 12 }}>
      <Row justify="space-between">
        <T variant="title">Total / summary</T>
        <Badge label={`${totals.activeDays} active days`} tone="primary" />
      </Row>
      <MiniStatGrid
        columns={5}
        items={[
          { label: "Total", value: totals.totalClasses, tone: "violet" },
          { label: "Complete", value: totals.completed, tone: "success" },
          { label: "Remaining", value: totals.remaining, tone: "danger" },
          { label: "Sched", value: totals.scheduled, tone: "violet" },
          { label: "Live", value: totals.inProgress, tone: "warning" },
          { label: "Avg/Day", value: totals.averagePerDay },
          { label: "Comp %", value: `${totals.completionRate}%`, tone: "success" },
          { label: "Present", value: totals.present, tone: "info" },
          { label: "Absent", value: totals.absent, tone: "danger" },
          { label: "Att. %", value: `${totals.attendanceRate}%`, tone: "info" },
        ]}
      />
    </View>
  );
}

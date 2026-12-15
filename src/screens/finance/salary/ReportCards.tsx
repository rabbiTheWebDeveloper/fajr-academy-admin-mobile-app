import React, { memo } from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Card, Icon, Row, T } from "@/ui";
import { MonthChip, Money, SalaryStatusBadge, TeacherCell } from "@/screens/finance/salary/parts";
import { adjustmentText, dateLabel, rateText, salaryTypeLabel, type ReportSummary, type TeacherRow } from "@/screens/finance/lib/salary-report";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const partDetail = (row: TeacherRow) => (row.status === "partial" ? `${row.paidCount}/${row.months.length}` : undefined);

/** Many months at once: one teacher with total, paid and due, each month as a chip. Tap for every month's details. */
export const TeacherCard = memo(function TeacherCard({ row, withYear, onOpen }: { row: TeacherRow; withYear: boolean; onOpen: (row: TeacherRow) => void }) {
  const { c } = useTheme();
  return (
    <Card padding={14} onPress={() => onOpen(row)} style={{ gap: 10 }}>
      <Row align="flex-start" gap={8}>
        <TeacherCell teacher={row.teacher} />
        <SalaryStatusBadge status={row.status} detail={partDetail(row)} />
      </Row>
      <View style={{ flexDirection: "row", borderRadius: radius.md, backgroundColor: c.surfaceAlt, padding: 10 }}>
        {(
          [
            ["Total", row.total, "default"],
            ["Paid", row.paid, "paid"],
            ["Due", row.due, "due"],
          ] as const
        ).map(([label, amount, tone]) => (
          <View key={label} style={{ flex: 1, alignItems: "center", gap: 2 }}>
            <T variant="caption" color="muted">
              {label}
            </T>
            <Money amount={amount} tone={tone} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {row.months.map((m) => (
          <MonthChip key={m._id} month={m} withYear={withYear} />
        ))}
      </View>
      <Row gap={4}>
        <T variant="smallStrong" color="primary">
          Show month details
        </T>
        <Icon name="chevron-right" size={14} color={c.primaryText} />
      </Row>
    </Card>
  );
});

/** One month: a teacher's salary for that month, how it was set, and whether it was paid */
export const MonthRecordCard = memo(function MonthRecordCard({ row, index }: { row: TeacherRow; index: number }) {
  const { c } = useTheme();
  const m = row.months[0];
  const adjustments = adjustmentText(m);
  return (
    <Card padding={14} style={{ gap: 10 }}>
      <Row align="flex-start" gap={8}>
        <T variant="caption" color="faint" style={{ paddingTop: 3 }}>
          {index + 1}
        </T>
        <TeacherCell teacher={row.teacher} note={m.notes} />
        <SalaryStatusBadge status={m.status} />
      </Row>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt, padding: 10 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="caption" color="muted">
            {salaryTypeLabel(m.salaryType)} · {plural(m.totalStudents, "student")}
          </T>
          <T variant="caption" color="muted" numberOfLines={1}>
            {rateText(m)}
          </T>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Money amount={m.amount} variant="title" />
          {adjustments ? (
            <T variant="caption" color="muted">
              {adjustments}
            </T>
          ) : null}
        </View>
      </View>
      {m.invoiceId || m.status === "paid" ? (
        <T variant="caption" color="muted" selectable>
          {[m.invoiceId, m.status === "paid" ? `Paid ${dateLabel(m.paidAt)}` : null].filter(Boolean).join(" · ")}
        </T>
      ) : null}
    </Card>
  );
});

/** The totals under the list: total, paid and due, and the paid / due counts */
export function TotalsCard({ summary, teachers, singleMonth }: { summary: ReportSummary; teachers: number; singleMonth: boolean }) {
  return (
    <Card tone="neutral" padding={14} style={{ gap: 6 }}>
      <Row justify="space-between" align="flex-start" gap={12}>
        <View>
          <T variant="bodyStrong">Total</T>
          <T variant="caption" color="muted">
            {plural(teachers, "teacher")}
            {singleMonth ? ` · ${plural(summary.students, "student")}` : ` · ${plural(summary.records, "record")}`}
          </T>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Money amount={summary.total} variant="title" />
          <Row gap={4}>
            <Money amount={summary.paid} tone="paid" variant="caption" />
            <T variant="caption" color="muted">
              paid ·
            </T>
            <Money amount={summary.due} tone="due" variant="caption" />
            <T variant="caption" color="muted">
              due
            </T>
          </Row>
        </View>
      </Row>
      <T variant="caption" color="muted">
        {summary.paidRecords} paid · {summary.dueRecords} due
      </T>
    </Card>
  );
}

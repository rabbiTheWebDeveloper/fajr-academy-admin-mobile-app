import React from "react";
import { Pressable, ScrollView, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Card, Icon, ProgressBar, Row, SectionHeader, StatTile, T, TileGrid } from "@/ui";
import { formatTaka, monthLabel, paidShare, shortMonthLabel, type MonthTotal, type ReportSummary } from "@/screens/finance/lib/salary-report";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** The four headline numbers: teachers, total, paid (with the paid share) and due */
export function SummaryTiles({ summary, singleMonth, months }: { summary?: ReportSummary; singleMonth: boolean; months: number }) {
  const share = summary ? paidShare(summary.paid, summary.total) : undefined;
  const value = (text: string | undefined) => text ?? "—";
  return (
    <TileGrid>
      <StatTile
        label="Teachers"
        value={value(summary ? String(summary.teachers) : undefined)}
        sub={summary ? (singleMonth ? `${plural(summary.students, "student")} taught` : plural(summary.records, "salary record")) : undefined}
        icon="users"
        gradient="blue"
      />
      <StatTile
        label={singleMonth ? "Month total" : "Total salary"}
        value={value(summary ? formatTaka(summary.total) : undefined)}
        sub={singleMonth ? "Salary for the month" : summary ? `Over ${plural(months, "month")}` : undefined}
        mIcon="cash-multiple"
        gradient="violet"
      />
      <StatTile label="Paid" value={value(summary ? formatTaka(summary.paid) : undefined)} sub={summary ? `${share}% of the total paid` : undefined} icon="check-circle" gradient="emerald" />
      <StatTile
        label="Due"
        value={value(summary ? formatTaka(summary.due) : undefined)}
        sub={
          summary
            ? summary.dueRecords === 0
              ? "Nothing due"
              : singleMonth
                ? `${plural(summary.dueRecords, "teacher")} not paid yet`
                : plural(summary.dueRecords, "unpaid salary record")
            : undefined
        }
        icon="clock"
        gradient="amber"
      />
    </TileGrid>
  );
}

/** One card per month in the report: total, how much of it is paid, what is still due. A card opens that month. */
export function MonthOverview({ months, onOpen }: { months: MonthTotal[]; onOpen: (month: string) => void }) {
  const { c } = useTheme();
  if (months.length === 0) return null;
  return (
    <Card style={{ gap: 12 }}>
      <SectionHeader title="Month by month" subtitle="Open a month to see it on its own" icon="calendar" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {months.map((m) => {
          const share = paidShare(m.paid, m.total);
          return (
            <Pressable
              key={m.month}
              onPress={() => onOpen(m.month)}
              accessibilityRole="button"
              accessibilityLabel={`Open ${monthLabel(m.month)}: ${formatTaka(m.total)} total, ${share}% paid`}
              android_ripple={{ color: c.border }}
              style={({ pressed }) => ({ width: 176, padding: 12, gap: 6, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt, opacity: pressed ? 0.85 : 1 })}
            >
              <Row justify="space-between">
                <T variant="smallStrong" color="muted">
                  {shortMonthLabel(m.month)}
                </T>
                <T variant="caption" color="muted">
                  {plural(m.teachers, "teacher")}
                </T>
              </Row>
              <T variant="title">{formatTaka(m.total)}</T>
              <ProgressBar value={share} tone="success" height={6} />
              <Row justify="space-between" gap={6}>
                <T variant="caption" color="success">
                  {share}% paid
                </T>
                <T variant="caption" color={m.due > 0 ? "warning" : "muted"} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {m.due > 0 ? `${formatTaka(m.due)} due` : "Nothing due"}
                </T>
              </Row>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <T variant="caption" color="primary">
                  Open month
                </T>
                <Icon name="arrow-right" size={12} color={c.primaryText} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Card>
  );
}

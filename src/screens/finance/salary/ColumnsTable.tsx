import React from "react";
import { Pressable, ScrollView, View, type ViewStyle } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { Card, T } from "@/ui";
import { Money, SalaryStatusBadge } from "@/screens/finance/salary/parts";
import { formatTaka, monthLabel, shortMonthLabel, type MonthTotal, type ReportSummary, type TeacherRow } from "@/screens/finance/lib/salary-report";

const NUM_W = 36;
const TEACHER_W = 180;
const MONTH_W = 104;
const MONEY_W = 110;
const STATUS_W = 130;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * The "Month columns" layout: one row per teacher and a column per month, as a table that scrolls sideways.
 * It is a genuinely numeric report, so the phone keeps it a table. Tap a row for every month's details.
 */
export default function ColumnsTable({ rows, months, monthTotals, summary, onOpen }: { rows: TeacherRow[]; months: string[]; monthTotals: MonthTotal[]; summary: ReportSummary; onOpen: (row: TeacherRow) => void }) {
  const { c } = useTheme();
  const cell = (width: number, align: "left" | "right" = "left"): ViewStyle => ({ width, paddingHorizontal: 8, paddingVertical: 10, justifyContent: "center", alignItems: align === "right" ? "flex-end" : "flex-start" });
  const head = (label: string, width: number, align: "left" | "right" = "left") => (
    <View key={label} style={cell(width, align)}>
      <T variant="label" color="muted" numberOfLines={1}>
        {label}
      </T>
    </View>
  );

  return (
    <Card padding={0} style={{ overflow: "hidden" }}>
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          <View style={{ flexDirection: "row", backgroundColor: c.surfaceAlt, borderBottomWidth: 1, borderBottomColor: c.border }}>
            {head("#", NUM_W)}
            {head("Teacher", TEACHER_W)}
            {months.map((m) => head(shortMonthLabel(m), MONTH_W, "right"))}
            {head("Total", MONEY_W, "right")}
            {head("Paid", MONEY_W, "right")}
            {head("Due", MONEY_W, "right")}
            {head("Status", STATUS_W)}
          </View>

          {rows.map((row, index) => (
            <Pressable
              key={row.teacher._id}
              onPress={() => onOpen(row)}
              accessibilityRole="button"
              accessibilityLabel={`${row.teacher.fullName || "Teacher"}: ${formatTaka(row.total)} total. Open details`}
              android_ripple={{ color: c.border }}
              style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: c.border }}
            >
              <View style={cell(NUM_W)}>
                <T variant="caption" color="muted">
                  {index + 1}
                </T>
              </View>
              <View style={cell(TEACHER_W)}>
                <T variant="smallStrong" numberOfLines={1}>
                  {row.teacher.fullName || "Unnamed teacher"}
                </T>
                <T variant="caption" color="muted" numberOfLines={1}>
                  {row.teacher.teacherId || "—"}
                </T>
              </View>
              {months.map((month) => {
                const m = row.months.find((item) => item.month === month);
                if (!m) {
                  return (
                    <View key={month} style={cell(MONTH_W, "right")} accessibilityLabel={`${monthLabel(month)}: no salary record`}>
                      <T variant="small" color="faint">
                        —
                      </T>
                    </View>
                  );
                }
                const paid = m.status === "paid";
                return (
                  <View key={month} style={cell(MONTH_W, "right")}>
                    <T variant={paid ? "small" : "smallStrong"} color={paid ? "text" : "warning"} numberOfLines={1}>
                      {formatTaka(m.amount)}
                    </T>
                    <T variant="caption" color={paid ? "success" : "warning"} weight="700">
                      {paid ? "PAID" : "DUE"}
                    </T>
                  </View>
                );
              })}
              <View style={cell(MONEY_W, "right")}>
                <Money amount={row.total} />
                <T variant="caption" color="muted">
                  {plural(row.months.length, "month")}
                </T>
              </View>
              <View style={cell(MONEY_W, "right")}>
                <Money amount={row.paid} tone="paid" />
              </View>
              <View style={cell(MONEY_W, "right")}>
                <Money amount={row.due} tone="due" />
              </View>
              <View style={cell(STATUS_W)}>
                <SalaryStatusBadge status={row.status} detail={row.status === "partial" ? `${row.paidCount}/${row.months.length}` : undefined} />
              </View>
            </Pressable>
          ))}

          <View style={{ flexDirection: "row", backgroundColor: c.surfaceAlt, borderTopWidth: 1, borderTopColor: c.borderStrong }}>
            <View style={cell(NUM_W)} />
            <View style={cell(TEACHER_W)}>
              <T variant="smallStrong">Total</T>
              <T variant="caption" color="muted">
                {plural(rows.length, "teacher")} · {plural(summary.records, "record")}
              </T>
            </View>
            {months.map((month) => (
              <View key={month} style={cell(MONTH_W, "right")}>
                <Money amount={monthTotals.find((t) => t.month === month)?.total ?? 0} />
              </View>
            ))}
            <View style={cell(MONEY_W, "right")}>
              <Money amount={summary.total} />
            </View>
            <View style={cell(MONEY_W, "right")}>
              <Money amount={summary.paid} tone="paid" />
            </View>
            <View style={cell(MONEY_W, "right")}>
              <Money amount={summary.due} tone="due" />
            </View>
            <View style={cell(STATUS_W)} />
          </View>
        </View>
      </ScrollView>
    </Card>
  );
}

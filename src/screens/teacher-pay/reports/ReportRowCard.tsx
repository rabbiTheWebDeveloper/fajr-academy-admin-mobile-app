import React, { useState } from "react";
import { Pressable, View } from "react-native";

import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { formatMoney, titleCase } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius, type Tone } from "@/theme/palette";
import { Avatar, Badge, Button, Card, Divider, IconButton, Row, T } from "@/ui";
import { SalaryLockBadge } from "@/screens/teacher-pay/parts/SalaryLockBadge";
import { whatsappNumber } from "@/screens/teacher-pay/lib/money";
import type { SalaryReportRow } from "@/screens/teacher-pay/lib/types";

const PERFORMANCE_TONE: Record<string, Tone> = { Excellent: "success", Good: "info", Average: "warning", Poor: "danger" };

interface ReportRowCardProps {
  row: SalaryReportRow;
  onGenerate: (row: SalaryReportRow) => void;
}

/**
 * A label over a figure. The label may take two lines (four tiles share a 360 dp row, leaving about 48 px each),
 * and the figure is pushed to the bottom so the values of side-by-side tiles stay level when one label wraps.
 */
function Figure({ label, value, color, strong }: { label: string; value: string; color?: "success" | "danger" | "primary" | "text"; strong?: boolean }) {
  return (
    <View style={{ flex: 1, minWidth: 0, justifyContent: "space-between" }}>
      <T variant="caption" color="faint" numberOfLines={2}>
        {label}
      </T>
      <T variant={strong ? "bodyStrong" : "smallStrong"} color={color} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </T>
    </View>
  );
}

/** One teacher's line of the monthly salary report (the website's 14-column table row) */
function ReportRowCard({ row, onGenerate }: ReportRowCardProps) {
  const { c } = useTheme();
  const [idsOpen, setIdsOpen] = useState(false);
  const hasPhone = !!row.phoneNumber && row.phoneNumber !== "—";

  return (
    <Card style={{ gap: 12 }} padding={14}>
      <Row gap={12} align="flex-start">
        <View style={{ alignItems: "center", gap: 4 }}>
          <Avatar uri={row.avatar} name={row.teacherName} size={42} />
          <T variant="caption" color="faint">
            #{row.serial}
          </T>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="title" numberOfLines={2}>
            {row.teacherName}
          </T>
          {/* ID and phone get a line each: side by side they do not fit next to the Generate button on a 360 dp phone */}
          <T variant="small" color="muted" numberOfLines={1}>
            {row.teacherId}
          </T>
          <T variant="small" color="muted" numberOfLines={1}>
            {row.phoneNumber}
          </T>
          <Row gap={6} wrap style={{ marginTop: 4 }}>
            <Badge label={titleCase(row.salaryType)} tone="violet" style={{ maxWidth: 170 }} />
            <Badge label={row.overallPerformance} tone={PERFORMANCE_TONE[row.overallPerformance] ?? "neutral"} />
            {row.lockState ? <SalaryLockBadge state={row.lockState} classPercentage={row.classPercentage ?? null} /> : null}
          </Row>
          {row.classPercentage !== undefined ? (
            <T variant="caption" color={row.classPercentage === null ? "faint" : row.classPercentage < 90 ? "danger" : "success"}>
              Class %: {row.classPercentage === null ? "—" : `${row.classPercentage}% (${row.countedClasses ?? 0}/${row.routineClasses ?? 0})`}
            </T>
          ) : null}
        </View>
        {row.isGenerated ? (
          <Badge label="Done" tone="success" icon="check-circle" />
        ) : (
          <Button title="Generate" icon="plus" size="sm" variant="secondary" onPress={() => onGenerate(row)} accessibilityLabel={`Generate salary record for ${row.teacherName}`} />
        )}
      </Row>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1, padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
          <Figure label="Class" value={String(row.totalClasses)} />
        </View>
        <View style={{ flex: 1, padding: 10, borderRadius: radius.md, backgroundColor: c.primarySoft }}>
          <Figure label="Student" value={String(row.totalStudents)} color="primary" />
        </View>
        <View style={{ flex: 1, padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
          <Figure label="Paid Count" value={String(row.studentPaidCount)} />
        </View>
        <View style={{ flex: 1, padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
          <Figure label="Att. %" value={`${row.attendancePercentage}%`} />
        </View>
      </View>

      <Pressable onPress={() => setIdsOpen((v) => !v)} onLongPress={() => void copyText(row.studentPaidIds, "Paid IDs copied")} accessibilityRole="button" accessibilityLabel="Paid student IDs. Tap to show all, hold to copy">
        <T variant="caption" color="faint">
          Paid IDs
        </T>
        <T variant="small" color="muted" numberOfLines={idsOpen ? undefined : 1}>
          {row.studentPaidIds}
        </T>
      </Pressable>

      <Divider />

      <Row gap={10}>
        <Figure label="Paid Amt" value={formatMoney(row.studentPaymentCompleted)} color="success" />
        <Figure label="Due Amt" value={formatMoney(row.studentPaymentDue)} color="danger" />
        <Figure label="Base" value={formatMoney(row.baseSalary)} />
      </Row>

      <Row justify="space-between" gap={10} style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
        <View style={{ flex: 1 }}>
          <T variant="label" color="faint">
            Total Salary
          </T>
          <T variant="h2" numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(row.calculatedTotalSalary)}
          </T>
        </View>
        {hasPhone ? (
          <>
            <IconButton icon="phone" background={c.surface} accessibilityLabel={`Call ${row.teacherName}`} onPress={() => void callPhone(row.phoneNumber)} />
            <IconButton icon="message-circle" background={c.surface} accessibilityLabel={`WhatsApp ${row.teacherName}`} onPress={() => void openWhatsApp(whatsappNumber(row.phoneNumber))} />
          </>
        ) : null}
      </Row>
    </Card>
  );
}

export default React.memo(ReportRowCard);

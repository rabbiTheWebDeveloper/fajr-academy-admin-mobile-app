import React from "react";
import { View } from "react-native";

import { copyText } from "@/lib/device";
import { formatMoney } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Button, Card, Divider, Icon, IconButton, Row, T } from "@/ui";
import type { TeacherSalaryRecord } from "@/screens/teacher-pay/lib/types";
import { academyMonthKey } from "@/lib/format";
import { SalaryLockBadge, lockStateOf } from "@/screens/teacher-pay/parts/SalaryLockBadge";
import { SALARY_LOCK_THRESHOLD } from "@/screens/teacher-pay/lib/salary-lock";

interface SalaryCardProps {
  salary: TeacherSalaryRecord;
  /** This record's approval is running */
  approving: boolean;
  /** Another save is running somewhere on the page */
  busy: boolean;
  onApprove: (salary: TeacherSalaryRecord) => void;
  onMore: (salary: TeacherSalaryRecord) => void;
}

/** One salary record, as the website's salary card shows it */
function SalaryCard({ salary, approving, busy, onApprove, onMore }: SalaryCardProps) {
  const { c } = useTheme();
  const teacher = salary.teacher;
  const paid = salary.status === "paid";
  const monthly = salary.salaryType === "monthly";

  return (
    <Card padding={0} onPress={() => onMore(salary)}>
      <Row gap={12} align="flex-start" style={{ padding: 14, backgroundColor: c.surfaceAlt, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }}>
        <Avatar uri={teacher?.avatar} name={teacher?.fullName || "T"} size={46} />
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <T variant="title" numberOfLines={2}>
            {teacher?.fullName || "Unknown Teacher"}
          </T>
          <Row gap={6} wrap>
            <Badge label={teacher?.teacherId || "No ID"} tone="neutral" />
            <Badge label={`Month: ${salary.month}`} tone="info" />
          </Row>
        </View>
        {paid ? <Badge label="Paid" tone="success" icon="check-circle" /> : <Badge label="Pending" tone="warning" icon="clock" />}
      </Row>

      <View style={{ padding: 14, gap: 12 }}>
        <Row align="flex-start" gap={12}>
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="label" color="faint">
              Contact Info
            </T>
            <Row gap={6}>
              <Icon name="phone" size={13} color={c.textFaint} />
              <T variant="small" color="muted" numberOfLines={1} style={{ flex: 1 }}>
                {teacher?.phone || "N/A"}
              </T>
            </Row>
            <Row gap={6}>
              <Icon name="mail" size={13} color={c.textFaint} />
              <T variant="small" color="muted" numberOfLines={1} style={{ flex: 1 }}>
                {teacher?.email || "N/A"}
              </T>
            </Row>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="label" color="faint">
              Calculation Base
            </T>
            <Row gap={6}>
              <Icon name="credit-card" size={13} color={c.textFaint} />
              <T variant="smallStrong" numberOfLines={1} style={{ flex: 1 }}>
                {monthly ? "Fixed Monthly" : "Student Percentage"}
              </T>
            </Row>
            <T variant="small" color="muted">
              {monthly ? `Basic: ${formatMoney(salary.baseValue)}` : `${salary.baseValue ?? 0}% of ${formatMoney(salary.totalStudentFees)}`}
            </T>
          </View>
        </Row>

        {salary.notes ? (
          <View style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
            <T variant="small" color="muted" style={{ fontStyle: "italic" }}>
              Note: {salary.notes}
            </T>
          </View>
        ) : null}

        {!paid ? (
          <Row gap={10} style={{ padding: 10, borderRadius: radius.md, backgroundColor: salary.locked ? c.dangerSoft : c.surfaceAlt }}>
            <View style={{ flex: 1 }}>
              <T variant="label" color="faint">
                Class Percentage
              </T>
              <T variant="title" color={salary.classPercentage === null || salary.classPercentage === undefined ? "faint" : salary.classPercentage < SALARY_LOCK_THRESHOLD ? "danger" : "success"}>
                {salary.classPercentage === null || salary.classPercentage === undefined ? "No routine" : `${salary.classPercentage}%`}
              </T>
            </View>
            <SalaryLockBadge state={lockStateOf(salary, academyMonthKey())} classPercentage={salary.classPercentage ?? null} />
          </Row>
        ) : null}

        {paid && salary.invoiceId ? (
          <Row gap={10} style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.primarySoft }}>
            <View style={{ flex: 1 }}>
              <T variant="label" color="primary">
                Invoice ID
              </T>
              <T variant="mono" selectable>
                {salary.invoiceId}
              </T>
            </View>
            <IconButton icon="copy" color={c.primary} accessibilityLabel="Copy invoice ID" onPress={() => void copyText(salary.invoiceId || "", "Invoice ID copied")} />
          </Row>
        ) : null}

        <Divider />

        <Row justify="space-between" gap={10}>
          <View style={{ flex: 1 }}>
            <T variant="label" color="faint">
              Total Payout
            </T>
            <T variant="h2" color="primary" numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(salary.calculatedAmount)}
            </T>
          </View>
          {!paid ? <Button title="Approve" icon="file-text" variant="success" size="sm" loading={approving} disabled={busy && !approving} onPress={() => onApprove(salary)} /> : null}
          <IconButton icon="more-vertical" background={c.surfaceAlt} accessibilityLabel={`More actions for ${teacher?.fullName || "this record"}`} onPress={() => onMore(salary)} />
        </Row>
      </View>
    </Card>
  );
}

export default React.memo(SalaryCard);

import React from "react";
import { View } from "react-native";

import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { Button, ButtonRow, Card, Divider, Row, Sheet, T } from "@/ui";
import { Money, SalaryStatusBadge, TeacherCell } from "@/screens/finance/salary/parts";
import { adjustmentText, dateLabel, formatTaka, monthLabel, rateText, salaryTypeLabel, type TeacherRow } from "@/screens/finance/lib/salary-report";

/** A Bangladeshi number as WhatsApp wants it: "01712…" -> "8801712…" */
const whatsappNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") && digits.length === 11 ? `88${digits}` : digits;
};

/** Every month of one teacher, newest first, with how the salary was set and how it was paid */
export default function TeacherDetailsSheet({ row, visible, onClose }: { row: TeacherRow | null; visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  if (!row) return null;
  const months = [...row.months].reverse();
  const { teacher } = row;

  return (
    <Sheet visible={visible} onClose={onClose} title={teacher.fullName || "Unnamed teacher"} subtitle={`${row.paidCount} of ${row.months.length} ${row.months.length === 1 ? "month" : "months"} paid`} full>
      <Row align="flex-start" gap={8}>
        <TeacherCell teacher={teacher} />
        <SalaryStatusBadge status={row.status} detail={row.status === "partial" ? `${row.paidCount}/${row.months.length}` : undefined} />
      </Row>

      <View style={{ flexDirection: "row", borderRadius: 12, backgroundColor: c.surfaceAlt, padding: 10 }}>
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

      {teacher.phone || teacher.email ? (
        <View style={{ gap: 8 }}>
          {teacher.phone ? (
            <View style={{ gap: 6 }}>
              <T variant="small" color="muted" selectable>
                Phone: {teacher.phone}
              </T>
              <ButtonRow>
                <Button title="Call" icon="phone" size="sm" variant="secondary" onPress={() => void callPhone(teacher.phone)} />
                <Button title="WhatsApp" icon="message-circle" size="sm" variant="secondary" onPress={() => void openWhatsApp(whatsappNumber(teacher.phone))} />
              </ButtonRow>
            </View>
          ) : null}
          {teacher.email ? (
            <Row gap={8}>
              <T variant="small" color="muted" selectable numberOfLines={1} style={{ flex: 1 }}>
                Email: {teacher.email}
              </T>
              <Button title="Copy" icon="copy" size="sm" variant="ghost" onPress={() => void copyText(teacher.email, "Email copied")} />
            </Row>
          ) : null}
        </View>
      ) : null}

      <Divider />

      {months.map((m) => {
        const adjustments = adjustmentText(m);
        return (
          <Card key={m._id} padding={12} style={{ gap: 8 }}>
            <Row justify="space-between">
              <T variant="bodyStrong">{monthLabel(m.month)}</T>
              <SalaryStatusBadge status={m.status} />
            </Row>
            <Row justify="space-between" align="flex-end" gap={10}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="caption" color="muted">
                  {salaryTypeLabel(m.salaryType)} · {m.totalStudents} {m.totalStudents === 1 ? "student" : "students"}
                </T>
                <T variant="caption" color="muted">
                  {rateText(m)}
                </T>
              </View>
              <T variant="title">{formatTaka(m.amount)}</T>
            </Row>
            {adjustments ? (
              <T variant="caption" color="muted" style={{ textAlign: "right" }}>
                {adjustments}
              </T>
            ) : null}
            {m.invoiceId || m.status === "paid" ? (
              <>
                <Divider />
                <T variant="caption" color="muted" selectable>
                  {[m.invoiceId, m.status === "paid" ? `Paid ${dateLabel(m.paidAt)}` : null].filter(Boolean).join(" · ")}
                </T>
              </>
            ) : null}
            {m.notes ? (
              <T variant="caption" color="muted" style={{ fontStyle: "italic" }}>
                Note: {m.notes}
              </T>
            ) : null}
          </Card>
        );
      })}
    </Sheet>
  );
}

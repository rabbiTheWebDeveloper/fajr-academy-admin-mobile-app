import React, { useMemo } from "react";
import { View } from "react-native";

import { absoluteUrl } from "@/api/client";
import { academyMonthKey, formatDate, formatMoney, shiftMonthKey } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Avatar, Badge, ErrorState, Icon, LoadingView, Row, Sheet, T, type IconName } from "@/ui";
import { monthLabel, type Student } from "@/screens/students/parts/shared";

interface Payment {
  _id: string;
  month?: string;
  status?: string;
  amount?: number;
  paymentMethod?: string;
  createdAt?: string;
  mrNumber?: string;
}

/** Every month from admission (or the record's creation) to this month, newest first: the website's getTimelineMonths */
function timelineMonths(student: Student): string[] {
  const startDate = student.admissionDate || student.createdAt;
  const now = academyMonthKey();
  let start = startDate ? academyMonthKey(new Date(startDate)) : now;
  if (!/^\d{4}-\d{2}$/.test(start) || start > now) start = "";
  const keys: string[] = [];
  if (start) {
    for (let key = start; key <= now; key = shiftMonthKey(key, 1)) keys.push(key);
  } else {
    for (let i = -5; i <= 0; i++) keys.push(shiftMonthKey(now, i));
  }
  return keys.reverse().map(monthLabel);
}

/** "Payment History" (website PaymentHistoryModal): the monthly fee of each month since admission, paid / pending / unpaid */
export function PaymentHistorySheet({ student, onClose }: { student: Student; onClose: () => void }) {
  const { c } = useTheme();
  const { data, loading, error, retry } = useFetch<{ success?: boolean; payments?: Payment[] }>("/api/payments", { studentId: student._id, limit: 100 }, { refetchOnFocus: false });
  const payments = useMemo(() => (data?.success ? (data.payments ?? []) : []), [data]);
  const months = useMemo(() => timelineMonths(student), [student]);

  return (
    <Sheet visible full onClose={onClose} title="Payment History" subtitle={[student.fullName, student.studentId].filter(Boolean).join(" · ")}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: c.primarySoft }}>
        {student.teacherInfo ? (
          <>
            <Avatar uri={student.teacherInfo.avatar ? absoluteUrl(student.teacherInfo.avatar) : null} name={student.teacherInfo.name} size={40} />
            <View style={{ flex: 1 }}>
              <T variant="label" color="primary">
                Assigned Teacher
              </T>
              <T variant="bodyStrong">{student.teacherInfo.name}</T>
            </View>
          </>
        ) : (
          <T variant="small" color="muted" style={{ fontStyle: "italic" }}>
            No assigned teacher found for this student.
          </T>
        )}
      </View>

      {loading && !data ? (
        <LoadingView label="Loading payment records..." />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={retry} compact />
      ) : (
        <View>
          {months.map((month, index) => {
            const payment = payments.find((p) => p.month === month);
            const paid = payment?.status === "completed";
            const pending = payment?.status === "pending";
            const amount = payment ? payment.amount : student.monthlyFee || 0;
            let title = `Unpaid — ${formatMoney(amount)}`;
            let description = `Monthly tuition fee for ${month} is unpaid.`;
            let tone: Tone = "danger";
            let icon: IconName = "x";
            if (payment && paid) {
              title = `Paid — ${formatMoney(amount)}`;
              description = `Paid via ${payment.paymentMethod?.replace("-", " ") || "other"} on ${formatDate(payment.createdAt)}. ${payment.mrNumber ? `MR: ${payment.mrNumber}` : ""}`;
              tone = "success";
              icon = "check";
            } else if (payment && pending) {
              title = `Pending Approval — ${formatMoney(amount)}`;
              description = `Payment recorded on ${formatDate(payment.createdAt)} is pending admin approval.`;
              tone = "warning";
              icon = "clock";
            }
            const t = toneColors(c, tone);
            const last = index === months.length - 1;
            return (
              <Row key={month} align="flex-start" gap={12}>
                <View style={{ alignItems: "center", alignSelf: "stretch" }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: paid || pending ? t.solid : t.bg, borderWidth: 2, borderColor: t.solid }}>
                    <Icon name={icon} size={12} color={paid || pending ? "#ffffff" : t.fg} />
                  </View>
                  {last ? null : <View style={{ flex: 1, width: 2, backgroundColor: c.border, marginVertical: 2 }} />}
                </View>
                <View style={{ flex: 1, gap: 4, paddingBottom: last ? 0 : 16 }}>
                  <T variant="smallStrong" color="muted">
                    {month}
                  </T>
                  <Badge label={title} tone={tone} />
                  <T variant="caption" color="muted">
                    {description.trim()}
                  </T>
                </View>
              </Row>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}

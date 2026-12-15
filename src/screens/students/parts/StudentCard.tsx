import React from "react";
import { ActivityIndicator, View } from "react-native";

import { absoluteUrl } from "@/api/client";
import { formatDate, formatMoney } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Card, Divider, Icon, Row, T } from "@/ui";
import { PhoneLine, StudentAvatar, UserStamp } from "@/screens/students/parts/bits";
import { courseTitleOf, formatCustomDateTime, stampUpdatedAt, statusTone, wasUpdatedByOffice, type PersonInfo, type Student } from "@/screens/students/parts/shared";

interface Props {
  student: Student;
  /** Row number across pages (the website's "Sl" column) */
  serial: number;
  /** "November 2026": the month the payment badge is for */
  month: string;
  /** Its DELETE request is running: the card is dimmed and shows a spinner */
  deleting?: boolean;
  onPress: (student: Student) => void;
}

function Staff({ label, person }: { label: string; person?: PersonInfo | null }) {
  return (
    <View style={{ flex: 1, gap: 4, minWidth: 0 }}>
      <T variant="label" color="faint">
        {label}
      </T>
      {person ? (
        <Row gap={6}>
          <Avatar uri={person.avatar ? absoluteUrl(person.avatar) : null} name={person.name} size={22} />
          <T variant="smallStrong" numberOfLines={1} style={{ flex: 1 }}>
            {person.name}
          </T>
        </Row>
      ) : (
        <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
          Unassigned
        </T>
      )}
    </View>
  );
}

/** The selected month's fee: Paid (amount and method), Pending, or Unpaid */
function PaymentBadge({ student, month }: { student: Student; month: string }) {
  const info = student.paymentInfo;
  if (!info) return <Badge label={`${month}: Unpaid`} tone="danger" />;
  if (info.status === "completed") {
    return <Badge label={`${month}: Paid ${formatMoney(info.amount)}${info.paymentMethod ? ` (${info.paymentMethod.replace("-", " ")})` : ""}`} tone="success" icon="check" />;
  }
  return <Badge label={`${month}: Pending ${formatMoney(info.amount)}`} tone="warning" icon="clock" />;
}

/** One student in the list: the website's table row as a card. Tapping it opens the row's actions. */
export const StudentCard = React.memo(function StudentCard({ student: s, serial, month, deleting, onPress }: Props) {
  const { c } = useTheme();
  const course = courseTitleOf(s);
  return (
    <Card onPress={() => onPress(s)} padding={14} style={{ gap: 10, opacity: deleting ? 0.5 : 1 }}>
      <Row align="flex-start" gap={12}>
        <StudentAvatar student={s} size={44} />
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Row gap={6}>
            <T variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
              {s.fullName || "—"}
            </T>
            <T variant="caption" color="faint">
              #{serial}
            </T>
          </Row>
          <Row gap={6} wrap>
            {s.studentId ? <Badge label={s.studentId} tone="primary" /> : null}
            {s.status ? <Badge label={s.status} tone={statusTone(s.status)} /> : null}
          </Row>
        </View>
        {deleting ? <ActivityIndicator size="small" color={c.danger} accessibilityLabel="Deleting student" /> : <Icon name="more-vertical" size={18} color={c.textFaint} />}
      </Row>

      {s.phone || (s.whatsappNumber && s.whatsappNumber !== s.phone) ? (
        <View>
          {s.phone ? <PhoneLine phone={s.phone} /> : null}
          {s.whatsappNumber && s.whatsappNumber !== s.phone ? <PhoneLine phone={s.whatsappNumber} whatsapp /> : null}
        </View>
      ) : null}

      <Divider />

      <View style={{ gap: 3 }}>
        <T variant="smallStrong" numberOfLines={1}>
          {course || "—"}
        </T>
        <Row justify="space-between">
          <T variant="small" color="muted">
            Admission {formatMoney(s.admissionFee ?? 0)}
            {s.admissionDate ? ` (${formatDate(s.admissionDate)})` : ""}
          </T>
          <T variant="small" color="muted">
            Monthly {formatMoney(s.monthlyFee ?? 0)}
          </T>
        </Row>
        {(s.monthlyDue ?? 0) > 0 ? (
          <T variant="smallStrong" color="danger" style={{ textAlign: "right" }}>
            Due: {formatMoney(s.monthlyDue)}
          </T>
        ) : null}
      </View>

      <Row align="flex-start" gap={12}>
        <Staff label="Teacher" person={s.teacherInfo} />
        <Staff label="CRM In Charge" person={s.crmInfo} />
      </Row>

      <PaymentBadge student={s} month={month} />

      <Row gap={12} align="flex-start">
        <View style={{ gap: 2 }}>
          <T variant="caption" color="faint">
            Starting Date
          </T>
          <T variant="smallStrong">{s.classStartingDate ? formatDate(s.classStartingDate) : "—"}</T>
        </View>
        {s.notes ? (
          <View style={{ flex: 1, gap: 2 }}>
            <T variant="caption" color="faint">
              Notes
            </T>
            <T variant="small" color="muted" numberOfLines={2}>
              {s.notes}
            </T>
          </View>
        ) : null}
      </Row>

      <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border }}>
        <UserStamp label="Created" icon="user-plus" user={s.createdBy} when={formatCustomDateTime(s.createdAt)} />
        {wasUpdatedByOffice(s) ? <UserStamp label="Updated" icon="edit-3" user={s.lastUpdatedBy} when={formatCustomDateTime(stampUpdatedAt(s))} /> : null}
      </View>
    </Card>
  );
});

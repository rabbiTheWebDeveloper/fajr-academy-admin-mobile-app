import React from "react";
import { ActivityIndicator, View } from "react-native";

import { absoluteUrl } from "@/api/client";
import { formatDate, formatMoney } from "@/lib/format";
import type { Tone } from "@/theme/palette";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Button, Card, Divider, Icon, Row, T } from "@/ui";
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
  /** Opens the general follow-up history */
  onFollowUp?: (student: Student) => void;
  /** Opens the fee due follow-ups */
  onDueFollowUp?: (student: Student) => void;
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

const LEAD_BADGES: Record<string, { label: string; tone: Tone }> = {
  facebook: { label: "FB Lead", tone: "primary" },
  whatsapp: { label: "WA Lead", tone: "success" },
  website: { label: "Web Lead", tone: "violet" },
};

/** The lead the student came from: "FB Lead: 01700…" */
function LeadBadge({ lead }: { lead: NonNullable<Student["leadAttribution"]> }) {
  const style = LEAD_BADGES[lead.leadSource ?? ""] ?? { label: "Lead", tone: "warning" as const };
  return <Badge label={lead.clientNumber ? `${style.label}: ${lead.clientNumber}` : style.label} tone={style.tone} icon="link-2" />;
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

/** The website's two quick buttons on each row: Follow-up (n) and Due F/U, coloured by what is overdue */
function FollowUpButtons({ s, onFollowUp, onDueFollowUp }: { s: Student; onFollowUp?: (student: Student) => void; onDueFollowUp?: (student: Student) => void }) {
  const fu = s.followUpSummary;
  const dfu = s.dueFollowUpSummary;
  const fuCount = fu?.count || 0;
  const fuOverdue = (fu?.overdueCount || 0) > 0;
  const dueCount = dfu?.count || 0;
  const dueOverdue = (dfu?.overdueCount || 0) > 0;
  const dueToday = (dfu?.dueTodayCount || 0) > 0;
  const unpaid = !s.paymentInfo || s.paymentInfo.status !== "completed";
  const dueLabel = dueOverdue ? `Due Overdue (${dueCount})` : dueToday ? `Due Today (${dueCount})` : dueCount > 0 ? `Due F/U (${dueCount})` : "Due F/U";
  return (
    <View style={{ gap: 6 }}>
      <Row gap={8}>
        {onFollowUp ? (
          <Button title={fuCount > 0 ? `Follow-up (${fuCount})` : "Follow-up"} icon="message-square" size="sm" variant={fuOverdue ? "dangerSoft" : fuCount > 0 ? "secondary" : "outline"} onPress={() => onFollowUp(s)} style={{ flex: 1 }} />
        ) : null}
        {onDueFollowUp ? (
          <Button title={dueLabel} icon="bell" size="sm" variant={dueOverdue ? "danger" : dueToday ? "gold" : dueCount > 0 || unpaid ? "dangerSoft" : "outline"} onPress={() => onDueFollowUp(s)} style={{ flex: 1 }} />
        ) : null}
      </Row>
      {dfu?.nextFollowUpDate ? (
        <T variant="caption" color={dueOverdue ? "danger" : "warning"}>
          Due next: {formatDate(dfu.nextFollowUpDate)}
        </T>
      ) : fu?.nextFollowUpDate ? (
        <T variant="caption" color={fuOverdue ? "danger" : "muted"}>
          Next follow-up: {formatDate(fu.nextFollowUpDate)}
        </T>
      ) : null}
    </View>
  );
}

/** One student in the list: the website's table row as a card. Tapping it opens the row's actions. */
export const StudentCard = React.memo(function StudentCard({ student: s, serial, month, deleting, onPress, onFollowUp, onDueFollowUp }: Props) {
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
            {s.leadAttribution ? <LeadBadge lead={s.leadAttribution} /> : null}
            {s.metaPurchaseTracked ? <Badge label="Purchase" tone="success" icon="check-circle" /> : null}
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

      {onFollowUp || onDueFollowUp ? <FollowUpButtons s={s} onFollowUp={onFollowUp} onDueFollowUp={onDueFollowUp} /> : null}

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

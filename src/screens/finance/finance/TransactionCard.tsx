import React, { memo } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Card, Icon, Row, T, type IconName } from "@/ui";
import { PaymentStatusBadge, UserStamp } from "@/screens/finance/finance/parts";
import { formatDate, formatTaka, typeLabel, userOf, type Payment } from "@/screens/finance/lib/finance-shared";

/** True when the payment was changed after it was recorded (a second or more later), or by someone on record */
export const wasUpdated = (payment: Payment) =>
  Boolean(payment.updatedAt) &&
  (new Date(payment.updatedAt as string).getTime() - new Date(payment.createdAt).getTime() > 1000 ||
    (userOf(payment.lastUpdatedBy) !== null && userOf(payment.createdBy)?._id !== userOf(payment.lastUpdatedBy)?._id));

function SmallButton({ label, icon, onPress, busy, tone }: { label: string; icon: IconName; onPress: () => void; busy: boolean; tone: "primary" | "success" | "neutral" }) {
  const { c } = useTheme();
  const look = tone === "primary" ? { bg: c.primarySoft, fg: c.primaryText } : tone === "success" ? { bg: c.successSoft, fg: c.successText } : { bg: c.surfaceAlt, fg: c.textMuted };
  return (
    <Pressable
      onPress={busy ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ busy }}
      hitSlop={4}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: look.bg, opacity: busy ? 0.6 : pressed ? 0.8 : 1 })}
    >
      {busy ? <ActivityIndicator size="small" color={look.fg} /> : <Icon name={icon} size={14} color={look.fg} />}
      <T variant="smallStrong" color={look.fg}>
        {label}
      </T>
    </Pressable>
  );
}

interface Props {
  payment: Payment;
  onOpen: (payment: Payment) => void;
  onInvoice: (payment: Payment) => void;
  onTogglePrint: (payment: Payment) => void;
  invoiceBusy: boolean;
  printBusy: boolean;
}

/** One transaction: who paid, how much, who recorded it, its status and the receipt buttons. Tap to open it. */
function TransactionCard({ payment: txn, onOpen, onInvoice, onTogglePrint, invoiceBusy, printBusy }: Props) {
  const { c } = useTheme();
  return (
    <Card padding={14} onPress={() => onOpen(txn)} style={{ gap: 10 }}>
      <Row align="flex-start" gap={10}>
        <Avatar uri={txn.student?.avatar} name={txn.student?.fullName || "?"} size={38} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {txn.student?.fullName || "Unknown student"}
          </T>
          {txn.student?.studentId ? (
            <T variant="mono" color="muted" numberOfLines={1}>
              {txn.student.studentId}
            </T>
          ) : null}
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <T variant="title">{formatTaka(txn.amount)}</T>
          <T variant="caption" color="muted">
            {formatDate(txn.createdAt)}
          </T>
        </View>
      </Row>

      <T variant="small" color="muted" numberOfLines={2}>
        <T variant="mono" color="primary">
          {txn.transactionId || "—"}
        </T>
        {` · ${typeLabel(txn.type)}`}
        {txn.month ? ` · ${txn.month}` : ""}
        {txn.course?.title ? ` · ${txn.course.title}` : ""}
      </T>
      <Row gap={6}>
        <Icon name="user" size={13} color={c.textFaint} />
        <T variant="caption" color="muted" numberOfLines={1} style={{ flex: 1 }}>
          {txn.student?.teacherInfo?.name ? `Teacher: ${txn.student.teacherInfo.name}` : "No teacher assigned"}
        </T>
      </Row>

      <View style={{ gap: 6 }}>
        <UserStamp label="Created" icon="user-plus" user={txn.createdBy} when={formatDate(txn.createdAt)} />
        {wasUpdated(txn) ? <UserStamp label="Updated" icon="edit-3" user={txn.lastUpdatedBy} when={formatDate(txn.updatedAt)} /> : null}
      </View>

      <Row justify="space-between" wrap gap={8}>
        <PaymentStatusBadge status={txn.status} />
        <Row gap={6}>
          <SmallButton label="Invoice" icon="file-text" tone="primary" busy={invoiceBusy} onPress={() => onInvoice(txn)} />
          <SmallButton label={txn.print ? "Printed" : "Not printed"} icon={txn.print ? "check" : "printer"} tone={txn.print ? "success" : "neutral"} busy={printBusy} onPress={() => onTogglePrint(txn)} />
        </Row>
      </Row>
    </Card>
  );
}

export default memo(TransactionCard);

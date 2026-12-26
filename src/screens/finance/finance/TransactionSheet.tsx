import React, { useEffect, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { copyText } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Banner, Button, ButtonRow, Card, Chip, Divider, InfoGrid, Input, Row, Sheet, T, confirmAsync } from "@/ui";
import { PaymentStatusBadge, UserStamp } from "@/screens/finance/finance/parts";
import { PAYMENT_STATUSES, STATUS_LABELS, formatDate, formatDateTime, formatTaka, paymentMethodText, typeLabel, type Payment } from "@/screens/finance/lib/finance-shared";
import { updatePayment } from "@/screens/finance/lib/payment-api";

type Busy = "status" | "mr" | "delete" | "download" | "download-batch" | "print" | null;

interface Props {
  payment: Payment | null;
  visible: boolean;
  onClose: () => void;
  onEdit: (payment: Payment) => void;
  /** Called after a status or MR number change with the saved payment, read back through the photo rule */
  onChanged: (payment: Payment | undefined) => void;
  onDeleted: () => void;
  onInvoice: (payment: Payment, print: boolean, combined?: boolean) => Promise<void>;
}

/** One transaction: who paid what, with the everyday actions (status, MR number, invoice) and Edit / Delete */
export default function TransactionSheet({ payment, visible, onClose, onEdit, onChanged, onDeleted, onInvoice }: Props) {
  const { c } = useTheme();
  const [mrNumber, setMrNumber] = useState(payment?.mrNumber || "");
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState("");

  // Another payment, the same one opened again, or a newly saved MR number starts the box from the saved value
  const id = payment?._id;
  const savedMr = payment?.mrNumber || "";
  useEffect(() => {
    setMrNumber(savedMr);
    setError("");
  }, [id, savedMr, visible]);

  if (!payment) return null;

  const student = payment.student;
  const teacher = student?.teacherInfo;
  const mrChanged = mrNumber.trim() !== (payment.mrNumber || "");

  const update = async (kind: "status" | "mr", body: Record<string, unknown>) => {
    setBusy(kind);
    setError("");
    try {
      // Not the PUT reply itself: it skips the female-photos rule, so the payment is read back first (see payment-api.ts)
      onChanged(await updatePayment(payment._id, body, "Could not update the payment."));
    } catch (e) {
      setError(errorMessage(e, "Could not update the payment."));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    const sure = await confirmAsync({ title: "Delete this payment?", message: `${payment.transactionId ?? ""} · ${formatTaka(payment.amount)}. This cannot be undone.`, confirmText: "Yes, delete", cancelText: "Keep", destructive: true });
    if (!sure) return;
    setBusy("delete");
    setError("");
    try {
      const data = await api.delete<{ success?: boolean; message?: string }>(`/api/payments/${payment._id}`);
      if (!data?.success) {
        setError(data?.message || "Could not delete the payment.");
        return;
      }
      onDeleted();
    } catch (e) {
      setError(errorMessage(e, "Could not delete the payment."));
    } finally {
      setBusy(null);
    }
  };

  const invoice = async (print: boolean, combined = false) => {
    setBusy(print ? "print" : combined ? "download-batch" : "download");
    setError("");
    try {
      await onInvoice(payment, print, combined);
    } catch {
      setError("Could not create the invoice. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Transaction details"
      subtitle={`${payment.transactionId ?? ""} · ${payment.invoiceId ?? ""}`}
      full
      footer={
        <View style={{ gap: 10 }}>
          <Row gap={8}>
            <Button title="Invoice PDF" icon="download" style={{ flex: 1 }} block loading={busy === "download"} disabled={busy !== null && busy !== "download"} onPress={() => void invoice(false)} />
            <Button title="Print" icon="printer" variant="outline" style={{ flex: 1 }} block loading={busy === "print"} disabled={busy !== null && busy !== "print"} onPress={() => void invoice(true)} />
          </Row>
          {payment.batchId ? (
            <Button title="Combined multi-month PDF" icon="layers" variant="outline" block loading={busy === "download-batch"} disabled={busy !== null && busy !== "download-batch"} onPress={() => void invoice(false, true)} />
          ) : null}
          <Row gap={8}>
            <Button title="Edit" icon="edit-2" variant="secondary" style={{ flex: 1 }} block disabled={busy !== null} onPress={() => onEdit(payment)} />
            <Button title="Delete" icon="trash-2" variant="dangerSoft" style={{ flex: 1 }} block loading={busy === "delete"} disabled={busy !== null && busy !== "delete"} onPress={() => void remove()} />
          </Row>
        </View>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}

      <Row justify="space-between" align="center">
        <View>
          <T variant="small" color="muted">
            Amount
          </T>
          <T variant="h1">{formatTaka(payment.amount)}</T>
        </View>
        <PaymentStatusBadge status={payment.status} />
      </Row>

      <Card padding={12} style={{ backgroundColor: c.surfaceAlt, borderColor: c.border }}>
        <Row gap={12} align="flex-start">
          <Avatar uri={student?.avatar} name={student?.fullName || "?"} size={44} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <T variant="bodyStrong" numberOfLines={1}>
              {student?.fullName || "Unknown student"}
            </T>
            <T variant="small" color="muted" numberOfLines={1}>
              <T variant="mono" color="muted" onPress={student?.studentId ? () => void copyText(student.studentId as string, "Student ID copied") : undefined}>
                {student?.studentId || "No ID"}
              </T>
              {student?.email ? ` · ${student.email}` : ""}
            </T>
            <T variant="small" color="muted" numberOfLines={2}>
              {payment.course?.title || "No course"} · {teacher ? `Teacher: ${teacher.name}` : "No teacher assigned"}
            </T>
          </View>
        </Row>
      </Card>

      <InfoGrid
        showEmpty
        items={[
          { label: "Type", value: typeLabel(payment.type) },
          { label: "Billing month", value: payment.month || "—" },
          { label: "Created", value: formatDate(payment.createdAt) },
          { label: "Paid on", value: formatDate(payment.paymentDate || payment.paidAt) },
          { label: "Due date", value: formatDate(payment.dueDate) },
          { label: "Receipt", value: payment.print ? "Printed" : "Not printed" },
          { label: "Method", value: [paymentMethodText(payment), payment.paymentMethodDetails].filter(Boolean).join(" · "), full: true },
          { label: "TRX ID", value: payment.trxId || "—", mono: true },
          { label: "Remarks", value: payment.remarks || "—", full: true },
          { label: "Transaction ID", value: payment.transactionId || "—", mono: true },
          { label: "Invoice ID", value: payment.invoiceId || "—", mono: true },
        ]}
      />

      <Card padding={12} style={{ backgroundColor: c.surfaceAlt, borderColor: c.border, gap: 12 }}>
        <View style={{ gap: 6 }}>
          <T variant="caption" color="muted">
            Created by
          </T>
          <UserStamp large label="Created" icon="user-plus" user={payment.createdBy} when={formatDateTime(payment.createdAt)} />
        </View>
        <Divider />
        <View style={{ gap: 6 }}>
          <T variant="caption" color="muted">
            Last updated by
          </T>
          <UserStamp large label="Updated" icon="edit-3" user={payment.lastUpdatedBy} when={formatDateTime(payment.updatedAt)} />
        </View>
      </Card>

      {payment.notes ? (
        <Card padding={12} style={{ backgroundColor: c.surfaceAlt, borderColor: c.border }}>
          <T variant="caption" color="muted">
            Notes
          </T>
          <T variant="body" selectable>
            {payment.notes}
          </T>
        </Card>
      ) : null}

      <Divider />

      <Input
        label="Money receipt (MR) number"
        value={mrNumber}
        onChangeText={setMrNumber}
        placeholder="e.g. MR-2026-001"
        autoCapitalize="characters"
        right={<Button title="Save" size="sm" loading={busy === "mr"} disabled={!mrChanged || (busy !== null && busy !== "mr")} onPress={() => void update("mr", { mrNumber: mrNumber.trim() })} />}
      />

      <View style={{ gap: 8 }}>
        <T variant="smallStrong" color="muted">
          Change status
        </T>
        <ButtonRow>
          {PAYMENT_STATUSES.map((key) => {
            const current = payment.status === key;
            return <Chip key={key} label={STATUS_LABELS[key]} selected={current} onPress={current || busy !== null ? undefined : () => void update("status", { status: key })} />;
          })}
        </ButtonRow>
        {busy === "status" ? (
          <T variant="caption" color="muted">
            Saving the new status…
          </T>
        ) : null}
      </View>
    </Sheet>
  );
}

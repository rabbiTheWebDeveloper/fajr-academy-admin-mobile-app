import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { academyDateKey, academyMonthKey, formatMoney, formatMonthKey } from "@/lib/format";
import { deliverReceipt } from "@/screens/finance/lib/invoice";
import type { Tone } from "@/theme/palette";
import { Badge, Banner, Button, ButtonRow, Card, Chip, DateField, Divider, IconButton, Input, KeyValue, Row, Screen, SectionHeader, Select, T } from "@/ui";

type Status = "completed" | "pending" | "unpaid";

interface InvoiceRow {
  id: number;
  particulars: string;
  month: string;
  amount: string;
  scholarship: string;
}

const STATUSES: { value: Status; label: string; tone: Tone }[] = [
  { value: "completed", label: "Paid", tone: "success" },
  { value: "pending", label: "Pending", tone: "warning" },
  { value: "unpaid", label: "Unpaid", tone: "danger" },
];
const DAYS = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"];
const MAX_ROWS = 12;

const toNumber = (text: string) => Math.max(0, Number(text) || 0);

let nextRowId = 1;
const blankRow = (): InvoiceRow => ({ id: nextRowId++, particulars: "", month: formatMonthKey(academyMonthKey(), true), amount: "", scholarship: "" });

const initialForm = () => ({
  mrNo: `MR-${Date.now().toString().slice(-8)}`,
  date: academyDateKey(),
  status: "completed" as Status,
  studentName: "",
  studentId: "",
  teacher: "",
  days: [] as string[],
});

/**
 * Manual Invoice (the website's /finance/manual-invoice): every field is typed by hand and the receipt is made on the
 * phone. Nothing is saved and no API is called; leaving the screen discards the invoice.
 */
export default function ManualInvoiceScreen() {
  const [form, setForm] = useState(initialForm);
  const [rows, setRows] = useState<InvoiceRow[]>(() => [blankRow()]);
  const [busy, setBusy] = useState<"share" | "print" | null>(null);
  const [error, setError] = useState("");

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((current) => ({ ...current, [key]: value }));
  const setRow = (id: number, patch: Partial<InvoiceRow>) => setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const toggleDay = (day: string) => set("days", form.days.includes(day) ? form.days.filter((d) => d !== day) : DAYS.filter((d) => d === day || form.days.includes(d)));

  const totals = useMemo(() => {
    const gross = rows.reduce((sum, row) => sum + toNumber(row.amount), 0);
    const scholarship = rows.reduce((sum, row) => sum + Math.min(toNumber(row.scholarship), toNumber(row.amount)), 0);
    return { gross, scholarship, net: gross - scholarship };
  }, [rows]);
  const status = STATUSES.find((option) => option.value === form.status) ?? STATUSES[0];

  const problemWith = () => {
    if (!form.studentName.trim()) return "Enter the student's name.";
    if (!form.mrNo.trim()) return "Enter an MR / invoice number.";
    if (rows.some((row) => !row.particulars.trim())) return "Every row needs a description (Particulars).";
    if (rows.some((row) => toNumber(row.amount) <= 0)) return "Every row needs an amount above 0.";
    if (rows.some((row) => toNumber(row.scholarship) > toNumber(row.amount))) return "A scholarship can't be larger than its row's amount.";
    return "";
  };

  const make = async (mode: "share" | "print") => {
    const problem = problemWith();
    setError(problem);
    if (problem) return;
    setBusy(mode);
    try {
      await deliverReceipt(
        {
          status: form.status,
          invoiceNo: form.mrNo.trim(),
          mrNo: form.mrNo.trim(),
          dateKey: form.date,
          studentName: form.studentName.trim(),
          studentId: form.studentId.trim() || "—",
          teacherName: form.teacher.trim() || "—",
          routine: form.days.join(", ") || "—",
          items: rows.map((row) => ({ particulars: row.particulars.trim(), month: row.month.trim() || "—", amount: toNumber(row.amount), scholarship: toNumber(row.scholarship) })),
        },
        mode === "print"
      );
    } catch {
      setError("The PDF could not be created. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const reset = () => {
    setForm(initialForm());
    setRows([blankRow()]);
    setError("");
  };

  return (
    <Screen
      footer={
        <View style={{ gap: 8 }}>
          {error ? <Banner tone="danger" message={error} onClose={() => setError("")} /> : null}
          <Row gap={8}>
            <Button title="Download PDF" icon="download" block style={{ flex: 1 }} loading={busy === "share"} disabled={busy === "print"} onPress={() => void make("share")} />
            <Button title="Print" icon="printer" variant="outline" block style={{ flex: 1 }} loading={busy === "print"} disabled={busy === "share"} onPress={() => void make("print")} />
          </Row>
        </View>
      }
    >
      <T color="muted">Type in every detail and download the receipt as a PDF. Nothing is saved to the system.</T>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="Receipt details" icon="file-text" action={<Button title="Reset" icon="rotate-ccw" variant="ghost" size="sm" disabled={busy !== null} onPress={reset} />} />
        <Input label="MR / Invoice No" value={form.mrNo} onChangeText={(text) => set("mrNo", text)} autoCapitalize="characters" />
        <DateField label="Date" value={form.date} onChange={(date) => set("date", date || academyDateKey())} />
        <Select label="Status (stamp)" title="Status" value={form.status} options={STATUSES} onChange={(value) => set("status", value)} />
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="Student" icon="user" />
        <Input label="Student name" required value={form.studentName} onChangeText={(text) => set("studentName", text)} placeholder="Full name" autoCapitalize="words" />
        <Input label="Student ID" value={form.studentId} onChangeText={(text) => set("studentId", text)} placeholder="Optional" />
        <Input label="Teacher" value={form.teacher} onChangeText={(text) => set("teacher", text)} placeholder="Optional" autoCapitalize="words" />
        <T variant="smallStrong" color="muted">
          Routine days
        </T>
        <Row wrap gap={8}>
          {DAYS.map((day) => (
            <Chip key={day} label={day} selected={form.days.includes(day)} onPress={() => toggleDay(day)} />
          ))}
        </Row>
      </Card>

      <Card style={{ gap: 14 }}>
        <SectionHeader title="Items" subtitle={`${rows.length} / ${MAX_ROWS} rows`} icon="list" />
        {rows.map((row, index) => (
          <View key={row.id} style={{ gap: 10 }}>
            {index > 0 ? <Divider /> : null}
            <Row justify="space-between">
              <T variant="bodyStrong">Row {index + 1}</T>
              {rows.length > 1 ? <IconButton icon="trash-2" size={36} accessibilityLabel={`Remove row ${index + 1}`} onPress={() => setRows((current) => current.filter((other) => other.id !== row.id))} /> : null}
            </Row>
            <Input label="Particulars" required value={row.particulars} maxLength={32} onChangeText={(particulars) => setRow(row.id, { particulars })} placeholder="e.g. Monthly Fee, Admission Fee, Books" />
            <Input label="Month" value={row.month} maxLength={15} onChangeText={(month) => setRow(row.id, { month })} placeholder="Dec 2026" />
            <Row gap={10} align="flex-start">
              <Input label="Amount (৳)" required value={row.amount} onChangeText={(amount) => setRow(row.id, { amount })} placeholder="0" keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
              <Input label="Scholarship (৳)" value={row.scholarship} onChangeText={(scholarship) => setRow(row.id, { scholarship })} placeholder="0" keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
            </Row>
          </View>
        ))}
        <ButtonRow>
          <Button title="Add row" icon="plus" variant="outline" size="sm" disabled={rows.length >= MAX_ROWS} onPress={() => setRows((current) => [...current, blankRow()])} />
        </ButtonRow>
      </Card>

      <Card style={{ gap: 8 }}>
        <SectionHeader title="Summary" icon="check-square" action={<Badge label={status.label} tone={status.tone} />} />
        <KeyValue label="Student" value={form.studentName.trim() || "—"} />
        <KeyValue label="MR No" value={form.mrNo || "—"} />
        <Divider />
        <KeyValue label="Gross amount" value={formatMoney(totals.gross)} />
        <KeyValue label="Scholarship" value={`− ${formatMoney(totals.scholarship)}`} />
        <KeyValue label="Total" value={formatMoney(totals.net)} />
        <T variant="caption" color="muted">
          The PDF uses the same Money Receipt design as recorded payments. Each row shows its amount after scholarship.
        </T>
      </Card>
    </Screen>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { callPhone, openWhatsApp, successFeedback } from "@/lib/device";
import { academyDateKey, academyInstant, formatDate, formatDateTime, formatMoney, shiftDateKey } from "@/lib/format";
import { Badge, Banner, Button, Card, Chip, Col, DateField, EmptyState, FilterRow, IconButton, Input, LoadingView, Row, SearchBar, Segmented, Select, Sheet, T, confirmAsync, toast } from "@/ui";

import { monthChoices, currentMonthLabel, type Student } from "@/screens/students/parts/shared";

/* ───────────── Shared bits ───────────── */

interface Actor {
  _id?: string;
  fullName?: string;
  role?: string;
}

export interface FollowUpSummary {
  count: number;
  scheduledCount: number;
  overdueCount: number;
  lastFollowedUpAt: string | null;
  nextFollowUpDate: string | null;
}

export interface DueFollowUpSummary {
  count: number;
  pendingCount: number;
  overdueCount: number;
  dueTodayCount: number;
  lastFollowedUpAt: string | null;
  nextFollowUpDate: string | null;
  promisedPayDate: string | null;
  latestDueAmount: number;
}

export interface DueFollowUpCounts {
  dueCount?: number;
  overdueCount?: number;
  dueTodayCount?: number;
  pendingCount?: number;
}

const toIso = (dateKey: string) => (dateKey ? academyInstant(dateKey, "11:00").toISOString() : null);

function NextDateQuick({ onPick }: { onPick: (key: string) => void }) {
  const today = academyDateKey();
  return (
    <FilterRow>
      {[
        { label: "Tomorrow", days: 1 },
        { label: "In 3 days", days: 3 },
        { label: "Next week", days: 7 },
        { label: "In 2 weeks", days: 14 },
      ].map((o) => (
        <Chip key={o.label} label={o.label} icon="clock" onPress={() => onPick(shiftDateKey(today, o.days))} />
      ))}
    </FilterRow>
  );
}

function ContactRow({ student }: { student: Student }) {
  const wa = student.whatsappNumber || student.phone;
  return (
    <Row gap={8}>
      {student.phone ? <Button title="Call" icon="phone" size="sm" variant="outline" onPress={() => void callPhone(student.phone as string)} style={{ flex: 1 }} /> : null}
      {wa ? <Button title="WhatsApp" icon="message-circle" size="sm" variant="success" onPress={() => void openWhatsApp(wa)} style={{ flex: 1 }} /> : null}
    </Row>
  );
}

/* ───────────── Student follow-up (general CRM history) ───────────── */

const CHANNELS = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Phone Call" },
  { value: "email", label: "Email" },
  { value: "zoom", label: "Zoom / Meet" },
  { value: "in-person", label: "In-Person" },
  { value: "other", label: "Other" },
];
const CATEGORIES = [
  { value: "general", label: "General Check-in" },
  { value: "fee-reminder", label: "Fee Reminder" },
  { value: "attendance", label: "Attendance" },
  { value: "academic", label: "Academic Progress" },
  { value: "parent-feedback", label: "Parent Feedback" },
  { value: "retention", label: "Retention / Re-engage" },
  { value: "complaint", label: "Issue / Complaint" },
  { value: "other", label: "Other" },
];
const OUTCOMES = [
  { value: "connected", label: "Connected" },
  { value: "no-answer", label: "No Answer" },
  { value: "callback-requested", label: "Callback Requested" },
  { value: "promised-to-pay", label: "Promised to Pay" },
  { value: "issue-resolved", label: "Issue Resolved" },
  { value: "escalated", label: "Escalated" },
  { value: "note-only", label: "Note Only" },
];
const QUICK_NOTES = [
  "Sent monthly fee reminder via WhatsApp",
  "Guardian confirmed student will attend next class",
  "Phone unreachable — follow up tomorrow",
  "Promised to clear tuition fee this week",
  "Checked class satisfaction with parent — positive feedback",
  "Discussed schedule adjustment request",
];
const labelOf = (list: { value: string; label: string }[], key: string) => list.find((o) => o.value === key)?.label || key;

interface FollowUpItem {
  _id: string;
  createdBy?: Actor | null;
  channel: string;
  category: string;
  outcome: string;
  status: "open" | "scheduled" | "completed";
  summary: string;
  followedUpAt: string;
  nextFollowUpDate?: string | null;
}

export function StudentFollowUpSheet({ student, canEdit, onClose, onChanged }: { student: Student | null; canEdit: boolean; onClose: () => void; onChanged: () => void }) {
  const [items, setItems] = useState<FollowUpItem[]>([]);
  const [summary, setSummary] = useState<FollowUpSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [channel, setChannel] = useState("whatsapp");
  const [category, setCategory] = useState("general");
  const [outcome, setOutcome] = useState("connected");
  const [note, setNote] = useState("");
  const [followedOn, setFollowedOn] = useState(academyDateKey());
  const [nextDate, setNextDate] = useState("");
  const [filter, setFilter] = useState<"all" | "scheduled" | "completed">("all");
  const [search, setSearch] = useState("");

  const id = student?._id;
  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const data = await api.get<{ success: boolean; message?: string; followUps?: FollowUpItem[]; summary?: FollowUpSummary }>(`/api/students/${id}/followups`, { limit: 150 });
      if (!data.success) throw new Error(data.message || "Failed to load follow-up history.");
      setItems(data.followUps || []);
      setSummary(data.summary || null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setItems([]);
    setSummary(null);
    setNote("");
    setNextDate("");
    setFollowedOn(academyDateKey());
    if (id) void load();
  }, [id, load]);

  const add = async () => {
    if (!id || !note.trim()) return;
    setSaving(true);
    try {
      const followedUpAt = followedOn === academyDateKey() ? new Date().toISOString() : toIso(followedOn);
      const data = await api.post<{ success: boolean; message?: string; followUp?: FollowUpItem; summary?: FollowUpSummary }>(`/api/students/${id}/followups`, {
        channel,
        category,
        outcome,
        status: nextDate ? "scheduled" : "completed",
        summary: note.trim(),
        followedUpAt,
        nextFollowUpDate: toIso(nextDate),
      });
      if (!data.success) throw new Error(data.message || "Could not save follow-up.");
      if (data.followUp) setItems((prev) => [data.followUp as FollowUpItem, ...prev]);
      if (data.summary) setSummary(data.summary);
      setNote("");
      setNextDate("");
      successFeedback();
      toast.success("Follow-up logged to student history!");
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item: FollowUpItem) => {
    if (!id) return;
    setBusyId(item._id);
    try {
      const data = await api.patch<{ success: boolean; message?: string; followUp?: FollowUpItem; summary?: FollowUpSummary }>(`/api/students/${id}/followups`, { followUpId: item._id, status: item.status === "completed" ? "scheduled" : "completed" });
      if (!data.success) throw new Error(data.message || "Could not update follow-up status.");
      if (data.followUp) setItems((prev) => prev.map((f) => (f._id === item._id ? (data.followUp as FollowUpItem) : f)));
      if (data.summary) setSummary(data.summary);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: FollowUpItem) => {
    if (!id) return;
    const ok = await confirmAsync({ title: "Delete follow-up?", message: "Delete this follow-up record from the student's history?", confirmText: "Delete", destructive: true });
    if (!ok) return;
    setBusyId(item._id);
    try {
      const data = await api.delete<{ success: boolean; message?: string; summary?: FollowUpSummary }>(`/api/students/${id}/followups`, { followUpId: item._id });
      if (!data.success) throw new Error(data.message || "Could not delete follow-up.");
      setItems((prev) => prev.filter((f) => f._id !== item._id));
      if (data.summary) setSummary(data.summary);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === "scheduled" && it.status === "completed") return false;
      if (filter === "completed" && it.status !== "completed") return false;
      if (!q) return true;
      return [it.summary, labelOf(CATEGORIES, it.category), labelOf(OUTCOMES, it.outcome), it.createdBy?.fullName || ""].some((v) => v.toLowerCase().includes(q));
    });
  }, [items, filter, search]);

  const now = Date.now();

  return (
    <Sheet visible={!!student} onClose={onClose} full title="Student Follow-up" subtitle={`${student?.fullName || "Student"}${student?.studentId ? ` · ${student.studentId}` : ""}`}>
      <Col gap={12}>
        {student ? <ContactRow student={student} /> : null}
        {summary ? (
          <Row gap={6} wrap>
            <Badge label={`${summary.count} total`} tone="primary" />
            <Badge label={`${summary.scheduledCount} scheduled`} tone="info" />
            {summary.overdueCount ? <Badge label={`${summary.overdueCount} overdue`} tone="danger" solid /> : null}
            {summary.lastFollowedUpAt ? <Badge label={`Last ${formatDate(summary.lastFollowedUpAt)}`} tone="neutral" /> : null}
            {summary.nextFollowUpDate ? <Badge label={`Next ${formatDate(summary.nextFollowUpDate)}`} tone="warning" /> : null}
          </Row>
        ) : null}
        {error ? <Banner tone="danger" message={error} /> : null}

        {canEdit ? (
          <Card>
            <Col gap={10}>
              <T variant="bodyStrong">Log a follow-up</T>
              <Row gap={10} align="flex-start">
                <View style={{ flex: 1 }}>
                  <Select label="Channel" value={channel} onChange={setChannel} options={CHANNELS} />
                </View>
                <View style={{ flex: 1 }}>
                  <Select label="Outcome" value={outcome} onChange={setOutcome} options={OUTCOMES} />
                </View>
              </Row>
              <Select label="Category" value={category} onChange={setCategory} options={CATEGORIES} />
              <Input label="Summary" required value={note} onChangeText={setNote} multiline numberOfLines={3} placeholder="What was discussed?" />
              <FilterRow>
                {QUICK_NOTES.map((qn) => (
                  <Chip key={qn} label={qn} onPress={() => setNote(qn)} />
                ))}
              </FilterRow>
              <DateField label="Followed up on" value={followedOn} onChange={setFollowedOn} max={academyDateKey()} />
              <DateField label="Next follow-up (optional)" value={nextDate} onChange={setNextDate} min={academyDateKey()} clearable />
              <NextDateQuick onPick={setNextDate} />
              <Button title="Save Follow-up" icon="check" loading={saving} disabled={!note.trim()} onPress={() => void add()} block />
            </Col>
          </Card>
        ) : null}

        <Segmented<"all" | "scheduled" | "completed">
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "scheduled", label: "Scheduled" },
            { value: "completed", label: "Completed" },
          ]}
        />
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search history" />
        {loading && !items.length ? <LoadingView /> : null}
        {!loading && !shown.length ? <EmptyState icon="message-square" title="No follow-ups yet" compact /> : null}
        {shown.map((it) => {
          const overdue = it.status !== "completed" && !!it.nextFollowUpDate && new Date(it.nextFollowUpDate).getTime() < now;
          return (
            <Card key={it._id} padding={12} tone={overdue ? "danger" : undefined}>
              <Row gap={6} justify="space-between" align="flex-start">
                <Row gap={6} wrap style={{ flex: 1 }}>
                  <Badge label={labelOf(CHANNELS, it.channel)} tone="info" />
                  <Badge label={labelOf(CATEGORIES, it.category)} tone="neutral" />
                  <Badge label={labelOf(OUTCOMES, it.outcome)} tone="violet" />
                </Row>
                {canEdit ? (
                  <Row gap={4}>
                    <IconButton icon={it.status === "completed" ? "rotate-ccw" : "check"} size={32} disabled={busyId === it._id} onPress={() => void toggle(it)} accessibilityLabel="Toggle status" />
                    <IconButton icon="trash-2" size={32} disabled={busyId === it._id} onPress={() => void remove(it)} accessibilityLabel="Delete" />
                  </Row>
                ) : null}
              </Row>
              <T variant="small" style={{ marginTop: 6 }}>
                {it.summary}
              </T>
              <T variant="caption" color="faint" style={{ marginTop: 4 }}>
                {formatDateTime(it.followedUpAt)} · {it.createdBy?.fullName || "—"}
              </T>
              <Row gap={6} style={{ marginTop: 4 }}>
                <Badge label={it.status === "completed" ? "Completed" : overdue ? "Overdue" : "Scheduled"} tone={it.status === "completed" ? "success" : overdue ? "danger" : "warning"} />
                {it.nextFollowUpDate ? (
                  <T variant="caption" color={overdue ? "danger" : "muted"}>
                    Next: {formatDate(it.nextFollowUpDate)}
                  </T>
                ) : null}
              </Row>
            </Card>
          );
        })}
      </Col>
    </Sheet>
  );
}

/* ───────────── Due (fee) follow-up ───────────── */

const DUE_CHANNELS = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Phone" },
  { value: "sms", label: "SMS" },
  { value: "email", label: "Email" },
  { value: "in-person", label: "In-Person" },
  { value: "other", label: "Other" },
];
const DUE_OUTCOMES = [
  { value: "promised-to-pay", label: "Promised to Pay" },
  { value: "partial-paid", label: "Partial Payment Agreed" },
  { value: "no-answer", label: "No Answer" },
  { value: "callback-requested", label: "Callback Requested" },
  { value: "disputed", label: "Fee Disputed / Discount Ask" },
  { value: "paid", label: "Paid / Cleared" },
  { value: "unreachable", label: "Number Unreachable" },
];
const QUICK_DUE_NOTES = [
  "Sent monthly fee reminder via WhatsApp",
  "Guardian promised to pay within 2 days",
  "Phone ringing — no answer, retry tomorrow",
  "Requested partial payment split this week",
  "Guardian confirmed bKash/bank transfer today",
  "Shared invoice & payment instructions",
];

interface DueItem {
  _id: string;
  createdBy?: Actor | null;
  billingMonth: string;
  dueAmount: number;
  promisedAmount: number;
  channel: string;
  outcome: string;
  status: "pending" | "promised" | "resolved";
  note: string;
  followedUpAt: string;
  promisedPayDate?: string | null;
  nextFollowUpDate?: string | null;
  resolvedAt?: string | null;
}

export function StudentDueFollowUpSheet({ student, targetMonth, canEdit, onClose, onChanged }: { student: Student | null; targetMonth?: string; canEdit: boolean; onClose: () => void; onChanged: () => void }) {
  const defaultMonth = targetMonth || currentMonthLabel();
  const monthOptions = useMemo(() => {
    const list = monthChoices();
    if (!list.includes(defaultMonth)) list.unshift(defaultMonth);
    return list.map((m) => ({ value: m, label: m }));
  }, [defaultMonth]);

  const [items, setItems] = useState<DueItem[]>([]);
  const [summary, setSummary] = useState<DueFollowUpSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [billingMonth, setBillingMonth] = useState(defaultMonth);
  const [dueAmount, setDueAmount] = useState("");
  const [promisedAmount, setPromisedAmount] = useState("");
  const [channel, setChannel] = useState("whatsapp");
  const [outcome, setOutcome] = useState("promised-to-pay");
  const [promisedPayDate, setPromisedPayDate] = useState("");
  const [nextDate, setNextDate] = useState("");
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "resolved">("all");

  const id = student?._id;
  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const data = await api.get<{ success: boolean; message?: string; dueFollowUps?: DueItem[]; summary?: DueFollowUpSummary }>(`/api/students/${id}/due-followups`, { limit: 150 });
      if (!data.success) throw new Error(data.message || "Failed to load due follow-up history.");
      setItems(data.dueFollowUps || []);
      setSummary(data.summary || null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setItems([]);
    setSummary(null);
    setNote("");
    setPromisedAmount("");
    setPromisedPayDate("");
    setNextDate("");
    setBillingMonth(defaultMonth);
    setDueAmount(String(Number(student?.monthlyDue) > 0 ? student?.monthlyDue : Number(student?.monthlyFee) || 0));
    if (id) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, load]);

  const save = async () => {
    if (!id || !note.trim()) return;
    setSaving(true);
    try {
      const data = await api.post<{ success: boolean; message?: string; dueFollowUp?: DueItem; summary?: DueFollowUpSummary }>(`/api/students/${id}/due-followups`, {
        billingMonth,
        dueAmount: Number(dueAmount) || 0,
        promisedAmount: Number(promisedAmount) || 0,
        channel,
        outcome,
        status: outcome === "paid" ? "resolved" : promisedPayDate || outcome === "promised-to-pay" ? "promised" : "pending",
        note: note.trim(),
        promisedPayDate: toIso(promisedPayDate),
        nextFollowUpDate: toIso(nextDate),
      });
      if (!data.success) throw new Error(data.message || "Could not save due follow-up.");
      if (data.dueFollowUp) setItems((prev) => [data.dueFollowUp as DueItem, ...prev]);
      if (data.summary) setSummary(data.summary);
      setNote("");
      setPromisedAmount("");
      setPromisedPayDate("");
      setNextDate("");
      successFeedback();
      toast.success("Due follow-up saved!");
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (item: DueItem) => {
    if (!id) return;
    setBusyId(item._id);
    try {
      const data = await api.patch<{ success: boolean; message?: string; dueFollowUp?: DueItem; summary?: DueFollowUpSummary }>(`/api/students/${id}/due-followups`, { dueFollowUpId: item._id, status: item.status === "resolved" ? "pending" : "resolved" });
      if (!data.success) throw new Error(data.message || "Could not update status.");
      if (data.dueFollowUp) setItems((prev) => prev.map((f) => (f._id === item._id ? (data.dueFollowUp as DueItem) : f)));
      if (data.summary) setSummary(data.summary);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (item: DueItem) => {
    if (!id) return;
    const ok = await confirmAsync({ title: "Delete due follow-up?", message: "This record will be removed from the student's due history.", confirmText: "Delete", destructive: true });
    if (!ok) return;
    setBusyId(item._id);
    try {
      const data = await api.delete<{ success: boolean; message?: string; summary?: DueFollowUpSummary }>(`/api/students/${id}/due-followups`, { dueFollowUpId: item._id });
      if (!data.success) throw new Error(data.message || "Could not delete.");
      setItems((prev) => prev.filter((f) => f._id !== item._id));
      if (data.summary) setSummary(data.summary);
      onChanged();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const shown = items.filter((it) => (filter === "all" ? true : filter === "resolved" ? it.status === "resolved" : it.status !== "resolved"));
  const now = Date.now();

  return (
    <Sheet visible={!!student} onClose={onClose} full title="Due Follow-up" subtitle={`${student?.fullName || "Student"}${student?.studentId ? ` · ${student.studentId}` : ""} · Fee ${formatMoney(student?.monthlyFee)}`}>
      <Col gap={12}>
        {student ? <ContactRow student={student} /> : null}
        {summary ? (
          <Row gap={6} wrap>
            <Badge label={`${summary.count} total`} tone="primary" />
            <Badge label={`${summary.pendingCount} pending`} tone="warning" />
            {summary.overdueCount ? <Badge label={`${summary.overdueCount} overdue`} tone="danger" solid /> : null}
            {summary.dueTodayCount ? <Badge label={`${summary.dueTodayCount} due today`} tone="warning" solid /> : null}
            {summary.promisedPayDate ? <Badge label={`Promised ${formatDate(summary.promisedPayDate)}`} tone="info" /> : null}
            {summary.latestDueAmount ? <Badge label={`Due ${formatMoney(summary.latestDueAmount)}`} tone="danger" /> : null}
          </Row>
        ) : null}
        {error ? <Banner tone="danger" message={error} /> : null}

        {canEdit ? (
          <Card>
            <Col gap={10}>
              <T variant="bodyStrong">Log a due follow-up</T>
              <Select label="Billing month" value={billingMonth} onChange={setBillingMonth} options={monthOptions} />
              <Row gap={10} align="flex-start">
                <View style={{ flex: 1 }}>
                  <Input label="Due amount" value={dueAmount} onChangeText={setDueAmount} keyboardType="numeric" />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="Promised amount" value={promisedAmount} onChangeText={setPromisedAmount} keyboardType="numeric" />
                </View>
              </Row>
              <Row gap={10} align="flex-start">
                <View style={{ flex: 1 }}>
                  <Select label="Channel" value={channel} onChange={setChannel} options={DUE_CHANNELS} />
                </View>
                <View style={{ flex: 1 }}>
                  <Select label="Outcome" value={outcome} onChange={setOutcome} options={DUE_OUTCOMES} />
                </View>
              </Row>
              <DateField label="Promised pay date" value={promisedPayDate} onChange={setPromisedPayDate} clearable />
              <DateField label="Next follow-up" value={nextDate} onChange={setNextDate} min={academyDateKey()} clearable />
              <NextDateQuick onPick={setNextDate} />
              <Input label="Note" required value={note} onChangeText={setNote} multiline numberOfLines={3} />
              <FilterRow>
                {QUICK_DUE_NOTES.map((qn) => (
                  <Chip key={qn} label={qn} onPress={() => setNote(qn)} />
                ))}
              </FilterRow>
              <Button title="Save Due Follow-up" icon="check" loading={saving} disabled={!note.trim()} onPress={() => void save()} block />
            </Col>
          </Card>
        ) : null}

        <Segmented<"all" | "pending" | "resolved">
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "pending", label: "Pending" },
            { value: "resolved", label: "Resolved" },
          ]}
        />
        {loading && !items.length ? <LoadingView /> : null}
        {!loading && !shown.length ? <EmptyState icon="bell" title="No due follow-ups yet" compact /> : null}
        {shown.map((it) => {
          const overdue = it.status !== "resolved" && !!it.nextFollowUpDate && new Date(it.nextFollowUpDate).getTime() < now;
          return (
            <Card key={it._id} padding={12} tone={overdue ? "danger" : it.status === "resolved" ? "success" : undefined}>
              <Row gap={6} justify="space-between" align="flex-start">
                <Row gap={6} wrap style={{ flex: 1 }}>
                  <Badge label={it.billingMonth} tone="primary" />
                  <Badge label={labelOf(DUE_CHANNELS, it.channel)} tone="info" />
                  <Badge label={labelOf(DUE_OUTCOMES, it.outcome)} tone="violet" />
                </Row>
                {canEdit ? (
                  <Row gap={4}>
                    <IconButton icon={it.status === "resolved" ? "rotate-ccw" : "check"} size={32} disabled={busyId === it._id} onPress={() => void toggle(it)} accessibilityLabel="Toggle resolved" />
                    <IconButton icon="trash-2" size={32} disabled={busyId === it._id} onPress={() => void remove(it)} accessibilityLabel="Delete" />
                  </Row>
                ) : null}
              </Row>
              <T variant="small" style={{ marginTop: 6 }}>
                {it.note}
              </T>
              <T variant="caption" color="muted" style={{ marginTop: 4 }}>
                Due {formatMoney(it.dueAmount)}
                {it.promisedAmount ? ` · Promised ${formatMoney(it.promisedAmount)}` : ""}
                {it.promisedPayDate ? ` by ${formatDate(it.promisedPayDate)}` : ""}
              </T>
              <T variant="caption" color="faint">
                {formatDateTime(it.followedUpAt)} · {it.createdBy?.fullName || "—"}
              </T>
              <Row gap={6} style={{ marginTop: 4 }}>
                <Badge label={it.status === "resolved" ? "Resolved" : overdue ? "Overdue" : it.status === "promised" ? "Promised" : "Pending"} tone={it.status === "resolved" ? "success" : overdue ? "danger" : "warning"} />
                {it.nextFollowUpDate ? (
                  <T variant="caption" color={overdue ? "danger" : "muted"}>
                    Next: {formatDate(it.nextFollowUpDate)}
                  </T>
                ) : null}
              </Row>
            </Card>
          );
        })}
      </Col>
    </Sheet>
  );
}

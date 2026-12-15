import React, { useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { copyText } from "@/lib/device";
import { academyDateKey, formatDateTime, formatMoney, shiftDateKey, titleCase } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, Badge, Card, Col, EmptyState, ErrorState, InfoGrid, Pagination, Row, Screen, SearchBar, Select, Sheet, SkeletonList, T, Button, confirmAsync, toast } from "@/ui";

interface OnlinePayment {
  _id: string;
  transactionId: string;
  name: string;
  amount: number;
  currency: string;
  phone: string;
  studentId?: string;
  purpose: string;
  status: string;
  valId?: string;
  bankTranId?: string;
  cardType?: string;
  cardBrand?: string;
  cardIssuer?: string;
  cardNo?: string;
  paidAt: string;
  createdAt: string;
  linkedStudent?: { fullName?: string; studentId?: string; phone?: string; course?: { title?: string; name?: string } } | null;
}
interface Summary {
  filteredTotalAmount: number;
  filteredTotalCount: number;
  allTimeTotalAmount: number;
  allTimeTotalCount: number;
  todayAmount: number;
  todayCount: number;
  thisMonthAmount: number;
  thisMonthCount: number;
  averageTicketSize: number;
}
interface Reply {
  success: boolean;
  message?: string;
  payments: OnlinePayment[];
  summary?: Summary;
  pagination?: { totalPages: number; total: number };
}

const PURPOSES = ["all", "Monthly Tuition Fee", "Admission Fee", "Educational Fee / Services", "Course Registration Fee", "Exam & Certification Fee"];
const CHANNELS = [
  { value: "all", label: "All channels" },
  { value: "bkash", label: "bKash" },
  { value: "nagad", label: "Nagad" },
  { value: "rocket", label: "Rocket (DBBL)" },
  { value: "upay", label: "Upay" },
  { value: "visa", label: "Visa" },
  { value: "master", label: "Mastercard" },
  { value: "nexus", label: "DBBL Nexus" },
];
const DATES = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "this_week", label: "This week" },
  { value: "this_month", label: "This month" },
];

function rangeFor(preset: string): { start: string; end: string } {
  const today = academyDateKey();
  if (preset === "today") return { start: today, end: today };
  if (preset === "yesterday") {
    const y = shiftDateKey(today, -1);
    return { start: y, end: y };
  }
  if (preset === "this_week") {
    const day = new Date(`${today}T00:00:00Z`).getUTCDay();
    return { start: shiftDateKey(today, -day), end: today };
  }
  if (preset === "this_month") return { start: `${today.slice(0, 7)}-01`, end: today };
  return { start: "", end: "" };
}

function statusTone(status: string) {
  const s = status.toLowerCase();
  if (["success", "paid", "valid", "validated", "completed"].includes(s)) return "success" as const;
  if (["failed", "cancelled", "canceled", "invalid"].includes(s)) return "danger" as const;
  return "warning" as const;
}

/** The website's Online Payments (/online-payment): SSLCommerz transactions, filters, details and delete */
export default function OnlinePaymentsScreen() {
  const { c } = useTheme();
  const { can } = usePermissions();
  const [query, setQuery] = useState("");
  const search = useDebounced(query.trim(), 350);
  const [purpose, setPurpose] = useState("all");
  const [channel, setChannel] = useState("all");
  const [preset, setPreset] = useState("all");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<OnlinePayment | null>(null);

  const params = useMemo(() => {
    const r = rangeFor(preset);
    const p: Record<string, string> = { page: String(page), limit: "20" };
    if (search) p.search = search;
    if (purpose !== "all") p.purpose = purpose;
    if (channel !== "all") p.channel = channel;
    if (r.start) p.startDate = r.start;
    if (r.end) p.endDate = r.end;
    return p;
  }, [page, search, purpose, channel, preset]);

  useEffect(() => setPage(1), [search, purpose, channel, preset]);

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<Reply>("/api/online-payment", params);

  const remove = async (p: OnlinePayment) => {
    const ok = await confirmAsync({ title: "Delete payment record?", message: `${p.transactionId} (${formatMoney(p.amount)}) will be removed. This cannot be undone.`, confirmText: "Delete", destructive: true });
    if (!ok) return;
    try {
      await api.delete(`/api/online-payment/${p.transactionId}`);
      toast.success("Payment record deleted.");
      setDetail(null);
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonList />
      </Screen>
    );
  }
  if ((error && !data) || (data && data.success === false)) {
    return (
      <Screen>
        <ErrorState message={error || data?.message || "Failed to load payment transactions."} onRetry={retry} />
      </Screen>
    );
  }

  const s = data?.summary;
  const payments = data?.payments ?? [];

  const header = (
    <Col gap={12} style={{ marginBottom: 12 }}>
      <Row gap={10} wrap align="stretch">
        {[
          { label: "Today", value: formatMoney(s?.todayAmount), hint: `${s?.todayCount ?? 0} payments` },
          { label: "This Month", value: formatMoney(s?.thisMonthAmount), hint: `${s?.thisMonthCount ?? 0} payments` },
          { label: "All Time", value: formatMoney(s?.allTimeTotalAmount), hint: `${s?.allTimeTotalCount ?? 0} payments` },
          { label: "Average Ticket", value: formatMoney(s?.averageTicketSize), hint: `Filtered ${formatMoney(s?.filteredTotalAmount)}` },
        ].map((t) => (
          <Card key={t.label} padding={12} style={{ flexBasis: "47%", flexGrow: 1 }}>
            <T variant="caption" color="muted">
              {t.label.toUpperCase()}
            </T>
            <T variant="title" numberOfLines={1} adjustsFontSizeToFit>
              {t.value}
            </T>
            <T variant="small" color="muted" numberOfLines={1}>
              {t.hint}
            </T>
          </Card>
        ))}
      </Row>
      <SearchBar value={query} onChangeText={setQuery} placeholder="Search name, phone, transaction or student ID" />
      <Row gap={10} align="flex-start">
        <View style={{ flex: 1 }}>
          <Select<string> label="Period" value={preset} onChange={setPreset} options={DATES} />
        </View>
        <View style={{ flex: 1 }}>
          <Select<string> label="Channel" value={channel} onChange={setChannel} options={CHANNELS} />
        </View>
      </Row>
      <Select<string> label="Purpose" value={purpose} onChange={setPurpose} options={PURPOSES.map((p) => ({ value: p, label: p === "all" ? "All purposes" : p }))} />
      <T variant="small" color="muted">
        {data?.pagination?.total ?? payments.length} transactions
      </T>
    </Col>
  );

  const detailRows = detail
    ? [
        { label: "Transaction ID", value: detail.transactionId, mono: true },
        { label: "Status", value: titleCase(detail.status) },
        { label: "Amount", value: formatMoney(detail.amount) },
        { label: "Purpose", value: detail.purpose },
        { label: "Customer", value: detail.name },
        { label: "Phone", value: detail.phone },
        { label: "Student ID", value: detail.studentId || detail.linkedStudent?.studentId },
        { label: "Linked student", value: detail.linkedStudent?.fullName },
        { label: "Course", value: detail.linkedStudent?.course?.title || detail.linkedStudent?.course?.name },
        { label: "Validation ID", value: detail.valId, mono: true },
        { label: "Bank Trx ID", value: detail.bankTranId, mono: true },
        { label: "Card type", value: detail.cardType },
        { label: "Card brand", value: detail.cardBrand },
        { label: "Card issuer", value: detail.cardIssuer },
        { label: "Card no.", value: detail.cardNo },
        { label: "Paid at", value: formatDateTime(detail.paidAt || detail.createdAt) },
      ]
    : [];

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={payments}
        keyExtractor={(p) => p._id}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState icon="credit-card" title="No online payments found." />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        ListFooterComponent={<Pagination page={page} totalPages={data?.pagination?.totalPages ?? 1} onChange={setPage} total={data?.pagination?.total} style={{ marginTop: 12 }} />}
        renderItem={({ item }) => (
          <Card padding={14} onPress={() => setDetail(item)}>
            <Row gap={8} justify="space-between">
              <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {item.name || "Customer"}
              </T>
              <T variant="bodyStrong">{formatMoney(item.amount)}</T>
            </Row>
            <T variant="small" color="muted" numberOfLines={1}>
              {item.purpose} · {item.phone}
            </T>
            <Row gap={8} justify="space-between" style={{ marginTop: 6 }}>
              <T variant="caption" color="faint" numberOfLines={1} style={{ flex: 1 }}>
                {item.transactionId} · {formatDateTime(item.paidAt || item.createdAt)}
              </T>
              <Badge label={titleCase(item.status)} tone={statusTone(item.status)} />
            </Row>
          </Card>
        )}
      />
      <Sheet visible={!!detail} onClose={() => setDetail(null)} title="Payment details">
        {detail ? (
          <Col gap={12}>
            <InfoGrid items={detailRows} columns={1} />
            <Row gap={8} wrap>
              <Button title="Copy transaction ID" icon="copy" variant="secondary" size="sm" onPress={() => void copyText(detail.transactionId, "Transaction ID copied")} />
              {can("online-payment", "delete") ? <Button title="Delete" icon="trash-2" variant="danger" size="sm" onPress={() => void remove(detail)} /> : null}
            </Row>
          </Col>
        ) : null}
      </Sheet>
    </Screen>
  );
}

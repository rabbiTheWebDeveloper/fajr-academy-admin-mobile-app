import React, { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { academyMonthKey, shiftMonthKey, titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Button, ButtonRow, Card, Divider, EmptyState, ErrorState, Fab, FilterRow, IconButton, MonthPicker, Row, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, confirmAsync, toast } from "@/ui";

import { sharePayrollPdf, sharePayrollSheet } from "@/screens/staff/payroll/exports";
import { PaySlipSheet, PayrollFormSheet, type PickableStaff } from "@/screens/staff/payroll/PayrollSheets";
import { STATUS_OPTIONS, STATUS_STYLE, monthLabel, type Payroll, type PayrollReply } from "@/screens/staff/payroll/types";
import { ListHeading, capFirst, dashToSpace, staffMatches, taka } from "@/screens/staff/shared";

function Amount({ label, value, color, strong }: { label: string; value: string; color?: "success" | "danger" | "primary"; strong?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: "flex-end" }}>
      <T variant="caption" color="faint">
        {label}
      </T>
      <T variant={strong ? "bodyStrong" : "smallStrong"} color={color ?? "text"} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

const PayrollCard = React.memo(function PayrollCard({ payroll, marking, onSlip, onEdit, onDelete, onMarkPaid }: { payroll: Payroll; marking: boolean; onSlip: (p: Payroll) => void; onEdit: (p: Payroll) => void; onDelete: (p: Payroll) => void; onMarkPaid: (id: string) => void }) {
  const { c } = useTheme();
  const s = STATUS_STYLE[payroll.status] ?? STATUS_STYLE.pending;
  return (
    <Card padding={14} onPress={() => onSlip(payroll)}>
      <Row align="flex-start" gap={10}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {payroll.staff?.fullName || "—"}
          </T>
          <T variant="small" color="muted" numberOfLines={1}>
            {titleCase(dashToSpace(payroll.staff?.department)) || "—"}
          </T>
        </View>
        <Badge label={capFirst(payroll.status)} tone={s.tone} icon={s.icon} />
      </Row>
      <Row gap={8} style={{ marginTop: 12 }}>
        <Amount label="Basic" value={taka(payroll.basicSalary)} />
        <Amount label="Bonus" value={`+${taka(payroll.performanceBonus)}`} color="success" />
        <Amount label="Deductions" value={`-${taka(payroll.totalDeductions)}`} color="danger" />
        <Amount label="Net" value={taka(payroll.netSalary)} strong />
      </Row>
      <Divider style={{ marginVertical: 10 }} />
      <Row justify="space-between">
        <Row gap={4}>
          <IconButton icon="eye" accessibilityLabel="View pay slip" onPress={() => onSlip(payroll)} />
          <IconButton icon="edit-2" accessibilityLabel="Edit payroll" onPress={() => onEdit(payroll)} />
          <IconButton icon="trash-2" color={c.danger} accessibilityLabel="Delete payroll" onPress={() => onDelete(payroll)} />
        </Row>
        {payroll.status === "pending" ? <Button title={marking ? "..." : "Mark Paid"} size="sm" variant="success" icon="check" disabled={marking} onPress={() => onMarkPaid(payroll._id)} /> : null}
      </Row>
    </Card>
  );
});

/** Staff Payroll (the website's /staff-management/payroll): one month's payroll with totals, exports and add / edit / delete / mark paid */
export default function StaffPayrollScreen() {
  const { c } = useTheme();
  const thisMonth = academyMonthKey();
  const [month, setMonth] = useState(thisMonth);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [markingPaid, setMarkingPaid] = useState<string | null>(null);
  const [slip, setSlip] = useState<Payroll | null>(null);
  const [form, setForm] = useState<{ editing: Payroll | null } | null>(null);
  const [formSeq, setFormSeq] = useState(0);
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | "csv" | null>(null);

  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<PayrollReply>("/api/staff/payroll", { month, limit: 500, status: statusFilter });
  // The form's staff picker, loaded the way the website loads it
  const staffFetch = useFetch<{ staff?: PickableStaff[] }>("/api/staff", { limit: 1000 });
  const staffList = useMemo(() => staffFetch.data?.staff ?? [], [staffFetch.data]);

  const payrolls = useMemo(() => data?.payrolls ?? [], [data]);
  const totals = data?.totals ?? {};
  const filtered = useMemo(() => payrolls.filter((p) => staffMatches(p.staff, search)), [payrolls, search]);
  const paidCount = payrolls.filter((p) => p.status === "paid").length;
  const pendingCount = payrolls.filter((p) => p.status === "pending").length;

  // The footer row of the website's table: sums of the rows on show
  const footer = useMemo(
    () => ({
      basic: filtered.reduce((a, p) => a + (p.basicSalary || 0), 0),
      bonus: filtered.reduce((a, p) => a + (p.performanceBonus || 0), 0),
      deductions: filtered.reduce((a, p) => a + (p.totalDeductions || 0), 0),
      net: filtered.reduce((a, p) => a + (p.netSalary || 0), 0),
    }),
    [filtered]
  );

  const markPaid = useCallback(
    async (id: string) => {
      setMarkingPaid(id);
      try {
        await api.put(`/api/staff/payroll/${id}`, { status: "paid", paymentMethod: "bank-transfer" });
        setData((prev) => (prev ? { ...prev, payrolls: prev.payrolls.map((p) => (p._id === id ? { ...p, status: "paid" } : p)) } : prev));
        toast.success("Marked as paid.");
      } catch (e) {
        toast.error(errorMessage(e, "Failed to mark as paid."));
      } finally {
        setMarkingPaid(null);
      }
    },
    [setData]
  );

  const remove = useCallback(
    async (p: Payroll) => {
      const ok = await confirmAsync({
        title: "Delete Payroll Record?",
        message: `Are you sure you want to delete the payroll record for ${p.staff?.fullName ?? ""} for ${monthLabel(p.month)}? This cannot be undone.`,
        confirmText: "Yes, Delete",
        destructive: true,
      });
      if (!ok) return;
      try {
        await api.delete(`/api/staff/payroll/${p._id}`);
        toast.success("Payroll deleted successfully!");
        void reload();
      } catch (e) {
        toast.error(errorMessage(e));
      }
    },
    [reload]
  );

  const runExport = async (kind: "pdf" | "xlsx" | "csv") => {
    setExporting(kind);
    try {
      if (kind === "pdf") await sharePayrollPdf(filtered, month);
      else await sharePayrollSheet(filtered, month, kind === "csv");
    } catch (e) {
      toast.error(errorMessage(e, "Could not create the file."));
    } finally {
      setExporting(null);
    }
  };

  const openCreate = () => {
    setForm({ editing: null });
    setFormSeq((n) => n + 1);
  };
  const onEdit = useCallback((p: Payroll) => {
    setForm({ editing: p });
    setFormSeq((n) => n + 1);
  }, []);
  const onSlip = useCallback((p: Payroll) => setSlip(p), []);
  const onDelete = useCallback((p: Payroll) => void remove(p), [remove]);
  const onMarkPaid = useCallback((id: string) => void markPaid(id), [markPaid]);

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles />
        <SkeletonList />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  const header = (
    <View style={{ gap: 16, marginBottom: 12 }}>
      <MonthPicker value={month} min={shiftMonthKey(thisMonth, -11)} max={thisMonth} onChange={setMonth} />
      <TileGrid>
        <StatTile label="Total Net Payroll" value={taka(totals.totalNet || 0)} icon="dollar-sign" gradient="blue" />
        <StatTile label="Total Bonus" value={taka(totals.totalBonus || 0)} icon="trending-up" gradient="emerald" />
        <StatTile label="Total Deductions" value={taka(totals.totalDeductions || 0)} icon="minus-circle" gradient="rose" />
        <StatTile label="Paid / Pending" value={`${paidCount} / ${pendingCount}`} icon="check-circle" gradient="violet" />
      </TileGrid>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by name or department..." />
      <FilterRow>
        <Select compact value={statusFilter} options={[{ value: "", label: "All Status" }, ...STATUS_OPTIONS]} onChange={setStatusFilter} title="Status" containerStyle={{ minWidth: 140 }} />
      </FilterRow>
      <ButtonRow>
        <Button title="PDF" icon="file-text" size="sm" variant="dangerSoft" loading={exporting === "pdf"} disabled={!!exporting} onPress={() => void runExport("pdf")} />
        <Button title="Excel" icon="grid" size="sm" variant="secondary" loading={exporting === "xlsx"} disabled={!!exporting} onPress={() => void runExport("xlsx")} />
        <Button title="CSV" icon="download" size="sm" variant="secondary" loading={exporting === "csv"} disabled={!!exporting} onPress={() => void runExport("csv")} />
      </ButtonRow>
      <ListHeading title={`Payroll — ${monthLabel(month)}`} count={filtered.length} />
      {error ? <ErrorState compact message={error} onRetry={() => void reload()} /> : null}
      {loading ? <SkeletonList count={3} /> : null}
    </View>
  );

  const totalsCard =
    !loading && filtered.length > 0 ? (
      <Card tone="neutral" style={{ marginTop: 12 }}>
        <T variant="smallStrong">Totals ({filtered.length} staff)</T>
        <Row gap={8} style={{ marginTop: 8 }}>
          <Amount label="Basic" value={taka(footer.basic)} />
          <Amount label="Bonus" value={`+${taka(footer.bonus)}`} color="success" />
          <Amount label="Deductions" value={`-${taka(footer.deductions)}`} color="danger" />
          <Amount label="Net" value={taka(footer.net)} color="primary" strong />
        </Row>
      </Card>
    ) : undefined;

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          data={loading ? [] : filtered}
          keyExtractor={(p) => p._id}
          renderItem={({ item }) => <PayrollCard payroll={item} marking={markingPaid === item._id} onSlip={onSlip} onEdit={onEdit} onDelete={onDelete} onMarkPaid={onMarkPaid} />}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          ListHeaderComponent={header}
          ListFooterComponent={totalsCard}
          ListEmptyComponent={loading ? undefined : <EmptyState icon="credit-card" title="No payroll records for this period." />}
          contentContainerStyle={{ padding: 16, paddingBottom: 96 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>

      <Fab label="Add Payroll" onPress={openCreate} />

      <PaySlipSheet payroll={slip} month={month} onClose={() => setSlip(null)} />
      {form ? <PayrollFormSheet key={`payroll-${formSeq}`} visible editing={form.editing} defaultMonth={month} staffList={staffList} onClose={() => setForm(null)} onSaved={() => void reload()} /> : null}
    </>
  );
}

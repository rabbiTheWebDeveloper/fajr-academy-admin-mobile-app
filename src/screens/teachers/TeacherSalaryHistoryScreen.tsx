import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { copyText, successFeedback } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { useNav, useRouteParams, useSetTitle } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import {
  Avatar,
  Badge,
  Button,
  ButtonRow,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  GradientCard,
  IconButton,
  Row,
  Screen,
  SearchBar,
  Segmented,
  Select,
  SkeletonList,
  SkeletonTiles,
  StatTile,
  T,
  TileGrid,
  toast,
  type Option,
} from "@/ui";

import { MODULE, monthYear, photoUrl, statusTone, taka, formatDotDate } from "@/screens/teachers/parts/helpers";
import { printVoucher, shareStatementPdf, shareStatementXlsx, shareVoucher } from "@/screens/teachers/parts/salary-docs";
import { PaymentInfoSheet } from "@/screens/teachers/parts/TeacherSheets";
import type { SalaryHistoryReply, SalaryRecord, Teacher } from "@/screens/teachers/parts/types";

type StatusFilter = "all" | "paid" | "pending";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const SalaryRow = React.memo(function SalaryRow({ s, approving, downloading, onApprove, onDownload, onPrint }: { s: SalaryRecord; approving: boolean; downloading: boolean; onApprove: (s: SalaryRecord) => void; onDownload: (s: SalaryRecord) => void; onPrint: (s: SalaryRecord) => void }) {
  const calc = Number(s.calculatedAmount ?? s.baseValue ?? 0);
  const bonus = Number(s.bonus ?? 0);
  const deduction = Number(s.deduction ?? 0);
  const base = Number(s.baseValue ?? 0);
  const isPercentage = s.salaryType === "per-student-percentage";
  const isPaid = s.status === "paid";
  return (
    <Card style={{ gap: 10 }}>
      <Row justify="space-between" align="flex-start" gap={10}>
        <T variant="title" style={{ flex: 1 }}>
          {monthYear(s.month)}
        </T>
        <View style={{ alignItems: "flex-end", gap: 4 }}>
          <Badge label={isPaid ? "Paid" : "Pending"} icon={isPaid ? "check" : "clock"} tone={isPaid ? "success" : "warning"} />
          {isPaid && s.paidAt ? (
            <T variant="caption" color="faint">
              {formatDotDate(s.paidAt)}
            </T>
          ) : null}
        </View>
      </Row>
      {/* The voucher ID gets the card's full width (and may wrap) because its random tail is what tells two
          vouchers of the same month apart, so it must never be cut off */}
      {s.invoiceId ? (
        <Row gap={4}>
          <T variant="mono" color="faint" numberOfLines={2} selectable style={{ flex: 1 }}>
            {s.invoiceId}
          </T>
          <IconButton icon="copy" size={30} accessibilityLabel="Copy voucher ID" onPress={() => void copyText(s.invoiceId as string, "Voucher ID copied")} />
        </Row>
      ) : (
        <T variant="caption" color="faint" style={{ fontStyle: "italic" }}>
          No voucher ID
        </T>
      )}
      <Row justify="space-between" align="flex-start">
        <View style={{ flex: 1 }}>
          <T variant="smallStrong">{isPercentage ? `${base}% Revenue Share` : "Fixed Monthly"}</T>
          <T variant="caption" color="muted">
            {isPercentage ? `${s.totalStudents || 0} students · ${taka(s.totalStudentFees || 0)} fees` : "Regular Salary"}
          </T>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <T variant="caption" color="muted">
            Base {taka(base)}
          </T>
          {bonus > 0 ? (
            <T variant="caption" color="success" weight="700">
              +{taka(bonus)}
            </T>
          ) : null}
          {deduction > 0 ? (
            <T variant="caption" color="danger" weight="700">
              -{taka(deduction)}
            </T>
          ) : null}
        </View>
      </Row>
      <Divider />
      <Row justify="space-between">
        <T variant="small" color="muted">
          Net Payable
        </T>
        <T variant="h2">{taka(calc)}</T>
      </Row>
      <ButtonRow>
        {!isPaid ? <Button title="Pay Now" icon="check" variant="success" size="sm" loading={approving} onPress={() => onApprove(s)} /> : null}
        <Button title="Payslip PDF" icon="download" variant="secondary" size="sm" loading={downloading} onPress={() => onDownload(s)} />
        <Button title="Print" icon="printer" variant="secondary" size="sm" onPress={() => onPrint(s)} />
      </ButtonRow>
    </Card>
  );
});

/** A teacher's salary history & payout ledger: totals, filters, statement exports, pay now and payslips */
export default function TeacherSalaryHistoryScreen() {
  const { id } = useRouteParams<{ id: string }>();
  const nav = useNav();
  const setTitle = useSetTitle();
  const { c } = useTheme();
  const { can } = usePermissions();
  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<SalaryHistoryReply>(id ? `/api/teachers/${id}/salary-history` : null);

  const [status, setStatus] = useState<StatusFilter>("all");
  const [year, setYear] = useState("all");
  const [search, setSearch] = useState("");
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null);
  const [paymentFor, setPaymentFor] = useState<Teacher | null>(null);

  const teacher = data?.teacher ?? null;
  const history = useMemo(() => data?.history ?? [], [data]);
  const summary = data?.summary ?? null;

  useEffect(() => {
    if (teacher) setTitle(`Salary · ${teacher.fullName}`);
  }, [teacher, setTitle]);

  const years = useMemo<Option[]>(() => {
    const list = Array.from(new Set(history.map((s) => s.month?.split("-")[0]).filter((y): y is string => !!y))).sort((a, b) => b.localeCompare(a));
    return [{ value: "all", label: "All Years" }, ...list.map((y) => ({ value: y, label: y }))];
  }, [history]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return history.filter((s) => {
      const matchesStatus = status === "all" || s.status === status;
      const matchesYear = year === "all" || s.month?.startsWith(year);
      const matchesSearch = !q || monthYear(s.month).toLowerCase().includes(q) || (s.invoiceId ?? "").toLowerCase().includes(q) || (s.notes ?? "").toLowerCase().includes(q);
      return matchesStatus && matchesYear && matchesSearch;
    });
  }, [history, status, year, search]);

  const approve = useCallback(
    async (s: SalaryRecord) => {
      setApprovingId(s._id);
      try {
        await api.patch("/api/admin/teacher-salary", { salaryId: s._id, status: "paid" });
        successFeedback();
        toast.success("Salary marked as paid successfully!");
        void reload();
      } catch (e) {
        toast.error(errorMessage(e, "Failed to approve salary."));
      } finally {
        setApprovingId(null);
      }
    },
    [reload]
  );

  const download = useCallback(
    async (s: SalaryRecord) => {
      if (!teacher) return;
      setDownloadingId(s._id);
      try {
        await shareVoucher(teacher, s);
      } catch (e) {
        toast.error(errorMessage(e, "Could not create the payslip."));
      } finally {
        setDownloadingId(null);
      }
    },
    [teacher]
  );

  const print = useCallback(
    (s: SalaryRecord) => {
      if (teacher) printVoucher(teacher, s).catch((e: unknown) => toast.error(errorMessage(e, "Could not open the print dialog.")));
    },
    [teacher]
  );

  const runExport = async (kind: "pdf" | "xlsx") => {
    if (!teacher) return;
    setExporting(kind);
    try {
      if (kind === "pdf") await shareStatementPdf(teacher, filtered, summary);
      else await shareStatementXlsx(teacher, filtered);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to export the statement."));
    } finally {
      setExporting(null);
    }
  };

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={4} />
        <SkeletonList count={3} lines={3} />
      </Screen>
    );
  }
  if (!data || !teacher) {
    return (
      <Screen>
        <ErrorState message={error || "Failed to load salary history."} onRetry={retry} />
      </Screen>
    );
  }

  const p = teacher.paymentInfo || {};
  const salary = teacher.salary || 0;
  const paidCount = summary?.paidCount || 0;
  const pendingCount = summary?.pendingCount || 0;
  // The salary-history route sends the photo without the female-photos rule (every other teacher route applies it),
  // so the rule is applied here: a female teacher's photo only for accounts holding female-photos Read, else her initial
  const showPhoto = teacher.gender !== "female" || can("female-photos", "read");
  // Both disburse buttons open Teacher Salaries, which needs teacher-salaries Read. The website shows them to everyone,
  // but here they are hidden from roles that would only reach an "Access restricted" page
  const canDisburse = can("teacher-salaries", "read");
  // Same check as the list's "Payment Info" action: editing the payout account is a teacher update
  const canEditPayment = can(MODULE, "update");

  const header = (
    <View style={{ gap: 16, paddingBottom: 4 }}>
      <GradientCard gradient="navy" style={{ gap: 12 }}>
        <Row gap={12}>
          <Avatar uri={showPhoto ? photoUrl(teacher.avatar) : undefined} name={teacher.fullName} size={52} />
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="h2" color="onDark" numberOfLines={2}>
              {teacher.fullName}
            </T>
            <Row wrap gap={6}>
              <Badge label={teacher.teacherId || "—"} tone="violet" />
              <Badge label={teacher.status || "—"} tone={statusTone(teacher.status)} />
            </Row>
          </View>
        </Row>
        <T variant="small" color="onDarkMuted">
          {teacher.designation || "Faculty Member"} · Base: {salary > 0 ? (teacher.salaryType === "per-student-percentage" ? `${salary}% revenue share` : `${taka(salary)} / mo`) : "Not Configured"}
        </T>
        <View style={{ gap: 4 }}>
          <T variant="smallStrong" color="onDark">
            Payment Method: {p.method || "Not set"}
          </T>
          {p.accountNumber ? (
            <T variant="mono" color="onDarkMuted">
              {p.accountNumber} ({p.accountName || teacher.fullName})
            </T>
          ) : null}
          {p.bankName ? (
            <T variant="caption" color="onDarkMuted">
              {p.bankName}
            </T>
          ) : null}
        </View>
        {canDisburse || canEditPayment ? (
          <ButtonRow>
            {canDisburse ? <Button title="Disburse New Month" icon="plus" variant="gold" size="sm" onPress={() => nav.go("TeacherSalaries")} /> : null}
            {canEditPayment ? <Button title="Edit Payment Details" icon="edit-2" variant="secondary" size="sm" onPress={() => setPaymentFor(teacher)} /> : null}
          </ButtonRow>
        ) : null}
      </GradientCard>

      {/* A tile's subtitle is one line of about 20 characters on a 360 px phone, so the website's longer
          subtitles ("2 disbursements completed", "Performance / Special Additions") are shortened to fit */}
      <TileGrid>
        <StatTile label="Lifetime Paid" value={taka(summary?.totalPaid || 0)} sub={plural(paidCount, "disbursement")} icon="check-circle" gradient="emerald" />
        <StatTile label="Pending Due" value={taka(summary?.totalPending || 0)} sub={`${plural(pendingCount, "month")} unpaid`} icon="clock" gradient="amber" />
        <StatTile label="Total Bonuses" value={taka(summary?.totalBonus || 0)} sub="Extra pay added" icon="trending-up" gradient="blue" />
        <StatTile label="Total Deductions" value={taka(summary?.totalDeduction || 0)} sub="Penalties / leave" icon="trending-down" gradient="rose" />
      </TileGrid>

      <Segmented
        value={status}
        onChange={setStatus}
        options={[
          { value: "all", label: "All", count: history.length },
          { value: "paid", label: "Paid", count: summary?.paidCount || 0 },
          { value: "pending", label: "Pending", count: summary?.pendingCount || 0 },
        ]}
      />
      <Row gap={10}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search month or invoice..." style={{ flex: 1 }} />
        {years.length > 1 ? <Select compact value={year} options={years} onChange={setYear} title="Year" containerStyle={{ width: 120 }} /> : null}
      </Row>
      <ButtonRow>
        <Button title="Statement (PDF)" icon="file-text" variant="navy" size="sm" loading={exporting === "pdf"} disabled={filtered.length === 0 || exporting !== null} onPress={() => void runExport("pdf")} />
        <Button title="Excel" icon="grid" variant="success" size="sm" loading={exporting === "xlsx"} disabled={filtered.length === 0 || exporting !== null} onPress={() => void runExport("xlsx")} />
      </ButtonRow>
      {error ? <ErrorState compact message={error} onRetry={retry} /> : null}
    </View>
  );

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          data={filtered}
          keyExtractor={(s) => s._id}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
          ListHeaderComponent={header}
          ListEmptyComponent={
            history.length === 0 ? (
              <EmptyState icon="file-text" title="No Salary Records Found" message="No salary disbursements have been generated for this teacher yet." actionLabel={canDisburse ? "Disburse Salary Record" : undefined} onAction={canDisburse ? () => nav.go("TeacherSalaries") : undefined} />
            ) : (
              <EmptyState icon="search" title="No Salary Records Found" message="No records match the active search and filter options." />
            )
          }
          ListFooterComponent={
            <T variant="small" color="muted" center style={{ marginTop: 8 }}>
              Showing {filtered.length} of {history.length} recorded disbursements
            </T>
          }
          renderItem={({ item }) => <SalaryRow s={item} approving={approvingId === item._id} downloading={downloadingId === item._id} onApprove={(s) => void approve(s)} onDownload={(s) => void download(s)} onPrint={print} />}
        />
      </Screen>
      <PaymentInfoSheet
        teacher={paymentFor}
        onClose={() => setPaymentFor(null)}
        onSaved={(info) => setData((prev) => (prev && prev.teacher ? { ...prev, teacher: { ...prev.teacher, paymentInfo: info } } : prev))}
      />
    </>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { ActionMenu, Banner, Button, ButtonRow, EmptyState, ErrorState, Fab, Pagination, Row, Screen, SkeletonList, T, toast } from "@/ui";
import FinanceFilters from "@/screens/finance/finance/FinanceFilters";
import FinanceSummary from "@/screens/finance/finance/FinanceSummary";
import ImportSheet from "@/screens/finance/finance/ImportSheet";
import PaymentFormSheet from "@/screens/finance/finance/PaymentFormSheet";
import SegmentTabs from "@/screens/finance/finance/SegmentTabs";
import TransactionCard from "@/screens/finance/finance/TransactionCard";
import TransactionSheet from "@/screens/finance/finance/TransactionSheet";
import { exportFinance, type ExportFormat } from "@/screens/finance/lib/finance-export";
import {
  SEGMENTS,
  SEGMENT_LABELS,
  currentMonth,
  defaultFilters,
  filterParams,
  formatDate,
  formatTaka,
  segmentHint,
  type FinanceFilters as Filters,
  type FinanceSummary as Summary,
  type Payment,
  type Segment,
} from "@/screens/finance/lib/finance-shared";
import { loadBatch, makeInvoice } from "@/screens/finance/lib/invoice";
import { savePaymentChange, updatePayment } from "@/screens/finance/lib/payment-api";
import { formatCount } from "@/screens/finance/lib/plain-format";

const PAGE_SIZE = 20;
/** The tab value for "every payment" (the tabs need a non-empty value) */
const ALL_TAB = "all";
const SEARCH_DELAY_MS = 350;

interface ListResponse {
  payments: Payment[];
  total: number;
  totalPages: number;
  totalAmount: number;
}

interface StatsResponse {
  stats?: { summary?: Summary };
}

const EXPORT_CHOICES: { format: ExportFormat; title: string; hint: string; icon: "file-text" | "grid" | "file" }[] = [
  { format: "pdf", title: "PDF statement", hint: "Formatted report with totals", icon: "file-text" },
  { format: "xlsx", title: "Excel workbook", hint: "Microsoft Excel (.xlsx)", icon: "grid" },
  { format: "csv", title: "CSV file", hint: "Comma-separated values (.csv)", icon: "file" },
];

/** What the numbers on screen cover, in words: "November 2026", "All months · created 1 Nov 2026 – 10 Nov 2026" */
function describeScope(filters: Filters) {
  const parts = [filters.month || "All months"];
  if (filters.segment) parts.unshift(SEGMENT_LABELS[filters.segment]);
  if (filters.startDate || filters.endDate) {
    parts.push(`created ${filters.startDate ? formatDate(filters.startDate) : "any day"} – ${filters.endDate ? formatDate(filters.endDate) : "today"}`);
  }
  if (filters.search) parts.push(`matching "${filters.search}"`);
  return parts.join(" · ");
}

const PRINT_ERROR = "Could not update the printed mark.";

/** Finance & Billing (website /finance): record payments, follow what is collected and still due, and print invoices */
export default function FinanceScreen() {
  const nav = useNav();
  const { user } = useAuth();
  // The website offers the Excel import to the super-admin role only, and its API checks the same
  const isSuperAdmin = user?.role === "super-admin";

  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Payment | null>(null);
  /** The payment form: a payment to edit, "new" to record one, or closed */
  const [formTarget, setFormTarget] = useState<Payment | "new" | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState<ExportFormat | null>(null);
  const [exportError, setExportError] = useState("");
  const [invoiceBusyId, setInvoiceBusyId] = useState<string | null>(null);
  const [printBusyId, setPrintBusyId] = useState<string | null>(null);

  // The sheets keep showing their last record while they slide away
  const lastSelected = useRef<Payment | null>(null);
  if (selected) lastSelected.current = selected;
  const lastForm = useRef<Payment | null>(null);
  if (formTarget) lastForm.current = formTarget === "new" ? null : formTarget;

  // The list is asked for once typing pauses, not on every key
  useEffect(() => {
    const value = searchText.trim();
    const timer = setTimeout(() => {
      setFilters((current) => (current.search === value ? current : { ...current, search: value }));
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText]);

  const list = useFetch<ListResponse>("/api/payments", { ...filterParams(filters), page, limit: PAGE_SIZE });
  // The summary ignores the page, the status and the "recorded by" filter, so changing those never reloads it
  const stats = useFetch<StatsResponse>("/api/payments", { stats: "true", ...filterParams(filters, { forSummary: true }) });

  const payments = useMemo(() => list.data?.payments ?? [], [list.data]);
  const total = list.data?.total ?? 0;
  const totalPages = Math.max(1, list.data?.totalPages ?? 1);
  const summary = stats.data?.stats?.summary;
  const segments = summary?.segments;
  // A reload that starts after an awaited request must ask for what is on screen by then: the page, search or filters
  // may have changed meanwhile, and each reload function is tied to the filters of the render that made it. So the
  // latest ones are called through refs, which also keeps the callbacks below stable for the memoised cards.
  const reloadListRef = useRef(list.reload);
  reloadListRef.current = list.reload;
  const reloadStatsRef = useRef(stats.reload);
  reloadStatsRef.current = stats.reload;

  const change = useCallback((patch: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }, []);
  const hasFilters = Boolean(searchText.trim() || filters.status || filters.type || filters.startDate || filters.endDate || filters.createdBy) || filters.month !== currentMonth();
  // Clearing the filters keeps the tab: it is a view, not a filter
  const clearFilters = () => {
    setSearchText("");
    setFilters((current) => ({ ...defaultFilters(), segment: current.segment }));
    setPage(1);
  };
  const reloadAll = useCallback(() => {
    void reloadListRef.current();
    void reloadStatsRef.current();
  }, []);

  /** Makes the invoice and, the first time, remembers that the receipt was printed */
  const invoiceFor = useCallback(
    async (payment: Payment, print: boolean, combined = false) => {
      const batch = combined && payment.batchId ? await loadBatch(payment.batchId) : [];
      await makeInvoice(payment, print, batch);
      // The combined receipt covers the other months too
      const others = batch.filter((item) => item._id !== payment._id && !item.print);
      if (payment.print && others.length === 0) return;
      try {
        await Promise.all(others.map((item) => updatePayment(item._id, { print: true }, PRINT_ERROR)));
        // Read back through the photo rule, never the PUT reply as it is: the reply skips it (see payment-api.ts)
        const updated = await updatePayment(payment._id, { print: true }, PRINT_ERROR);
        setSelected((current) => (current?._id === payment._id ? (updated ?? { ...current, print: true }) : current));
        void reloadListRef.current();
      } catch {
        // The receipt itself was made; the printed mark can be set by hand from the list
      }
    },
    []
  );

  const rowInvoice = useCallback(
    async (payment: Payment) => {
      setInvoiceBusyId(payment._id);
      try {
        await invoiceFor(payment, false);
      } catch {
        toast.error("Could not create the invoice. Please try again.");
      } finally {
        setInvoiceBusyId(null);
      }
    },
    [invoiceFor]
  );

  const togglePrint = useCallback(
    async (payment: Payment) => {
      setPrintBusyId(payment._id);
      try {
        await savePaymentChange(payment._id, { print: !payment.print }, PRINT_ERROR);
        void reloadListRef.current();
      } catch (e) {
        toast.error(errorMessage(e, PRINT_ERROR));
      } finally {
        setPrintBusyId(null);
      }
    },
    []
  );

  const runExport = async (format: ExportFormat) => {
    setExportBusy(format);
    setExportError("");
    try {
      const problem = await exportFinance(format, filters);
      if (problem) setExportError(problem);
    } catch (e) {
      setExportError(errorMessage(e, "The export failed. Please try again."));
    } finally {
      setExportBusy(null);
    }
  };

  const onRefresh = async () => {
    await Promise.all([list.refresh(), stats.refresh()]);
  };

  const openPayment = useCallback((payment: Payment) => setSelected(payment), []);
  const onRowInvoice = useCallback((payment: Payment) => void rowInvoice(payment), [rowInvoice]);
  const onRowPrint = useCallback((payment: Payment) => void togglePrint(payment), [togglePrint]);

  const listTitle = filters.segment ? `${SEGMENT_LABELS[filters.segment]} invoices` : "Transactions";
  const emptyTitle = hasFilters
    ? "No transactions match these filters"
    : filters.segment
      ? `No ${SEGMENT_LABELS[filters.segment].toLowerCase()} invoices for ${filters.month || "any month"}`
      : `No transactions for ${filters.month || "any month"} yet`;
  const emptyHint = hasFilters ? "Try another month, status or search." : filters.segment ? segmentHint(filters.segment, filters.month) : "Use “Record payment” to add the first one.";

  return (
    <>
      <Screen onRefresh={onRefresh} refreshing={list.refreshing || stats.refreshing} contentStyle={{ paddingBottom: 110 }}>
        <ButtonRow>
          <Button
            title={exportBusy ? "Preparing…" : "Export"}
            icon="download"
            variant="outline"
            size="sm"
            loading={exportBusy !== null}
            disabled={total === 0}
            onPress={() => setExportOpen(true)}
          />
          <Button title="Manual invoice" icon="edit-3" variant="outline" size="sm" onPress={() => nav.go("ManualInvoice")} />
          {isSuperAdmin ? <Button title="Import Excel" icon="upload" variant="outline" size="sm" onPress={() => setImportOpen(true)} /> : null}
        </ButtonRow>

        {exportError ? <Banner tone="danger" message={exportError} onClose={() => setExportError("")} /> : null}

        <View style={{ gap: 6 }}>
          <SegmentTabs
            value={filters.segment || ALL_TAB}
            onChange={(value) => change({ segment: value === ALL_TAB ? "" : (value as Segment) })}
            options={SEGMENTS.map((segment) => ({ value: segment || ALL_TAB, label: SEGMENT_LABELS[segment], count: segments?.[segment || "all"]?.count }))}
          />
          {filters.segment ? (
            <T variant="caption" color="muted">
              {segmentHint(filters.segment, filters.month)}
            </T>
          ) : null}
        </View>

        <FinanceFilters
          filters={filters}
          onChange={change}
          searchText={searchText}
          onSearchText={setSearchText}
          hasFilters={hasFilters}
          onClear={clearFilters}
          resultText={list.data ? `${formatCount(total)} ${total === 1 ? "transaction" : "transactions"} · ${formatTaka(list.data.totalAmount)}` : "Loading…"}
        />

        <FinanceSummary
          summary={summary}
          loading={stats.loading}
          error={stats.error}
          onRetry={stats.retry}
          scopeLabel={describeScope(filters)}
          status={filters.status}
          onStatus={(status) => change({ status })}
          createdBy={filters.createdBy}
          onCreator={(row) => change({ createdBy: row?.userId ?? "", createdByName: row?.name ?? "" })}
        />

        <View style={{ gap: 12, opacity: list.loading && list.data ? 0.6 : 1 }}>
          <Row justify="space-between">
            <T variant="title">
              {listTitle}{" "}
              <T variant="body" color="muted">
                ({formatCount(total)})
              </T>
            </T>
            {totalPages > 1 ? (
              <T variant="caption" color="muted">
                Page {page} of {totalPages}
              </T>
            ) : null}
          </Row>

          {list.loading && !list.data ? (
            <SkeletonList count={5} lines={3} />
          ) : list.error && !list.data ? (
            <ErrorState message={list.error} onRetry={list.retry} />
          ) : (
            <>
              {list.error ? <Banner tone="danger" message={`${list.error} Showing the last loaded list.`} /> : null}
              {payments.length === 0 ? (
                <EmptyState icon="file-text" title={emptyTitle} message={emptyHint} actionLabel={hasFilters ? "Clear filters" : undefined} onAction={hasFilters ? clearFilters : undefined} />
              ) : (
                payments.map((payment) => (
                  <TransactionCard
                    key={payment._id}
                    payment={payment}
                    onOpen={openPayment}
                    onInvoice={onRowInvoice}
                    onTogglePrint={onRowPrint}
                    invoiceBusy={invoiceBusyId === payment._id}
                    printBusy={printBusyId === payment._id}
                  />
                ))
              )}
              <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
            </>
          )}
        </View>
      </Screen>

      <Fab icon="plus" label="Record payment" onPress={() => setFormTarget("new")} />

      <ActionMenu
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export"
        subtitle={`All ${formatCount(total)} matching transactions, not just this page`}
        actions={EXPORT_CHOICES.map((choice) => ({ key: choice.format, label: choice.title, description: choice.hint, icon: choice.icon, disabled: exportBusy !== null, onPress: () => void runExport(choice.format) }))}
      />

      <TransactionSheet
        payment={selected ?? lastSelected.current}
        visible={!!selected && !formTarget}
        onClose={() => setSelected(null)}
        onEdit={(payment) => setFormTarget(payment)}
        onChanged={(payment) => {
          // Already read back through the photo rule by the sheet (see payment-api.ts), so it can replace the one shown
          setSelected(payment ?? null);
          reloadAll();
          toast.success("Payment updated");
        }}
        onDeleted={() => {
          setSelected(null);
          // Deleting the only row of the last page would leave an empty page behind
          if (payments.length === 1 && page > 1) setPage(page - 1);
          else void reloadListRef.current();
          void reloadStatsRef.current();
          toast.success("Payment deleted");
        }}
        onInvoice={invoiceFor}
      />

      <PaymentFormSheet
        visible={!!formTarget}
        payment={formTarget === "new" ? null : (formTarget ?? lastForm.current)}
        onClose={() => setFormTarget(null)}
        onSaved={(payment, created, count) => {
          setFormTarget(null);
          // Back to the details of the edited payment (read back through the photo rule by the form); a new one just
          // appears in the list
          setSelected(created ? null : (payment ?? null));
          reloadAll();
          toast.success(created ? (count && count > 1 ? `${count} monthly payments recorded` : `Payment recorded${payment?.transactionId ? ` (${payment.transactionId})` : ""}`) : "Payment updated");
        }}
      />

      {isSuperAdmin ? (
        <ImportSheet
          visible={importOpen}
          onClose={() => setImportOpen(false)}
          onSuccess={reloadAll}
          sampleStudentIds={payments.map((payment) => payment.student?.studentId).filter((id): id is string => Boolean(id))}
        />
      ) : null}
    </>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useRoute } from "@react-navigation/native";

import { useDebounced, useFetch } from "@/lib/hooks";
import { useRouteParams } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { Banner, Button, ButtonRow, EmptyState, ErrorState, Row, Screen, Segmented, SkeletonList, SkeletonTiles, T } from "@/ui";
import ColumnsTable from "@/screens/finance/salary/ColumnsTable";
import { MonthOverview, SummaryTiles } from "@/screens/finance/salary/Overview";
import { MonthRecordCard, TeacherCard, TotalsCard } from "@/screens/finance/salary/ReportCards";
import ReportFilters, { type FilterState, type Layout } from "@/screens/finance/salary/ReportFilters";
import TeacherDetailsSheet from "@/screens/finance/salary/TeacherDetailsSheet";
import { shareSalaryReportExcel, shareSalaryReportPdf } from "@/screens/finance/lib/salary-export";
import {
  DEFAULT_SORT,
  MONTH_STATUS_FILTERS,
  describeFilters,
  monthLabel,
  scopeLabel,
  sortRows,
  spansYears,
  type ReportView,
  type SalaryReportResponse,
  type SortKey,
  type StatusFilter,
  type TeacherRow,
} from "@/screens/finance/lib/salary-report";

type ExportKind = "pdf" | "excel";

const SEARCH_DELAY_MS = 300;
/** The route that stands for the website's /salary-reports/monthly page */
export const MONTHLY_ROUTE = "SalaryReportsMonthly";

/** A status that has no meaning in one month ("partly paid") is dropped; "nothing paid yet" there simply means due. */
function statusForView(status: StatusFilter, view: ReportView): StatusFilter {
  if (view === "all" || MONTH_STATUS_FILTERS.includes(status)) return status;
  return status === "pending" ? "due" : "all";
}

/**
 * Salary Reports (website /salary-reports and /salary-reports/monthly): teacher salaries month by month, what each
 * teacher earned, what is paid and what is still due. The two website pages are one screen here; the optional
 * route param `view` ("all" | "month") picks the tab it opens on, as the two pages do. A website link to
 * /salary-reports/monthly arrives as the SalaryReportsMonthly route (see routes.tsx) and opens on "Single month".
 */
export default function SalaryReportsScreen() {
  const { c } = useTheme();
  const routeName = useRoute().name;
  const { view: viewParam } = useRouteParams<{ view?: string }>();
  const initialView: ReportView = viewParam === "month" || (viewParam === undefined && routeName === MONTHLY_ROUTE) ? "month" : "all";

  const [state, setState] = useState<FilterState>(() => ({ view: initialView, month: null, period: "all", from: null, to: null, status: "all", search: "" }));
  const [searchText, setSearchText] = useState("");
  const [sort, setSort] = useState<SortKey>(DEFAULT_SORT);
  const [layout, setLayout] = useState<Layout>("list");
  const [details, setDetails] = useState<TeacherRow | null>(null);
  const [lastDetails, setLastDetails] = useState<TeacherRow | null>(null);
  const [exportBusy, setExportBusy] = useState<ExportKind | null>(null);
  const [exportError, setExportError] = useState<{ kind: ExportKind; message: string } | null>(null);

  const switchView = useCallback((view: ReportView) => setState((current) => (current.view === view ? current : { ...current, view, status: statusForView(current.status, view) })), []);

  // Opening the screen again from a link that names the other view switches to it
  useEffect(() => {
    switchView(initialView);
  }, [initialView, switchView]);

  // The report is asked for once typing pauses, not on every key
  const debouncedSearch = useDebounced(searchText.trim(), SEARCH_DELAY_MS);
  useEffect(() => {
    setState((current) => (current.search === debouncedSearch ? current : { ...current, search: debouncedSearch }));
  }, [debouncedSearch]);

  // Only plain strings go into the request, so the report loads again only when one of them really changes
  const { view, month, period, from, to, status, search } = state;
  const params = useMemo(() => {
    const p: Record<string, string | undefined> = { view };
    if (view === "month") p.month = month ?? undefined;
    else {
      p.period = period;
      if (period === "custom") {
        p.from = from ?? undefined;
        p.to = to ?? undefined;
      }
    }
    if (status !== "all") p.status = status;
    if (search) p.search = search;
    return p;
  }, [view, month, period, from, to, status, search]);

  const resource = useFetch<SalaryReportResponse>("/api/admin/monthly-salary-report", params);
  const report = resource.data?.data;
  const rows = useMemo(() => sortRows(report?.rows ?? [], sort), [report, sort]);

  // The list follows the answer on screen, so switching views never draws the old rows in the new layout
  const shownView = report?.scope.view ?? state.view;
  const singleMonth = shownView === "month";
  const rangeLabel = report ? scopeLabel(report.scope, report.months) : "Loading…";
  const withYear = useMemo(() => spansYears(report?.months ?? []), [report]);

  const change = useCallback((patch: Partial<FilterState>) => setState((current) => ({ ...current, ...patch })), []);
  const openMonth = useCallback((m: string) => setState((current) => ({ ...current, view: "month", month: m, status: statusForView(current.status, "month") })), []);
  const hasFilters = state.status !== "all" || searchText.trim() !== "";
  const clearFilters = useCallback(() => {
    setSearchText("");
    setState((current) => ({ ...current, status: "all", search: "" }));
  }, []);

  const openDetails = useCallback((row: TeacherRow) => {
    setDetails(row);
    setLastDetails(row);
  }, []);

  const canExport = Boolean(report) && !resource.loading && rows.length > 0 && exportBusy === null;
  const exportAs = async (kind: ExportKind) => {
    if (!report) return;
    setExportBusy(kind);
    setExportError(null);
    const input = { report, rows, layout, filters: describeFilters({ status: state.status, search: state.search, view: report.scope.view }), generatedAt: new Date() };
    try {
      if (kind === "pdf") await shareSalaryReportPdf(input);
      else await shareSalaryReportExcel(input);
    } catch {
      setExportError({ kind, message: kind === "pdf" ? "The PDF could not be made." : "The Excel file could not be made." });
    } finally {
      setExportBusy(null);
    }
  };

  const emptyMonthText = report?.scope.month ? `No salary records for ${monthLabel(report.scope.month)}` : "No salary records yet";
  const showColumns = !singleMonth && layout === "columns";
  const listData = report && !showColumns ? rows : [];

  const renderItem = useCallback(
    ({ item, index }: { item: TeacherRow; index: number }) => (singleMonth ? <MonthRecordCard row={item} index={index} /> : <TeacherCard row={item} withYear={withYear} onOpen={openDetails} />),
    [singleMonth, withYear, openDetails]
  );

  const header = (
    <View style={{ gap: 16, marginBottom: 12 }}>
      <Segmented
        value={state.view}
        onChange={switchView}
        options={[
          { value: "all", label: "All months", icon: "users" },
          { value: "month", label: "Single month", icon: "calendar" },
        ]}
      />

      <ButtonRow>
        <Button title={exportBusy === "pdf" ? "Preparing…" : "Export PDF"} icon="file-text" size="sm" loading={exportBusy === "pdf"} disabled={!canExport} onPress={() => void exportAs("pdf")} />
        <Button title={exportBusy === "excel" ? "Preparing…" : "Excel"} icon="grid" size="sm" variant="outline" loading={exportBusy === "excel"} disabled={!canExport} onPress={() => void exportAs("excel")} />
      </ButtonRow>

      {exportError ? (
        <Banner tone="danger" message={`${exportError.message} Please try again.`} onClose={() => setExportError(null)}>
          <Button title="Try again" size="sm" variant="outline" disabled={!canExport} onPress={() => void exportAs(exportError.kind)} />
        </Banner>
      ) : null}

      {resource.loading && !report ? <SkeletonTiles /> : <SummaryTiles summary={report?.summary} singleMonth={singleMonth} months={report?.months.length ?? 0} />}

      <ReportFilters
        state={state}
        onChange={change}
        searchText={searchText}
        onSearchText={setSearchText}
        availableMonths={report?.availableMonths ?? []}
        shownMonth={report?.scope.view === "month" ? report.scope.month : state.month}
        rangeLabel={rangeLabel}
        sort={sort}
        onSort={setSort}
        layout={layout}
        onLayout={setLayout}
        hasFilters={hasFilters}
        onClear={clearFilters}
        teacherCount={report ? rows.length : undefined}
      />

      {resource.error && report ? (
        <Banner tone="danger" message={`${resource.error} The report below may be out of date.`}>
          <Button title="Retry" size="sm" variant="outline" onPress={resource.retry} />
        </Banner>
      ) : null}

      {report && report.summary.skippedRecords > 0 ? (
        <Banner
          tone="warning"
          icon="info"
          message={`${report.summary.skippedRecords} salary ${report.summary.skippedRecords === 1 ? "record belongs" : "records belong"} to a teacher who no longer exists, so ${report.summary.skippedRecords === 1 ? "it is" : "they are"} left out of these totals.`}
        />
      ) : null}

      {!singleMonth && report ? <MonthOverview months={report.monthTotals} onOpen={openMonth} /> : null}

      <Row justify="space-between">
        <T variant="title">{singleMonth ? `Salaries for ${report?.scope.month ? monthLabel(report.scope.month) : "the month"}` : "Teachers"}</T>
        {resource.loading && report ? (
          <T variant="caption" color="muted">
            Updating…
          </T>
        ) : null}
      </Row>
    </View>
  );

  let empty: React.JSX.Element | null = null;
  if (resource.loading && !report) empty = <SkeletonList count={5} lines={3} />;
  else if (resource.error && !report) empty = <ErrorState message={resource.error} onRetry={resource.retry} />;
  else if (rows.length === 0) {
    empty = hasFilters ? (
      <EmptyState icon="search" title="No teachers match these filters" message="Try another search or status, or clear the filters." actionLabel="Clear filters" onAction={clearFilters} />
    ) : singleMonth ? (
      <EmptyState icon="calendar" title={emptyMonthText} message="Salaries appear here once they are added in Salary Processing." />
    ) : (
      <EmptyState icon="users" title="No salary records in this period" message="Pick a wider period, or add salaries in Salary Processing." />
    );
  }

  const footer =
    report && rows.length > 0 ? (
      <View style={{ marginTop: 12 }}>
        {showColumns ? (
          <ColumnsTable rows={rows} months={report.months} monthTotals={report.monthTotals} summary={report.summary} onOpen={openDetails} />
        ) : (
          <TotalsCard summary={report.summary} teachers={rows.length} singleMonth={singleMonth} />
        )}
      </View>
    ) : null;

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          data={listData}
          keyExtractor={(row) => (singleMonth ? row.months[0]?._id ?? row.teacher._id : row.teacher._id)}
          renderItem={renderItem}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={header}
          ListEmptyComponent={empty ?? undefined}
          ListFooterComponent={footer ?? undefined}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={8}
          windowSize={7}
          refreshControl={<RefreshControl refreshing={resource.refreshing} onRefresh={() => void resource.refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>

      <TeacherDetailsSheet row={details ?? lastDetails} visible={!!details} onClose={() => setDetails(null)} />
    </>
  );
}

function Separator() {
  return <View style={{ height: 12 }} />;
}

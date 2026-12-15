import React, { useCallback, useContext, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { StackActions, useNavigation } from "@react-navigation/native";

import { errorMessage } from "@/api/client";
import { academyMonthKey, formatMonthKey } from "@/lib/format";
import { useDebounced, useFetch } from "@/lib/hooks";
import { TabNamesContext, useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { Button, ButtonRow, Card, Chip, EmptyState, ErrorState, FilterRow, MonthPicker, Row, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, toast } from "@/ui";

import { exportReportCsv, exportReportExcel, exportReportPdf } from "@/screens/classes/reports/export";
import { ReportRowCard, ReportTotalsCard } from "@/screens/classes/reports/ReportRowCard";
import { SORT_OPTIONS, buildTotals, sortReportRows, type ReportReply, type ReportRow, type SortField } from "@/screens/classes/reports/types";

type ExportKind = "pdf" | "excel" | "csv";

const keyOf = (row: ReportRow) => row.teacherIdStr || row.teacherId;
const renderRow = ({ item }: { item: ReportRow }) => <ReportRowCard row={item} />;

/**
 * Teacher Monthly Activity Report (website /classes/reports): every active or on-leave teacher's classes for
 * one month, with totals, sorting, and PDF / Excel / CSV exports.
 */
export default function ClassReportsScreen() {
  const { c } = useTheme();
  const nav = useNav();
  const navigation = useNavigation();
  const tabNames = useContext(TabNamesContext);
  const [month, setMonth] = useState(() => academyMonthKey());
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 300);
  const [sortBy, setSortBy] = useState<SortField>("name-asc");
  const [exporting, setExporting] = useState<ExportKind | null>(null);

  const { data, loading, error, refreshing, refresh, retry } = useFetch<ReportReply>("/api/reports/teacher-activity", { month, search: q });

  // Sorting happens on the phone, as on the website, so changing it needs no reload
  const rows = useMemo(() => sortReportRows(data?.data ?? [], sortBy), [data, sortBy]);
  const totals = useMemo(() => buildTotals(rows, data?.summary), [rows, data]);

  const runExport = useCallback(
    async (kind: ExportKind) => {
      setExporting(kind);
      try {
        if (kind === "pdf") await exportReportPdf(rows, totals, month);
        else if (kind === "excel") await exportReportExcel(rows, month);
        else await exportReportCsv(rows, month);
      } catch (e) {
        toast.error(errorMessage(e, "Could not create the file."));
      } finally {
        setExporting(null);
      }
    },
    [rows, totals, month]
  );

  // Return to the Classes page rather than opening it again: a plain navigate() would stack a second copy
  // (with its own timers and full load) on top of this report, because Classes is not the screen showing.
  // popTo goes back to the Classes page underneath, or swaps this report for Classes when the report was
  // opened directly from a link or notification. When Classes sits in the tab bar, nav.go returns to that tab.
  const backToClasses = useCallback(() => {
    if (tabNames.includes("Classes")) nav.go("Classes");
    else navigation.dispatch(StackActions.popTo("Classes"));
  }, [nav, navigation, tabNames]);

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles count={6} />
        <SkeletonList count={4} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <ErrorState title="Could not load the report" message={error} onRetry={retry} />
      </Screen>
    );
  }

  const header = (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 12 }}>
        <View>
          <T variant="h2">Teacher monthly activity report</T>
          <T variant="small" color="muted">
            Monthly overview of total workload, completed classes, pending classes, and attendance.
          </T>
        </View>
        <MonthPicker value={month} onChange={setMonth} />
        <ButtonRow>
          <Button title="PDF" icon="file-text" variant="dangerSoft" size="sm" loading={exporting === "pdf"} disabled={!!exporting || loading} onPress={() => void runExport("pdf")} />
          <Button title="Excel" icon="grid" variant="secondary" size="sm" loading={exporting === "excel"} disabled={!!exporting || loading} onPress={() => void runExport("excel")} />
          <Button title="CSV" icon="download" variant="secondary" size="sm" loading={exporting === "csv"} disabled={!!exporting || loading} onPress={() => void runExport("csv")} />
          <Button title="Back to classes" icon="arrow-left" variant="ghost" size="sm" onPress={backToClasses} />
        </ButtonRow>
      </Card>

      {error ? <ErrorState compact title="Could not load the latest report" message={error} onRetry={retry} /> : null}

      {loading ? (
        <SkeletonTiles count={6} />
      ) : (
        <TileGrid>
          <StatTile label="Total class" value={totals.totalClasses} sub={`${rows.length} teachers`} icon="book-open" gradient="blue" />
          <StatTile label="Completed" value={totals.completed} sub={`${totals.completionRate}% done`} icon="check-square" gradient="emerald" />
          <StatTile label="Remaining" value={totals.remaining} sub="Pending classes" icon="loader" gradient="rose" />
          <StatTile label="Scheduled" value={totals.scheduled} sub={`${totals.inProgress} live active`} icon="clock" gradient="violet" />
          <StatTile label="Attendance" value={`${totals.attendanceRate}%`} sub={`${totals.present} pres · ${totals.absent} abs`} icon="check-circle" gradient="sky" />
          <StatTile label="Active staff" value={data?.summary?.activeTeachers || 0} sub={`of ${rows.length} teachers`} icon="users" gradient="navy" />
        </TileGrid>
      )}

      <View style={{ gap: 10 }}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search teacher by name or ID..." />
        <Row gap={8}>
          <Select<SortField> compact icon="sliders" value={sortBy} options={SORT_OPTIONS} onChange={setSortBy} title="Sort by" containerStyle={{ flex: 1 }} />
          <T variant="smallStrong" color="muted">
            {rows.length} teachers
          </T>
        </Row>
        {/* The website's clickable column headers */}
        <FilterRow>
          <Chip
            label={sortBy === "name-desc" ? "Name Z → A" : "Name A → Z"}
            icon="type"
            selected={sortBy === "name-asc" || sortBy === "name-desc"}
            onPress={() => setSortBy((prev) => (prev === "name-asc" ? "name-desc" : "name-asc"))}
          />
          <Chip
            label={sortBy === "total-asc" ? "Total ↑" : "Total ↓"}
            icon="bar-chart-2"
            selected={sortBy === "total-desc" || sortBy === "total-asc"}
            onPress={() => setSortBy((prev) => (prev === "total-desc" ? "total-asc" : "total-desc"))}
          />
          <Chip label="Completed" icon="check-square" selected={sortBy === "completed-desc"} onPress={() => setSortBy("completed-desc")} />
          <Chip label="Remaining" icon="loader" selected={sortBy === "remaining-desc"} onPress={() => setSortBy("remaining-desc")} />
          <Chip label="Attendance %" icon="user-check" selected={sortBy === "attendance-desc"} onPress={() => setSortBy("attendance-desc")} />
          <Chip label="Active days" icon="calendar" selected={sortBy === "active-days-desc"} onPress={() => setSortBy("active-days-desc")} />
        </FilterRow>
      </View>
    </View>
  );

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={loading ? [] : rows}
        keyExtractor={keyOf}
        renderItem={renderRow}
        ListHeaderComponent={header}
        ListEmptyComponent={
          loading ? (
            <SkeletonList count={5} />
          ) : (
            <Card>
              <EmptyState icon="calendar" title="No teacher activity" message={`No teacher activity found for ${formatMonthKey(month)}.`} />
            </Card>
          )
        }
        ListFooterComponent={!loading && rows.length > 0 ? <ReportTotalsCard totals={totals} /> : undefined}
        contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        windowSize={9}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
      />
    </Screen>
  );
}

import React, { useCallback, useMemo, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { ReadOnlyNotice, usePermissions } from "@/auth/PermissionContext";
import { useDebounced, useFetch } from "@/lib/hooks";
import { academyDateKey, academyMonthKey, shiftDateKey, shiftMonthKey } from "@/lib/format";
import { useNav } from "@/navigation/nav";
import {
  ActionMenu,
  Button,
  ButtonRow,
  Card,
  DateField,
  EmptyState,
  ErrorState,
  Fab,
  FilterRow,
  IconButton,
  Pagination,
  Row,
  Screen,
  SearchBar,
  Select,
  SkeletonList,
  T,
  confirmAsync,
  toast,
  useInTabs,
  type ActionItem,
  type Option,
} from "@/ui";

import { BulkPortfolioSheet, type BulkFormat, type BulkProgress, type BulkScope } from "@/screens/teachers/parts/BulkPortfolioSheet";
import { MODULE, STATUS_OPTIONS, VERSIONS, isIdCardAuthorized } from "@/screens/teachers/parts/helpers";
import { exportTeachers, type ExportFormat } from "@/screens/teachers/parts/list-export";
import { shareTeacherPortfolio, shareTeachersBooklet, shareTeachersZip } from "@/screens/teachers/parts/portfolio-share";
import { TeacherCard } from "@/screens/teachers/parts/TeacherCard";
import { TeacherFinancialCards, type TeacherSummaryScope } from "@/screens/teachers/parts/TeacherFinancialCards";
import { PasswordSheet, PaymentInfoSheet, QuickSalarySheet } from "@/screens/teachers/parts/TeacherSheets";
import type { CategoriesReply, Teacher, TeachersReply } from "@/screens/teachers/parts/types";

const LIMIT = 10;

/** One date field in a wrapping row: never narrower than a full date, growing to fill its line */
const DATE_CELL = { flexGrow: 1, flexBasis: 220 } as const;

const VERSION_OPTIONS: Option[] = [{ value: "", label: "All Versions" }, ...VERSIONS.map((v) => ({ value: v, label: v }))];
const STATUS_FILTER: Option[] = [{ value: "", label: "All Status" }, ...STATUS_OPTIONS];
const SALARY_FILTER: Option[] = [
  { value: "", label: "All Salary Models" },
  { value: "per-student-percentage", label: "Per-Student % (Revenue Share)" },
  { value: "monthly", label: "Monthly Fixed" },
  { value: "per-student-amount", label: "Per-Student Fixed Amount" },
];
const ID_CARD_FILTER: Option[] = [
  { value: "", label: "All ID Cards" },
  { value: "approved", label: "Approved Cards" },
  { value: "pending", label: "Pending Approval" },
  { value: "rejected", label: "Rejected Cards" },
];
const DATE_PRESETS: Option[] = [
  { value: "all", label: "All Time (সব সময়)" },
  { value: "today", label: "Today (আজ)" },
  { value: "yesterday", label: "Yesterday (গতকাল)" },
  { value: "last7", label: "Last 7 Days (বিগত ৭ দিন)" },
  { value: "thisMonth", label: "This Month (চলতি মাস)" },
  { value: "lastMonth", label: "Last Month (গত মাস)" },
  { value: "thisYear", label: "This Year (চলতি বছর)" },
  { value: "custom", label: "Custom Range (কাস্টম)" },
];

/** The created-date range of a preset, in academy days */
function presetRange(preset: string): [string, string] {
  const today = academyDateKey();
  const month = today.slice(0, 7);
  switch (preset) {
    case "today":
      return [today, today];
    case "yesterday": {
      const y = shiftDateKey(today, -1);
      return [y, y];
    }
    case "last7":
      return [shiftDateKey(today, -6), today];
    case "thisMonth":
      return [`${month}-01`, today];
    case "lastMonth":
      return [`${shiftMonthKey(month, -1)}-01`, shiftDateKey(`${month}-01`, -1)];
    case "thisYear":
      return [`${today.slice(0, 4)}-01-01`, today];
    default:
      return ["", ""];
  }
}

interface Filters {
  version: string;
  category: string;
  status: string;
  salaryType: string;
  idCardStatus: string;
  datePreset: string;
  startDate: string;
  endDate: string;
}

const NO_FILTERS: Filters = { version: "", category: "", status: "", salaryType: "", idCardStatus: "", datePreset: "all", startDate: "", endDate: "" };

/** Teacher Management: the teacher list with its filters, exports, portfolios and every per-teacher action */
export default function TeachersScreen() {
  const nav = useNav();
  const { user } = useAuth();
  const { can } = usePermissions();
  const canCreate = can(MODULE, "create");
  const canUpdate = can(MODULE, "update");
  const canDelete = can(MODULE, "delete");
  const canIdCard = isIdCardAuthorized(user);
  // The website shows the fee & earnings cards to admins and super admins only
  const isAdminOrSuperAdmin = user?.role === "admin" || user?.role === "super-admin";
  const [salaryMonth, setSalaryMonth] = useState(() => academyMonthKey());
  const [salaryScope, setSalaryScope] = useState<TeacherSummaryScope>("month-active");
  const safe = useSafeAreaInsets();
  const inTabs = useInTabs();

  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  // A new search starts again at page 1. The page follows the debounced text, not each keystroke, and is reset
  // during render rather than in an effect, so the list loads once (new search, page 1) instead of first loading
  // page 1 with the old search and then again when the debounce settles
  const [pageSearch, setPageSearch] = useState(q);
  if (pageSearch !== q) {
    setPageSearch(q);
    setPage(1);
  }

  const filterParams = useMemo(
    () => ({
      search: q,
      status: filters.status,
      version: filters.version,
      category: filters.category,
      idCardStatus: filters.idCardStatus,
      salaryType: filters.salaryType,
      startDate: filters.startDate,
      endDate: filters.endDate,
    }),
    [q, filters]
  );

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<TeachersReply>("/api/teachers", {
    ...filterParams,
    page,
    limit: LIMIT,
    ...(isAdminOrSuperAdmin ? { financialSummary: "true", salaryMonth, salaryScope } : {}),
  });
  const categories = useFetch<CategoriesReply>("/api/teachers/category", undefined, { refetchOnFocus: false });

  const [menuFor, setMenuFor] = useState<Teacher | null>(null);
  const [salaryFor, setSalaryFor] = useState<Teacher | null>(null);
  const [passwordFor, setPasswordFor] = useState<Teacher | null>(null);
  const [paymentFor, setPaymentFor] = useState<Teacher | null>(null);
  // The format being exported, so the spinner shows on the button that was tapped
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<BulkProgress | null>(null);

  // The "All Faculty" count of the portfolio dialog: the whole roster, whatever the filters
  const allCount = useFetch<TeachersReply>("/api/teachers", { page: 1, limit: 1, simple: "true" }, { enabled: bulkOpen, refetchOnFocus: false });

  const teachers = data?.teachers ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const hasActiveFilters = Boolean(q || filters.status || filters.version || filters.category || filters.idCardStatus || filters.salaryType || filters.startDate || filters.endDate);

  const categoryOptions = useMemo<Option[]>(() => [{ value: "", label: "All Designations" }, ...(categories.data?.categories ?? []).map((c) => ({ value: c._id, label: c.name }))], [categories.data]);

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const choosePreset = (preset: string) => {
    const [startDate, endDate] = preset === "custom" ? [filters.startDate, filters.endDate] : presetRange(preset);
    setFilters((prev) => ({ ...prev, datePreset: preset, startDate, endDate }));
    setPage(1);
  };

  const setDate = (key: "startDate" | "endDate", value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value, datePreset: "custom" }));
    setPage(1);
  };

  const clearDates = () => {
    setFilters((prev) => ({ ...prev, datePreset: "all", startDate: "", endDate: "" }));
    setPage(1);
  };

  /** Every teacher matching the filters (the website's export fetch) */
  const fetchAll = useCallback(
    async (params: Record<string, string>) => {
      const reply = await api.get<TeachersReply>("/api/teachers", { ...params, page: 1, limit: 100000 }, { timeoutMs: 90000 });
      return reply.teachers ?? [];
    },
    []
  );

  const runExport = async (format: ExportFormat) => {
    setExporting(format);
    try {
      const rows = await fetchAll(filterParams);
      if (rows.length === 0) {
        toast.info("No teachers to export matching the selected filters.");
        return;
      }
      await exportTeachers(format, rows, filters.startDate, filters.endDate);
    } catch (e) {
      toast.error(errorMessage(e, "Export failed. Please try again."));
    } finally {
      setExporting(null);
    }
  };

  const runBulk = async ({ scope, format, includeCover }: { scope: BulkScope; format: BulkFormat; includeCover: boolean }) => {
    setBulkLoading(true);
    setBulkProgress({ current: 0, total: 0, label: "Fetching teacher dossiers from database..." });
    try {
      const list = await fetchAll(scope === "filtered" ? filterParams : {});
      if (list.length === 0) {
        toast.info("No teachers found to generate portfolio PDFs.");
        return;
      }
      const onProgress = (current: number, all: number, label: string) => setBulkProgress({ current, total: all, label });
      if (format === "zip") await shareTeachersZip(list, onProgress);
      else await shareTeachersBooklet(list, includeCover, onProgress);
      setBulkOpen(false);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to generate teacher portfolios."));
    } finally {
      setBulkLoading(false);
      setBulkProgress(null);
    }
  };

  const sharePortfolio = async (t: Teacher) => {
    toast.info("Preparing the portfolio PDF…");
    try {
      await shareTeacherPortfolio(t);
    } catch (e) {
      toast.error(errorMessage(e, "Could not create the portfolio PDF."));
    }
  };

  const remove = async (t: Teacher) => {
    const ok = await confirmAsync({ title: "Delete teacher", message: `Are you sure you want to delete "${t.fullName}"? This cannot be undone.`, confirmText: "Delete", destructive: true });
    if (!ok) return;
    try {
      await api.delete(`/api/teachers/${t._id}`);
      toast.success("Teacher deleted");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const openDetail = useCallback((t: Teacher) => nav.go("TeachersDetail", { id: t._id, __title: t.fullName }), [nav]);
  const openStudents = useCallback((t: Teacher, tab: "assigned" | "history") => nav.go("TeachersStudents", { id: t._id, name: t.fullName, teacherId: t.teacherId ?? "", tab }), [nav]);
  const openSalaryHistory = useCallback((t: Teacher) => nav.go("TeachersSalaryHistory", { id: t._id }), [nav]);
  const openIdCard = useCallback((t: Teacher) => nav.go("TeachersIdCard", { id: t._id }), [nav]);

  const menuActions: ActionItem[] = menuFor
    ? [
        { key: "view", label: "View Details", icon: "eye", onPress: () => openDetail(menuFor) },
        { key: "notes", label: "Notes & Timeline", icon: "file-text", onPress: () => nav.go("TeachersNotes", { id: menuFor._id }) },
        { key: "students", label: "Assigned Students", icon: "users", description: `${menuFor.studentCount || 0} assigned now${typeof menuFor.activeStudentCount === "number" ? ` (${menuFor.activeStudentCount} active)` : ""}`, onPress: () => openStudents(menuFor, "assigned") },
        { key: "history", label: "Student Assign & Unassign History", icon: "clock", onPress: () => openStudents(menuFor, "history") },
        { key: "salary", label: "Salary History & Payout Ledger", icon: "file", onPress: () => openSalaryHistory(menuFor) },
        { key: "idcard", label: "Digital ID Card & Approval", icon: "credit-card", hidden: !canIdCard, onPress: () => openIdCard(menuFor) },
        { key: "pdf", label: "Download Portfolio & Credentials PDF", icon: "download", onPress: () => void sharePortfolio(menuFor) },
        { key: "rate", label: "Update Salary Rate / %", icon: "percent", hidden: !canUpdate, onPress: () => setSalaryFor(menuFor) },
        { key: "edit", label: "Edit Teacher", icon: "edit-2", hidden: !canUpdate, onPress: () => nav.go("TeacherAdd", { id: menuFor._id }) },
        { key: "payment", label: "Payment Info", icon: "credit-card", hidden: !canUpdate, onPress: () => setPaymentFor(menuFor) },
        { key: "password", label: "Change Password", icon: "key", hidden: !canUpdate, onPress: () => setPasswordFor(menuFor) },
        { key: "delete", label: "Delete Teacher", icon: "trash-2", destructive: true, hidden: !canDelete, onPress: () => void remove(menuFor) },
      ]
    : [];

  const from = total === 0 ? 0 : (page - 1) * LIMIT + 1;
  const to = Math.min(page * LIMIT, total);
  // Room under the last card for the "Add Teacher" button, so it never covers the pagination's Next button
  const fabRoom = canCreate ? { paddingBottom: 96 + (inTabs ? 0 : safe.bottom) } : undefined;

  return (
    <>
      <Screen onRefresh={refresh} refreshing={refreshing} contentStyle={fabRoom}>
        <View style={{ gap: 2 }}>
          <T variant="h2">Teacher Management</T>
          <T variant="small" color="muted">
            Manage teaching staff, salaries, ID card approvals, and course assignments. {data ? `${total.toLocaleString("en-US")} total` : ""}
          </T>
        </View>

        <ButtonRow>
          <Button title="All Portfolios (PDF)" icon="book-open" variant="outline" size="sm" disabled={bulkLoading} onPress={() => setBulkOpen(true)} />
          <Button title="CSV" icon="file-text" variant="secondary" size="sm" loading={exporting === "csv"} disabled={exporting !== null} onPress={() => void runExport("csv")} />
          <Button title="Excel" icon="grid" variant="secondary" size="sm" loading={exporting === "xlsx"} disabled={exporting !== null} onPress={() => void runExport("xlsx")} />
          <Button title="PDF" icon="file" variant="secondary" size="sm" loading={exporting === "pdf"} disabled={exporting !== null} onPress={() => void runExport("pdf")} />
        </ButtonRow>

        <ReadOnlyNotice module={MODULE} featureName="Teacher Management" />

        <SearchBar value={search} onChangeText={setSearch} placeholder="Search by name, ID, email..." />

        {isAdminOrSuperAdmin && data ? (
          <TeacherFinancialCards
            summary={data.financialSummary}
            month={salaryMonth}
            scope={salaryScope}
            onMonthChange={setSalaryMonth}
            onScopeChange={setSalaryScope}
            hasActiveFilters={hasActiveFilters}
          />
        ) : null}

        <FilterRow>
          <Select compact value={filters.version} options={VERSION_OPTIONS} onChange={(v) => setFilter("version", v)} title="Version" containerStyle={{ minWidth: 130 }} />
          <Select compact value={filters.category} options={categoryOptions} onChange={(v) => setFilter("category", v)} title="Designation" containerStyle={{ minWidth: 160 }} />
          <Select compact value={filters.status} options={STATUS_FILTER} onChange={(v) => setFilter("status", v)} title="Status" containerStyle={{ minWidth: 120 }} />
          <Select compact value={filters.salaryType} options={SALARY_FILTER} onChange={(v) => setFilter("salaryType", v)} title="Salary model" containerStyle={{ minWidth: 170 }} />
          {canIdCard ? <Select compact value={filters.idCardStatus} options={ID_CARD_FILTER} onChange={(v) => setFilter("idCardStatus", v)} title="ID card" containerStyle={{ minWidth: 140 }} /> : null}
          <Select compact icon="calendar" value={filters.datePreset} options={DATE_PRESETS} onChange={choosePreset} title="Created date" containerStyle={{ minWidth: 170 }} />
        </FilterRow>

        {filters.datePreset !== "all" || filters.startDate || filters.endDate ? (
          <Card padding={12} style={{ gap: 10 }}>
            <Row justify="space-between">
              <T variant="smallStrong" color="muted">
                Created date
              </T>
              <IconButton icon="x" accessibilityLabel="Reset date filter" onPress={clearDates} />
            </Row>
            {/* A full date ("Sun, 31 May 2026") needs about 200 px, so on a phone From and To stack and only sit
                side by side where both fit, instead of cutting the year off */}
            <Row wrap gap={10} align="flex-start">
              <DateField label="From" value={filters.startDate} onChange={(v) => setDate("startDate", v)} clearable containerStyle={DATE_CELL} />
              <DateField label="To" value={filters.endDate} onChange={(v) => setDate("endDate", v)} clearable containerStyle={DATE_CELL} />
            </Row>
            {filters.startDate || filters.endDate ? (
              <T variant="caption" color="primary">
                Filtered: {filters.startDate || "Start"} → {filters.endDate || "Today"}
              </T>
            ) : null}
          </Card>
        ) : null}

        {loading ? (
          <SkeletonList count={4} lines={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={retry} />
        ) : teachers.length === 0 ? (
          <EmptyState icon="users" title="No teachers found" message={hasActiveFilters ? "No teachers match the search and filters." : undefined} />
        ) : (
          <View style={{ gap: 12 }}>
            {teachers.map((t, idx) => (
              <TeacherCard
                key={t._id}
                teacher={t}
                serial={(page - 1) * LIMIT + idx + 1}
                canUpdate={canUpdate}
                canIdCard={canIdCard}
                newOnly={isAdminOrSuperAdmin && salaryScope === "month-assigned"}
                onOpen={openDetail}
                onMenu={setMenuFor}
                onQuickSalary={setSalaryFor}
                onSalaryHistory={openSalaryHistory}
                onStudents={openStudents}
                onIdCard={openIdCard}
              />
            ))}
          </View>
        )}

        {data && total > 0 ? (
          <View style={{ gap: 8 }}>
            <T variant="small" color="muted" center>
              Showing {from} to {to} of {total}
            </T>
            <Pagination page={page} totalPages={totalPages} onChange={setPage} />
          </View>
        ) : null}
      </Screen>

      {canCreate ? <Fab label="Add Teacher" onPress={() => nav.go("TeacherAdd")} /> : null}

      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.fullName} subtitle={menuFor?.teacherId} actions={menuActions} />
      <QuickSalarySheet teacher={salaryFor} onClose={() => setSalaryFor(null)} onSaved={() => void reload()} />
      <PasswordSheet teacher={passwordFor} onClose={() => setPasswordFor(null)} />
      <PaymentInfoSheet teacher={paymentFor} onClose={() => setPaymentFor(null)} onSaved={() => void reload()} />
      <BulkPortfolioSheet
        visible={bulkOpen}
        onClose={() => setBulkOpen(false)}
        totalCount={allCount.data ? allCount.data.total : null}
        countError={allCount.loading ? "" : allCount.error}
        onRetryCount={allCount.retry}
        filteredCount={total}
        hasActiveFilters={hasActiveFilters}
        loading={bulkLoading}
        progress={bulkProgress}
        onDownload={(options) => void runBulk(options)}
      />
    </>
  );
}

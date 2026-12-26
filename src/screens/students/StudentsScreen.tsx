import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { useFocusEffect, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { errorMessage } from "@/api/client";
import { ReadOnlyNotice, usePermissions } from "@/auth/PermissionContext";
import { formatNumber } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, Banner, Button, EmptyState, ErrorState, Fab, Pagination, Row, Screen, SearchBar, SkeletonList, T, toast, type ActionItem } from "@/ui";
import { ExportProblem, exportStudents, type ExportFormat } from "@/screens/students/parts/export";
import { FilterBar, defaultFilters, type StudentFilters } from "@/screens/students/parts/FilterBar";
import { MetaPurchaseSheet } from "@/screens/students/parts/MetaPurchaseSheet";
import { StudentCard } from "@/screens/students/parts/StudentCard";
import { canDeleteStudents, currentMonthLabel, useStudentLookups, type Student, type StudentsReply } from "@/screens/students/parts/shared";
import { StudentDueFollowUpSheet, StudentFollowUpSheet } from "@/screens/students/parts/FollowUpSheets";
import { deleteStudent, useStudentSheets } from "@/screens/students/parts/useStudentSheets";

const LIMIT = 10;
/** How long typing must pause before the search is sent */
const SEARCH_DELAY_MS = 350;

type Params = Partial<Record<keyof StudentFilters | "search" | "page", unknown>>;

const NO_PARAMS: Params = {};

const text = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

/** The filters another screen (or a website link) opened the list with: the same names the website reads from its URL */
function filtersFromParams(params: Params): StudentFilters {
  const base = defaultFilters();
  return {
    status: text(params.status),
    month: text(params.month) || base.month,
    paymentStatus: text(params.paymentStatus),
    teacherFilter: text(params.teacherFilter),
    crmFilter: text(params.crmFilter),
    country: text(params.country),
    fromDate: text(params.fromDate),
    toDate: text(params.toDate),
    courseId: text(params.courseId),
    followUpFilter: text(params.followUpFilter),
    dueFollowUpFilter: text(params.dueFollowUpFilter),
  };
}

/** "Student Management" (website /students): the filtered, paged student list with every row action and the export */
export default function StudentsScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const nav = useNav();
  const { can, user } = usePermissions();
  // The raw params object (no `?? {}` fallback): its identity is what tells one navigation from the next
  const routeParams = useRoute().params as Params | undefined;
  const lookups = useStudentLookups("list");
  const listRef = useRef<FlatList<Student>>(null);

  const [search, setSearch] = useState(() => text((routeParams ?? NO_PARAMS).search));
  // The search the server is asked for. Typing reaches it after a pause; a link or a reset sets it at once, in the
  // same render as the filters, so the list is asked for once with all of them. Debouncing those too would first
  // send the new filters with the old search (the whole list flashed by before a linked student showed).
  const [q, setQ] = useState(search);
  const [filters, setFilters] = useState<StudentFilters>(() => filtersFromParams(routeParams ?? NO_PARAMS));
  const [page, setPage] = useState(() => Number(text((routeParams ?? NO_PARAMS).page)) || 1);
  const [menuFor, setMenuFor] = useState<Student | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [followUpFor, setFollowUpFor] = useState<Student | null>(null);
  const [dueFollowUpFor, setDueFollowUpFor] = useState<Student | null>(null);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  // Students whose DELETE is on its way: their card shows a spinner and a second delete of them is ignored
  const [deletingIds, setDeletingIds] = useState<ReadonlySet<string>>(() => new Set());
  const deletingRef = useRef(new Set<string>());

  // Typed text becomes the search after a pause. The page goes back to 1 at the same moment, not at the first
  // keystroke, so a person on page 3 does not get page 1 with the old search on the way.
  useEffect(() => {
    if (search === q) return undefined;
    const timer = setTimeout(() => {
      setQ(search);
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search, q]);

  // Opened again from a link (another screen's nav.go) while this tab is alive. React Navigation hands over a new
  // params object on every such navigation, even when it carries the same course or search as last time, so the
  // link's filters are applied again over whatever the person changed by hand, as the website does when it loads
  // /students?… afresh. Tapping the tab itself keeps the same object and leaves the filters alone.
  const seenParams = useRef(routeParams);
  useEffect(() => {
    if (routeParams === seenParams.current) return;
    seenParams.current = routeParams;
    const next = routeParams ?? NO_PARAMS;
    setSearch(text(next.search));
    setQ(text(next.search));
    setFilters(filtersFromParams(next));
    setPage(Number(text(next.page)) || 1);
  }, [routeParams]);

  const query = useMemo(() => ({ page, limit: LIMIT, search: q, ...filters }), [page, q, filters]);
  // useFetch's own reload on return to the tab is off: a link (another screen's nav.go) focuses this tab before its
  // filters reach the query, so that reload went out with the previous filters first. The reload below runs one
  // render later instead, once the link's filters are in, and only when the query is still the one on show when
  // the tab was left (a changed query loads by itself).
  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<StudentsReply>("/api/students", query, { refetchOnFocus: false });
  const queryKey = JSON.stringify(query);
  const queryKeyRef = useRef(queryKey);
  queryKeyRef.current = queryKey;
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const keyAtBlur = useRef<string | null>(null);
  const [returns, setReturns] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (keyAtBlur.current !== null) setReturns((n) => n + 1);
      return () => {
        keyAtBlur.current = queryKeyRef.current;
      };
    }, [])
  );
  useEffect(() => {
    if (returns > 0 && queryKeyRef.current === keyAtBlur.current) void reloadRef.current();
  }, [returns]);

  const serverFailed = data?.success === false;
  const students = useMemo(() => (data?.success ? (data.students ?? []) : []), [data]);
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const listError = error || (serverFailed ? data?.message || "Failed to load students list." : "");

  // Deleting the last student of the last page would leave an empty page behind
  useEffect(() => {
    if (!loading && data?.success && students.length === 0 && total > 0 && page > totalPages) setPage(totalPages);
  }, [loading, data, students.length, total, page, totalPages]);

  const sheets = useStudentSheets(lookups, reload);

  const changeFilters = useCallback((patch: Partial<StudentFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }, []);

  const currentMonth = currentMonthLabel();
  const hasActiveFilters = !!(search || filters.status || (filters.month && filters.month !== currentMonth) || filters.paymentStatus || filters.teacherFilter || filters.crmFilter || filters.country || filters.fromDate || filters.toDate || filters.courseId || filters.followUpFilter || filters.dueFollowUpFilter || page > 1);

  const resetFilters = useCallback(() => {
    setSearch("");
    setQ("");
    setFilters(defaultFilters());
    setPage(1);
  }, []);

  const goToPage = (next: number) => {
    setPage(next);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const runExport = async (format: ExportFormat) => {
    if (exporting) return;
    setExporting(format);
    try {
      await exportStudents(format, { search: q, ...filters });
    } catch (e) {
      toast.error(e instanceof ExportProblem ? e.message : errorMessage(e, "Export failed. Please try again."));
    } finally {
      setExporting(null);
    }
  };

  const remove = async (student: Student) => {
    const id = student._id;
    // The ref also covers the confirm dialog, so the same student cannot be asked about twice at once
    if (deletingRef.current.has(id)) return;
    deletingRef.current.add(id);
    try {
      const deleted = await deleteStudent(student, () => setDeletingIds((current) => new Set(current).add(id)));
      if (!deleted) return;
      // Take it off the page at once, then reload the page from the server
      setData((current) => (current ? { ...current, students: (current.students ?? []).filter((s) => s._id !== id), total: Math.max(0, (current.total ?? 1) - 1) } : current));
      void reload();
    } finally {
      deletingRef.current.delete(id);
      setDeletingIds((current) => {
        if (!current.has(id)) return current;
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  };

  const openMenu = useCallback((student: Student) => setMenuFor(student), []);
  const renderItem = useCallback(
    ({ item, index }: { item: Student; index: number }) => (
      <StudentCard student={item} serial={(page - 1) * LIMIT + index + 1} month={filters.month} deleting={deletingIds.has(item._id)} onPress={openMenu} onFollowUp={setFollowUpFor} onDueFollowUp={setDueFollowUpFor} />
    ),
    [page, filters.month, deletingIds, openMenu]
  );

  const canUpdate = can("student-crm", "update");
  const canFollowUp = canUpdate || can("student-crm", "create");
  const actions: ActionItem[] = menuFor
    ? [
        { key: "view", label: "View Details", icon: "eye", onPress: () => nav.go("StudentsDetail", { id: menuFor._id }) },
        { key: "schedule", label: "Update Schedule / Teacher", icon: "calendar", hidden: !canUpdate, onPress: () => sheets.open("schedule", menuFor) },
        { key: "edit", label: "Edit Student", icon: "edit-2", hidden: !canUpdate, onPress: () => sheets.open("edit", menuFor) },
        { key: "password", label: "Change Password", icon: "key", hidden: !canUpdate, onPress: () => sheets.open("password", menuFor) },
        { key: "followup", label: "Student Follow-up", icon: "message-square", onPress: () => setFollowUpFor(menuFor) },
        { key: "duefollowup", label: "Due Follow-up", icon: "bell", onPress: () => setDueFollowUpFor(menuFor) },
        { key: "history", label: "Teacher Assignment History", icon: "clock", onPress: () => sheets.open("history", menuFor) },
        { key: "payments", label: "Payment History", icon: "dollar-sign", onPress: () => sheets.open("payments", menuFor) },
        {
          key: "delete",
          label: deletingIds.has(menuFor._id) ? "Deleting..." : "Delete Student",
          icon: "trash-2",
          destructive: true,
          disabled: deletingIds.has(menuFor._id),
          // The server deletes for admins only (see canDeleteStudents), whatever the role's student-crm grants say
          hidden: !canDeleteStudents(user),
          onPress: () => void remove(menuFor),
        },
      ]
    : [];

  const firstLoad = loading && !data;
  const from = total > 0 ? (page - 1) * LIMIT + 1 : 0;
  const to = Math.min(page * LIMIT, total);

  const header = (
    <View style={{ gap: 12, paddingBottom: 4 }}>
      <Row justify="space-between">
        <T variant="smallStrong" color="muted" style={{ flex: 1 }}>
          {firstLoad ? "Loading students..." : `${formatNumber(total)} total student${total !== 1 ? "s" : ""}`}
        </T>
        <Button title="Purchase CAPI" icon="shopping-bag" variant="outline" size="sm" onPress={() => setPurchaseOpen(true)} />
        <Button title="Export" icon="download" variant="outline" size="sm" loading={!!exporting} onPress={() => setExportOpen(true)} />
      </Row>
      <ReadOnlyNotice module="student-crm" featureName="Student CRM" />
      {listError && data && !serverFailed ? (
        <Banner tone="danger" message={listError}>
          <Button title="Retry" size="sm" variant="danger" onPress={retry} />
        </Banner>
      ) : null}
      <SearchBar
        value={search}
        onChangeText={setSearch}
        placeholder="Search name, ID, phone, date, email, teacher, CRM"
      />
      <FilterBar filters={filters} onChange={changeFilters} teachers={lookups.teachers} users={lookups.users} courses={lookups.courses} showReset={hasActiveFilters} onReset={resetFilters} dueCounts={data?.dueFollowUpCounts} countries={data?.countryOptions} />
    </View>
  );

  const empty = firstLoad ? (
    <SkeletonList count={4} lines={4} />
  ) : listError && (!data || serverFailed) ? (
    <ErrorState message={listError} onRetry={retry} />
  ) : (
    <EmptyState icon="users" title="No students found" message="Try adjusting your filters or search criteria." actionLabel={hasActiveFilters ? "Clear all filters" : undefined} onAction={hasActiveFilters ? resetFilters : undefined} />
  );

  const footer =
    students.length > 0 ? (
      <View style={{ gap: 10, paddingTop: 4 }}>
        <T variant="small" color="muted" center>
          Showing {from} to {to} of {formatNumber(total)} students
        </T>
        <Pagination page={page} totalPages={totalPages} onChange={goToPage} />
      </View>
    ) : undefined;

  return (
    <>
      <Screen scroll={false} padded={false}>
        <FlatList
          ref={listRef}
          data={firstLoad || serverFailed ? [] : students}
          keyExtractor={(item) => item._id}
          renderItem={renderItem}
          extraData={deletingIds}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          ListFooterComponent={footer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 + insets.bottom }}
          style={{ opacity: loading && !firstLoad ? 0.6 : 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>

      {can("student-crm", "create") ? <Fab icon="plus" label="Add Student" onPress={() => nav.go("StudentAdd")} /> : null}

      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.fullName || menuFor?.studentId || "Student"} subtitle={menuFor?.studentId} actions={actions} />
      <ActionMenu
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export Format"
        subtitle="Every student matching the filters on screen"
        actions={[
          { key: "csv", label: "CSV File", description: "Comma-separated values", icon: "file-text", onPress: () => void runExport("csv") },
          { key: "xlsx", label: "Excel File", description: "Microsoft Excel (.xlsx)", icon: "grid", onPress: () => void runExport("xlsx") },
          { key: "pdf", label: "PDF Report", description: "Formatted report with sums & dates", icon: "file", onPress: () => void runExport("pdf") },
        ]}
      />
      {sheets.element}
      <MetaPurchaseSheet visible={purchaseOpen} onClose={() => setPurchaseOpen(false)} canSend={can("student-crm", "create")} onSynced={() => void reload()} />
      <StudentFollowUpSheet student={followUpFor} canEdit={canFollowUp} onClose={() => setFollowUpFor(null)} onChanged={() => void reload()} />
      <StudentDueFollowUpSheet student={dueFollowUpFor} targetMonth={filters.month} canEdit={canFollowUp} onClose={() => setDueFollowUpFor(null)} onChanged={() => void reload()} />
    </>
  );
}

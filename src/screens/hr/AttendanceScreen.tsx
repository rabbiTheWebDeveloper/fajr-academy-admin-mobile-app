import React, { useCallback, useMemo, useState } from "react";

import { formatMonthKey } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { Banner, Button, Card, Chip, EmptyState, ErrorState, FilterRow, MonthPicker, Row, Screen, SearchBar, Segmented, Select, SkeletonList, SkeletonTiles, TileGrid } from "@/ui";
import { DailyCard } from "@/screens/hr/attendance/DailyCard";
import { DayFilterField } from "@/screens/hr/attendance/DayFilterField";
import { RecordDetailsSheet } from "@/screens/hr/attendance/RecordDetailsSheet";
import { NO_RIGHTS, SummaryCard, isBeforeCounting } from "@/screens/hr/attendance/SummaryCard";
import { useAttendanceExport } from "@/screens/hr/attendance/useAttendanceExport";
import { weekdayOf } from "@/screens/hr/lib/attendance-calendar";
import {
  ATTENDANCE_PAGE_SIZE,
  dhakaDate,
  formatMinutes,
  monthLabel,
  type AttendanceEmployee,
  type AttendanceListData,
  type AttendanceRow,
  type AttendanceStateFilter,
  type EmployeeSummaryData,
} from "@/screens/hr/lib/attendance-config";
import { EMPLOYEE_PAGE_SIZE, roleLabel } from "@/screens/hr/lib/hr-config";
import { useSearchQuery } from "@/screens/hr/lib/useSearchQuery";
import { BusyBlock, FilterTile, ListHeading, ListPager } from "@/screens/hr/parts";

type View = "daily" | "employees";

const STATE_OPTIONS: { value: AttendanceStateFilter; label: string }[] = [
  { value: "all", label: "All records" },
  { value: "working", label: "Working now" },
  { value: "completed", label: "Completed" },
  { value: "missing-checkout", label: "No check-out" },
];

/**
 * HR Attendance List (the website's /hr/attendence-list): every account's month, as one line per person or as the
 * daily log of check-ins. A day's state comes from the record itself (many open records were never checked out);
 * there is no absent or late logic beyond the month counts the server makes. Admins and super admins are not listed.
 */
export default function AttendanceScreen() {
  const nav = useNav();
  const [view, setView] = useState<View>("employees");
  const [month, setMonth] = useState(() => dhakaDate().slice(0, 7));
  const [page, setPage] = useState(1);
  const { search, setSearch, q, setSearchNow } = useSearchQuery();
  const [role, setRole] = useState("all");
  const [state, setState] = useState<AttendanceStateFilter>("all");
  const [date, setDate] = useState("");
  const [detail, setDetail] = useState<AttendanceRow | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Typing starts again from page 1, like every other filter
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    setPage(1);
  }

  const shared = { month, page, search: q || undefined, role: role !== "all" ? role : undefined };
  // Only the tab on screen loads; switching tabs never shows rows of the other kind
  const daily = useFetch<AttendanceListData>(view === "daily" ? "/api/hr/attendance" : null, {
    ...shared,
    limit: ATTENDANCE_PAGE_SIZE,
    date: date || undefined,
    state: state !== "all" ? state : undefined,
  });
  const byEmployee = useFetch<EmployeeSummaryData>(view === "employees" ? "/api/hr/attendance/summary" : null, { ...shared, limit: EMPLOYEE_PAGE_SIZE });
  const active = view === "daily" ? daily : byEmployee;
  const overview = active.data?.overview ?? daily.data?.overview ?? byEmployee.data?.overview;
  // A new page, month, filter or tab is loading while the last answer stays on screen
  const busy = active.loading && !!active.data;
  const exporter = useAttendanceExport();
  // There is nothing to put in a PDF until the list on screen has rows
  const hasRows = (active.data?.pagination.total ?? 0) > 0;

  const isDaily = view === "daily";
  const hasFilters = q !== "" || role !== "all" || (isDaily && (state !== "all" || date !== ""));
  const onlyMissing = isDaily && state === "missing-checkout";
  const label = monthLabel(month);
  // The tiles name the month their figures belong to, which lags behind the picker until the new month arrives
  const overviewLabel = overview ? monthLabel(overview.month) : label;
  const currentMonth = month === overview?.today.slice(0, 7);
  const todayIsOff = overview ? overview.rules.weeklyOffDays.includes(weekdayOf(overview.rules.today)) : false;
  const thisMonth = dhakaDate().slice(0, 7);

  const roleOptions = useMemo(
    () => [{ value: "all", label: "All roles" }, ...(overview?.roles ?? []).filter((entry) => entry.role).map((entry) => ({ value: entry.role, label: `${roleLabel(entry.role)} (${entry.count})` }))],
    [overview?.roles]
  );

  const clearFilters = () => {
    // The search is cleared at once, in the same request as the other filters
    setSearchNow("");
    setRole("all");
    setState("all");
    setDate("");
    setPage(1);
  };
  const toggleMissing = () => {
    if (onlyMissing) setState("all");
    else {
      setView("daily");
      setState("missing-checkout");
      setDate("");
    }
    setPage(1);
  };
  const exportPdf = () => void exporter.run(view, month, { search: q, role, state, date, focus: null });

  const openRecord = useCallback((record: AttendanceRow) => {
    setDetail(record);
    setDetailOpen(true);
  }, []);
  const openEmployee = useCallback(
    (employee: AttendanceEmployee) => nav.go("HrAttendanceEmployee", { id: employee._id, name: employee.fullName.trim() || "Unnamed user", month }),
    [nav, month]
  );

  const listBody = () => {
    if (active.loading && !active.data) return <SkeletonList count={5} lines={3} />;
    if (active.error && !active.data) return <ErrorState message={active.error} onRetry={active.retry} />;
    if (isDaily) {
      const items = daily.data?.items ?? [];
      if (items.length === 0) {
        return (
          <Card>
            {hasFilters ? (
              <EmptyState compact icon="calendar" title="No records match these filters" message="Try a different search or day, or clear the filters." actionLabel="Clear filters" onAction={clearFilters} />
            ) : (
              <EmptyState compact icon="calendar" title={`No attendance recorded in ${label}`} message="Check-ins made from the dashboard attendance card appear here." />
            )}
          </Card>
        );
      }
      return items.map((record) => <DailyCard key={record._id} record={record} onOpen={openRecord} />);
    }
    const items = byEmployee.data?.items ?? [];
    if (items.length === 0) {
      return (
        <Card>
          {hasFilters ? (
            <EmptyState compact icon="users" title="No employees match these filters" message="Try a different search, or clear the filters." actionLabel="Clear filters" onAction={clearFilters} />
          ) : (
            <EmptyState compact icon="users" title="No employees to show" message="Accounts added in Role & Permission will show up here." />
          )}
        </Card>
      );
    }
    const viewer = byEmployee.data?.viewer ?? NO_RIGHTS;
    return items.map((row) => <SummaryCard key={row.employee._id} row={row} currentMonth={currentMonth} todayIsOff={todayIsOff} viewer={viewer} onOpen={openEmployee} />);
  };

  const pagination = active.data?.pagination;

  return (
    <>
      <Screen onRefresh={active.refresh} refreshing={active.refreshing}>
        <Row gap={8}>
          <MonthPicker
            value={month}
            max={thisMonth}
            onChange={(next) => {
              setMonth(next);
              setDate("");
              setPage(1);
            }}
            style={{ flex: 1 }}
          />
          <Button title={exporter.busy ? "Preparing…" : "PDF"} icon="download" loading={exporter.busy} disabled={!hasRows} onPress={exportPdf} accessibilityLabel="Export PDF of the whole month" style={{ height: 44 }} />
        </Row>

        {exporter.error ? (
          <Banner tone="danger" message={exporter.error}>
            <Button title="Try again" size="sm" variant="outline" onPress={exportPdf} disabled={exporter.busy} />
          </Banner>
        ) : null}
        {exporter.notice ? <Banner tone="warning" message={exporter.notice} /> : null}

        {overview ? (
          <TileGrid style={{ opacity: busy ? 0.6 : 1 }}>
            <FilterTile label="Present today" value={overview.presentToday} sub={`of ${overview.activeEmployees} active`} icon="user-check" gradient="emerald" />
            <FilterTile label="Working now" value={overview.workingNow} sub="checked in, not out yet" icon="clock" gradient="blue" />
            <FilterTile label="No check-out" value={overview.missingCheckouts} sub={`in ${overviewLabel}`} icon="alert-triangle" gradient="amber" active={onlyMissing} onPress={toggleMissing} />
            {/* The website's hint "November 2026, completed days" is too long for the one-line hint of a phone tile,
                so the month moves into the label, which has two lines. A no-break space keeps "Nov 2026" on one line
                when the label wraps */}
            <FilterTile label={`Hours worked in ${formatMonthKey(overview.month, true).replace(" ", "\u00A0")}`} value={formatMinutes(overview.totalMinutes)} sub="completed days only" icon="watch" gradient="violet" />
          </TileGrid>
        ) : active.loading ? (
          <SkeletonTiles count={4} />
        ) : null}

        <Segmented
          value={view}
          onChange={(next) => {
            setView(next);
            setPage(1);
          }}
          options={[
            { value: "employees", label: "Employees", icon: "users" },
            { value: "daily", label: "Daily log", icon: "list" },
          ]}
        />

        <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, email, employee ID, role…" />
        <FilterRow>
          <Select
            compact
            title="Role"
            icon="award"
            value={role}
            options={roleOptions}
            onChange={(next) => {
              setRole(next);
              setPage(1);
            }}
            containerStyle={{ minWidth: 150 }}
          />
          {isDaily ? (
            <Select
              compact
              title="Status"
              value={state}
              options={STATE_OPTIONS}
              onChange={(next) => {
                setState(next);
                setPage(1);
              }}
              containerStyle={{ minWidth: 140 }}
            />
          ) : null}
          {isDaily && date ? (
            <Chip
              label="Whole month"
              icon="x"
              onPress={() => {
                setDate("");
                setPage(1);
              }}
            />
          ) : null}
          {hasFilters ? <Button title="Clear all filters" icon="x" variant="ghost" size="sm" onPress={clearFilters} /> : null}
        </FilterRow>
        {isDaily ? (
          <DayFilterField
            month={month}
            value={date}
            onChange={(next) => {
              // Only a day of the month on screen
              if (next === "" || next.startsWith(`${month}-`)) {
                setDate(next);
                setPage(1);
              }
            }}
          />
        ) : null}

        {active.error && active.data ? (
          <Banner tone="danger" message={`${active.error} The list below may be out of date.`}>
            <Button title="Retry" size="sm" variant="outline" onPress={active.retry} />
          </Banner>
        ) : null}

        {!isDaily && overview && byEmployee.data && isBeforeCounting(overview.rules, month, byEmployee.data.items) ? (
          <Banner tone="warning" message={`Attendance counting officially began on ${overview.rules.countFrom}. Records prior to this date are shown as historical.`} />
        ) : null}

        <ListHeading title={isDaily ? "Attendance records" : "Employees"} pagination={pagination} busy={busy} />
        <BusyBlock busy={busy}>{listBody()}</BusyBlock>
        {pagination ? <ListPager pagination={pagination} onChange={setPage} busy={busy} /> : null}
      </Screen>

      <RecordDetailsSheet record={detail} visible={detailOpen} onClose={() => setDetailOpen(false)} />
    </>
  );
}

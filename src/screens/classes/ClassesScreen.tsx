import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, FlatList, RefreshControl, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import { api } from "@/api/client";
import { academyDateKey, academyMonthKey, titleCase } from "@/lib/format";
import { useAppForeground, useDebounced, useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Pagination, Row, Screen, Segmented, SkeletonList, SkeletonTiles, T } from "@/ui";

import { CountdownBanner } from "@/screens/classes/overview/CountdownBanner";
import { LiveMonitorSheet } from "@/screens/classes/overview/LiveMonitorSheet";
import { KpiTiles, MetricCards, PeriodBar } from "@/screens/classes/overview/OverviewPanel";
import { CompactSessionRow, LiveClassCard, ScheduledClassCard } from "@/screens/classes/overview/SessionCards";
import { SessionDetailSheet } from "@/screens/classes/overview/SessionDetailSheet";
import { SyncBar } from "@/screens/classes/overview/SyncBar";
import { SessionFilters, TeacherFilters } from "@/screens/classes/overview/TabFilters";
import { TeacherCard, TeacherNoSessions, TeacherSessionRow } from "@/screens/classes/overview/TeacherRows";
import {
  LIMIT,
  buildDisplayedStats,
  filterSessions,
  type ClassSession,
  type ClassesReply,
  type ListLayout,
  type MainTab,
  type RealtimeReply,
  type RealtimeState,
  type StatusFilter,
  type Summary,
  type TeacherRow,
  type TypeFilter,
  type ViewMode,
} from "@/screens/classes/overview/types";

/** One row of the page's list: a live / scheduled class, or a teacher with (when opened) their sessions */
type ListRow =
  | { kind: "session"; key: string; cls: ClassSession; index: number }
  | { kind: "teacher"; key: string; teacher: TeacherRow; rank: number; expanded: boolean }
  | { kind: "teacherSession"; key: string; cls: ClassSession; rank: number }
  | { kind: "teacherEmpty"; key: string; teacher: TeacherRow };

const keyOf = (row: ListRow) => row.key;

/**
 * Classes Overview (website /classes): live classes right now, scheduled classes, and every teacher ranked by
 * the period's classes, with KPIs for the chosen month or day. The live and scheduled lists re-sync on a timer.
 */
export default function ClassesScreen() {
  const { c } = useTheme();
  const nav = useNav();

  const [tab, setTab] = useState<MainTab>("teachers");
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [month, setMonth] = useState(() => academyMonthKey());
  const [date, setDate] = useState(() => academyDateKey());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const [page, setPage] = useState(1);
  // A new search starts the teacher list again at page 1. The reset follows the debounced search and happens while
  // rendering (React renders again at once, before any effect), so the search and page 1 reach useFetch together as
  // one request. Resetting on each keystroke reached useFetch a render before the search did and sent an extra page 1
  // for the old search.
  const [pageSearch, setPageSearch] = useState(q);
  if (pageSearch !== q) {
    setPageSearch(q);
    setPage(1);
  }
  const [expandAll, setExpandAll] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const [liveSearch, setLiveSearch] = useState("");
  const [liveType, setLiveType] = useState<TypeFilter>("all");
  const [liveLayout, setLiveLayout] = useState<ListLayout>("cards");
  const [scheduledSearch, setScheduledSearch] = useState("");
  const [scheduledType, setScheduledType] = useState<TypeFilter>("all");
  const [scheduledLayout, setScheduledLayout] = useState<ListLayout>("cards");

  // The real-time engine: quick syncs of the live and scheduled lists every few seconds
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [intervalSec, setIntervalSec] = useState(15);
  const [countdownFrom, setCountdownFrom] = useState(() => Date.now());
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [rt, setRt] = useState<RealtimeState>({ live: [], scheduled: [], counts: null });

  const [monitorOpen, setMonitorOpen] = useState(false);
  const [detail, setDetail] = useState<ClassSession | null>(null);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Each full load and each quick sync takes a number; a quick sync answered after a newer load is dropped
  const listSeq = useRef(0);
  const countdownRef = useRef(countdownFrom);
  const syncParams = useRef({ viewMode, date, month });
  syncParams.current = { viewMode, date, month };

  const onFullData = useCallback((reply: ClassesReply) => {
    listSeq.current += 1;
    setRt({ live: reply.liveClasses ?? [], scheduled: reply.scheduledClasses ?? [], counts: null });
    setUpdatedAt(Date.now());
  }, []);

  const full = useFetch<ClassesReply>("/api/admin/classes", { viewMode, status: statusFilter, date, month, search: q, page, limit: LIMIT }, { onData: onFullData });

  const restartCountdown = useCallback(() => {
    const now = Date.now();
    countdownRef.current = now;
    setCountdownFrom(now);
  }, []);

  const syncRealtime = useCallback(async () => {
    restartCountdown();
    const seq = ++listSeq.current;
    setSyncing(true);
    try {
      const reply = await api.get<RealtimeReply>("/api/admin/classes/realtime", syncParams.current);
      if (!mounted.current || seq !== listSeq.current || !reply.success) return;
      setRt({ live: reply.liveClasses ?? [], scheduled: reply.scheduledClasses ?? [], counts: reply.counts ?? null });
      setUpdatedAt(Date.now());
    } catch {
      // A failed quick sync keeps what is on screen; the next one tries again (as on the website)
    } finally {
      if (mounted.current) setSyncing(false);
    }
  }, [restartCountdown]);

  // The sync timer runs only while this page is on show and the app is in front
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      if (!autoRefresh) {
        return () => {
          focused.current = false;
        };
      }
      const timer = setInterval(() => {
        if (AppState.currentState !== "active") return;
        if (Date.now() - countdownRef.current >= intervalSec * 1000) void syncRealtime();
      }, 1000);
      return () => {
        focused.current = false;
        clearInterval(timer);
      };
    }, [autoRefresh, intervalSec, syncRealtime])
  );

  // Back in the app: sync at once, as the website does when its tab becomes visible again
  useAppForeground(() => {
    if (focused.current) void syncRealtime();
  });

  const fullRefresh = full.refresh;
  const manualRefresh = useCallback(() => {
    restartCountdown();
    void fullRefresh();
  }, [restartCountdown, fullRefresh]);

  /* ── Filters: any change starts the teacher list again at page 1 ── */
  const changeViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    setPage(1);
  };
  const changeMonth = (key: string) => {
    setMonth(key);
    setPage(1);
  };
  const changeDate = (key: string) => {
    setDate(key);
    setPage(1);
  };
  const changeStatus = (status: StatusFilter) => {
    setStatusFilter(status);
    setPage(1);
  };

  const toggleTeacher = useCallback((teacherId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(teacherId)) next.delete(teacherId);
      else next.add(teacherId);
      return next;
    });
  }, []);

  /* ── Derived figures ── */
  const summary = useMemo<Summary>(() => {
    const base = full.data?.summary ?? {};
    if (!rt.counts) return base;
    // A quick sync updates today's in-progress and scheduled counts, as on the website
    return { ...base, todayInProgress: rt.counts.inProgress ?? base.todayInProgress, todayScheduled: rt.counts.scheduled ?? base.todayScheduled };
  }, [full.data, rt.counts]);

  const stats = useMemo(() => buildDisplayedStats(summary, viewMode, rt.live.length, rt.scheduled.length), [summary, viewMode, rt.live.length, rt.scheduled.length]);
  const filteredLive = useMemo(() => filterSessions(rt.live, liveType, liveSearch), [rt.live, liveType, liveSearch]);
  const filteredScheduled = useMemo(() => filterSessions(rt.scheduled, scheduledType, scheduledSearch), [rt.scheduled, scheduledType, scheduledSearch]);
  const countdownSchedules = useMemo(() => [...rt.live, ...rt.scheduled], [rt.live, rt.scheduled]);

  const teachers = useMemo(() => full.data?.teachers ?? [], [full.data]);
  const total = full.data?.pagination?.total ?? 0;
  const totalPages = full.data?.pagination?.totalPages ?? 1;
  // Ranks follow the page the list on screen came from
  const dataPage = full.data?.pagination?.page ?? page;
  const teachersLoading = full.loading;

  const rows = useMemo<ListRow[]>(() => {
    if (tab === "live") return filteredLive.map((cls, index) => ({ kind: "session", key: cls._id, cls, index }));
    if (tab === "scheduled") return filteredScheduled.map((cls, index) => ({ kind: "session", key: cls._id, cls, index }));
    if (teachersLoading) return [];
    const out: ListRow[] = [];
    teachers.forEach((teacher, i) => {
      const open = expandAll || expanded.has(teacher._id);
      out.push({ kind: "teacher", key: teacher._id, teacher, rank: (dataPage - 1) * LIMIT + i + 1, expanded: open });
      if (!open) return;
      const sessions = teacher.sessions || teacher.todayClasses || [];
      if (sessions.length === 0) out.push({ kind: "teacherEmpty", key: `${teacher._id}-empty`, teacher });
      else sessions.forEach((cls, j) => out.push({ kind: "teacherSession", key: `${teacher._id}-${cls._id}`, cls, rank: j + 1 }));
    });
    return out;
  }, [tab, filteredLive, filteredScheduled, teachersLoading, teachers, expandAll, expanded, dataPage]);

  const renderItem = useCallback(
    ({ item }: { item: ListRow }) => {
      switch (item.kind) {
        case "session": {
          const layout = tab === "live" ? liveLayout : scheduledLayout;
          if (layout === "compact") return <CompactSessionRow cls={item.cls} index={item.index} onOpen={setDetail} />;
          return tab === "live" ? <LiveClassCard cls={item.cls} onOpen={setDetail} /> : <ScheduledClassCard cls={item.cls} onOpen={setDetail} />;
        }
        case "teacher":
          return <TeacherCard teacher={item.teacher} rank={item.rank} expanded={item.expanded} viewMode={viewMode} onToggle={toggleTeacher} />;
        case "teacherSession":
          return <TeacherSessionRow cls={item.cls} rank={item.rank} onOpen={setDetail} />;
        default:
          return <TeacherNoSessions teacher={item.teacher} />;
      }
    },
    [tab, liveLayout, scheduledLayout, viewMode, toggleTeacher]
  );

  /* ── First load ── */
  if (full.loading && !full.data) {
    return (
      <Screen>
        <SkeletonTiles count={6} />
        <SkeletonList count={4} />
      </Screen>
    );
  }
  if (full.error && !full.data) {
    return (
      <Screen onRefresh={full.refresh} refreshing={full.refreshing}>
        <ErrorState title="Could not load the class overview" message={full.error} onRetry={full.retry} />
      </Screen>
    );
  }

  const liveCount = rt.live.length;
  const dayName = full.data?.dayName;

  const header = (
    <View style={{ gap: 16 }}>
      {full.error ? (
        <Banner tone="danger" title="Could not load the latest data" message={full.error}>
          <Button title="Retry" icon="refresh-cw" variant="dangerSoft" size="sm" onPress={full.retry} />
        </Banner>
      ) : null}

      <Card style={{ gap: 12 }}>
        <Row gap={6} wrap>
          <Badge label="Classes dashboard" tone="primary" icon="star" />
          {liveCount > 0 ? <Badge label={`${liveCount} live class${liveCount > 1 ? "es" : ""} right now`} tone="warning" icon="radio" /> : null}
          {dayName ? <Badge label={titleCase(dayName)} tone="neutral" /> : null}
        </Row>
        <T variant="small" color="muted">
          Real-time tracking of in-progress live sessions, upcoming scheduled classes, and teacher performance.
        </T>
        <Button title="Monthly activity reports" icon="calendar" block onPress={() => nav.go("ClassReports")} />
      </Card>

      <SyncBar
        autoRefresh={autoRefresh}
        onToggleAuto={() => {
          setAutoRefresh((on) => !on);
          restartCountdown();
        }}
        intervalSec={intervalSec}
        onIntervalChange={(seconds) => {
          setIntervalSec(seconds);
          restartCountdown();
        }}
        updatedAt={updatedAt}
        countdownFrom={countdownFrom}
        syncing={syncing || full.refreshing || full.loading}
        liveCount={liveCount}
        scheduledCount={rt.scheduled.length}
        onOpenMonitor={() => setMonitorOpen(true)}
        onRefresh={manualRefresh}
      />

      {countdownSchedules.length > 0 ? <CountdownBanner schedules={countdownSchedules} onGoToClasses={(live) => setTab(live ? "live" : "scheduled")} /> : null}

      <PeriodBar viewMode={viewMode} onViewMode={changeViewMode} month={month} onMonth={changeMonth} date={date} onDate={changeDate} />

      {full.loading ? <SkeletonTiles count={6} /> : <KpiTiles stats={stats} viewMode={viewMode} month={month} date={date} tab={tab} onTab={setTab} />}

      <MetricCards stats={stats} viewMode={viewMode} />

      {tab === "live" ? (
        <SessionFilters kind="live" count={filteredLive.length} search={liveSearch} onSearch={setLiveSearch} type={liveType} onType={setLiveType} layout={liveLayout} onLayout={setLiveLayout} onOpenMonitor={() => setMonitorOpen(true)} />
      ) : tab === "scheduled" ? (
        <SessionFilters kind="scheduled" count={filteredScheduled.length} search={scheduledSearch} onSearch={setScheduledSearch} type={scheduledType} onType={setScheduledType} layout={scheduledLayout} onLayout={setScheduledLayout} />
      ) : (
        <TeacherFilters
          search={search}
          onSearch={setSearch}
          status={statusFilter}
          onStatus={changeStatus}
          expandAll={expandAll}
          onToggleExpandAll={() => setExpandAll((on) => !on)}
          viewMode={viewMode}
          page={dataPage}
          limit={LIMIT}
          total={total}
          showRange={!teachersLoading && teachers.length > 0}
        />
      )}
    </View>
  );

  const empty =
    tab === "live" ? (
      <Card>
        <EmptyState icon="play" tone="warning" title="No In-Progress Classes Right Now" message="There are currently no active live class sessions running. Check scheduled classes to see upcoming sessions." />
        <Button title={`View scheduled classes (${rt.scheduled.length})`} icon="clock" variant="secondary" size="sm" style={{ alignSelf: "center" }} onPress={() => setTab("scheduled")} />
      </Card>
    ) : tab === "scheduled" ? (
      <Card>
        <EmptyState icon="clock" title="No Scheduled Classes Found" message="No scheduled sessions found matching the current search or date filters." />
      </Card>
    ) : teachersLoading ? (
      <SkeletonList count={5} />
    ) : (
      <Card>
        <EmptyState icon="users" title="No teachers found" message="Try adjusting your search, status filter, or date range." />
      </Card>
    );

  return (
    <>
      <Screen
        scroll={false}
        padded={false}
        header={
          <View style={{ paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.bg, borderBottomWidth: 1, borderBottomColor: c.border }}>
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: "live", label: "Live", count: liveCount },
                { value: "scheduled", label: "Scheduled", count: rt.scheduled.length },
                { value: "teachers", label: "Teachers", count: total },
              ]}
            />
          </View>
        }
      >
        <FlatList
          data={rows}
          keyExtractor={keyOf}
          renderItem={renderItem}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          ListFooterComponent={tab === "teachers" && !teachersLoading ? <Pagination page={dataPage} totalPages={totalPages} total={total} onChange={setPage} /> : undefined}
          contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={6}
          windowSize={9}
          refreshControl={<RefreshControl refreshing={full.refreshing} onRefresh={manualRefresh} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>

      <LiveMonitorSheet
        visible={monitorOpen}
        onClose={() => setMonitorOpen(false)}
        classes={filteredLive}
        scheduledCount={rt.scheduled.length}
        search={liveSearch}
        onSearch={setLiveSearch}
        typeFilter={liveType}
        onTypeFilter={setLiveType}
        countdownFrom={countdownFrom}
        intervalSec={intervalSec}
        autoRefresh={autoRefresh}
        syncing={syncing || full.refreshing}
        onRefresh={manualRefresh}
        onSwitchToScheduled={() => setTab("scheduled")}
      />
      <SessionDetailSheet session={detail} onClose={() => setDetail(null)} />
    </>
  );
}

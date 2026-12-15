import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { useDebounced, useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { Banner, Button, ButtonRow, Card, Chip, EmptyState, ErrorState, FilterRow, IconButton, Pagination, Row, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, StatTile, T, TileGrid, type Option } from "@/ui";
import { FEMALE_PHOTO_MODULE } from "@/screens/teacher-ops/lib/photo";
import { todayKey } from "@/screens/teacher-ops/lib/time-utils";
import { DAY_FILTERS, TeacherScheduleCard } from "@/screens/teacher-ops/schedule/TeacherScheduleCard";
import type { DayFilter, ScheduleResponse, TeacherRow } from "@/screens/teacher-ops/schedule/types";

const SORT_OPTIONS: Option[] = [
  { value: "name", label: "Name A → Z" },
  { value: "name_desc", label: "Name Z → A" },
  { value: "highest_schedule", label: "Most classes" },
  { value: "lowest_schedule", label: "Fewest classes" },
  { value: "free_time", label: "Most free hours" },
];

const LIMIT_OPTIONS: Option<number>[] = [
  { value: 10, label: "10 per page" },
  { value: 20, label: "20 per page" },
  { value: 50, label: "50 per page" },
];

interface CategoryReply {
  success: boolean;
  categories?: { _id: string; name: string; status?: string }[];
}

/** "All schedules" (website ScheduleBrowser): every teacher's weekly classes, a page at a time */
export function ScheduleBrowser({ initialSearch = "" }: { initialSearch?: string }) {
  const { c } = useTheme();
  const { can } = usePermissions();
  // This route sends every teacher's photo unfiltered, so the female-photo rule is applied on the card
  const canSeeFemale = can(FEMALE_PHOTO_MODULE, "read");
  const today = todayKey();
  const [selectedDay, setSelectedDay] = useState<DayFilter>("all");
  const [sortOption, setSortOption] = useState("name");
  const [searchInput, setSearchInput] = useState(initialSearch);
  const typed = useDebounced(searchInput);
  // Search and page move together, so a new search starts on page 1 with a single request
  const [query, setQuery] = useState({ search: initialSearch, page: 1 });
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [limit, setLimit] = useState(10);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [teacherDayTabs, setTeacherDayTabs] = useState<Record<string, DayFilter>>({});
  const [reloadTick, setReloadTick] = useState(0);
  const [pulling, setPulling] = useState(false);
  const [result, setResult] = useState<{ key: string; data: ScheduleResponse } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);

  // The website takes the category list from this route's "lookups", which also carries every student and
  // course; the app reads the same categories from the light category route instead
  const categoryFetch = useFetch<CategoryReply>("/api/teachers/category", undefined, { refetchOnFocus: false });
  const categoryOptions = useMemo<Option[]>(
    () => [{ value: "all", label: "All categories" }, ...(categoryFetch.data?.categories ?? []).filter((cat) => (cat.status ?? "active") === "active").map((cat) => ({ value: cat._id, label: cat.name }))],
    [categoryFetch.data]
  );

  useEffect(() => {
    setQuery((q) => (q.search === typed ? q : { search: typed, page: 1 }));
  }, [typed]);

  const { search, page } = query;
  const requestKey = [page, limit, selectedDay, sortOption, search, selectedCategory, reloadTick].join("|");

  useEffect(() => {
    let alive = true;
    api
      .get<ScheduleResponse>("/api/admin/teachers/schedule", { page, limit, day: selectedDay, sort: sortOption, search, category: selectedCategory, includeLookups: "false" })
      .then((json) => {
        if (alive) setResult({ key: requestKey, data: json });
      })
      .catch((e: unknown) => {
        if (alive) setFailure({ key: requestKey, message: errorMessage(e, "Failed to fetch schedules") });
      })
      .finally(() => {
        if (alive) setPulling(false);
      });
    return () => {
      alive = false;
    };
  }, [page, limit, selectedDay, sortOption, search, selectedCategory, requestKey]);

  const data = result?.key === requestKey ? result.data : null;
  const stale = !data && result ? result.data : null;
  const error = failure?.key === requestKey ? failure.message : null;
  const shown = data ?? stale;
  const teachers = useMemo(() => shown?.teachers ?? [], [shown]);
  const pagination = shown?.pagination ?? { page: 1, limit, totalTeachers: 0, totalPages: 1 };
  const summary = shown?.summary ?? null;
  const initialLoading = !data && !stale && !error;
  const refreshing = !data && !!stale && !error;

  const topBusy = useMemo(() => teachers.reduce<TeacherRow | null>((b, t) => (!b || t.totalScheduledClasses > b.totalScheduledClasses ? t : b), null), [teachers]);
  const mostFree = useMemo(() => teachers.reduce<TeacherRow | null>((b, t) => (!b || t.totalFreeMins > b.totalFreeMins ? t : b), null), [teachers]);

  const setPage = (p: number) => setQuery((q) => ({ ...q, page: p }));
  const changeDay = (d: DayFilter) => {
    setSelectedDay(d);
    setTeacherDayTabs({});
    setPage(1);
  };
  const changeSort = (v: string) => {
    setSortOption(v);
    setPage(1);
  };
  const changeCategory = (v: string) => {
    setSelectedCategory(v);
    setPage(1);
  };
  const changeLimit = (v: number) => {
    setLimit(v);
    setPage(1);
  };
  const clearFilters = () => {
    setSearchInput("");
    setQuery({ search: "", page: 1 });
    setSelectedCategory("all");
    setSelectedDay("all");
  };
  const reloadNow = () => setReloadTick((t) => t + 1);

  const onToggle = useCallback((id: string) => setExpanded((p) => ({ ...p, [id]: !p[id] })), []);
  const onDayTab = useCallback((id: string, d: DayFilter) => setTeacherDayTabs((p) => ({ ...p, [id]: d })), []);

  const header = (
    <View style={{ gap: 14, paddingBottom: 12 }}>
      {initialLoading ? (
        <SkeletonTiles count={4} />
      ) : (
        <TileGrid>
          <StatTile label="Teachers" value={pagination.totalTeachers} sub={`${summary?.availableTeachersCount ?? 0} light workload on this page`} icon="users" gradient="blue" />
          <StatTile label="Scheduled classes" value={summary?.totalClasses ?? 0} sub={`Avg ${summary?.avgClassesPerTeacher ?? 0} per teacher`} icon="calendar" gradient="violet" />
          <StatTile label="Busiest here" value={topBusy?.fullName ?? "—"} sub={topBusy ? `${topBusy.totalScheduledClasses} classes · ${topBusy.totalBusyHours}h / week` : "No data"} icon="trending-up" gradient="rose" />
          <StatTile label="Most free here" value={mostFree?.fullName ?? "—"} sub={mostFree ? `${mostFree.totalFreeHours}h free · ${mostFree.freeGaps.length} gaps` : "No data"} icon="coffee" gradient="emerald" />
        </TileGrid>
      )}

      <FilterRow>
        {DAY_FILTERS.map((d) => (
          <Chip key={d.key} label={d.key === today ? `${d.label} · Today` : d.label} selected={selectedDay === d.key} onPress={() => changeDay(d.key)} />
        ))}
      </FilterRow>
      <SearchBar value={searchInput} onChangeText={setSearchInput} placeholder="Search name, ID, phone" />
      <FilterRow>
        <Select compact icon="bar-chart-2" value={sortOption} options={SORT_OPTIONS} onChange={changeSort} title="Sort" />
        <Select compact icon="filter" value={selectedCategory} options={categoryOptions} onChange={changeCategory} title="Category" />
      </FilterRow>
      {categoryFetch.error && !categoryFetch.data ? (
        <Banner tone="warning" message={`Could not load the categories for the filter: ${categoryFetch.error}`}>
          <Button title="Retry" icon="refresh-cw" size="sm" variant="outline" onPress={categoryFetch.retry} loading={categoryFetch.loading} />
        </Banner>
      ) : null}
      <Row gap={8}>
        <ButtonRow style={{ flex: 1 }}>
          <Button title="Expand all" icon="chevrons-down" variant="secondary" size="sm" onPress={() => setExpanded(Object.fromEntries(teachers.map((t) => [t._id, true])))} />
          <Button title="Collapse" icon="chevrons-up" variant="secondary" size="sm" onPress={() => setExpanded({})} />
        </ButtonRow>
        <IconButton icon="refresh-cw" onPress={reloadNow} disabled={refreshing} accessibilityLabel="Refresh" background={c.surface} />
      </Row>

      {error ? (
        <Card padding={0}>
          <ErrorState title="Could not load schedules" message={error} onRetry={reloadNow} compact />
        </Card>
      ) : initialLoading ? (
        <SkeletonList count={5} />
      ) : teachers.length === 0 ? (
        <Card padding={0}>
          <EmptyState icon="users" title="No teachers found" message="Try another day, category or search term." actionLabel="Clear filters" onAction={clearFilters} compact />
        </Card>
      ) : refreshing ? (
        <T variant="caption" color="faint" center>
          Updating…
        </T>
      ) : null}
    </View>
  );

  const first = (pagination.page - 1) * pagination.limit + 1;
  const last = Math.min(pagination.page * pagination.limit, pagination.totalTeachers);
  const footer =
    !error && teachers.length > 0 ? (
      <Card style={{ gap: 12, marginTop: 12 }}>
        <Row justify="space-between" gap={8}>
          <T variant="small" color="muted">
            Showing <T variant="smallStrong">{first}</T> – <T variant="smallStrong">{last}</T> of <T variant="smallStrong">{pagination.totalTeachers}</T>
          </T>
          <Select compact value={limit} options={LIMIT_OPTIONS} onChange={changeLimit} title="Per page" />
        </Row>
        <Pagination page={pagination.page} totalPages={Math.max(1, pagination.totalPages)} onChange={setPage} />
      </Card>
    ) : undefined;

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={error ? [] : teachers}
        keyExtractor={(item) => item._id}
        renderItem={({ item, index }) => (
          <TeacherScheduleCard
            teacher={item}
            rank={(pagination.page - 1) * pagination.limit + index + 1}
            selectedDay={selectedDay}
            expanded={!!expanded[item._id]}
            dayTab={teacherDayTabs[item._id]}
            today={today}
            canSeeFemale={canSeeFemale}
            onToggle={onToggle}
            onDayTab={onDayTab}
          />
        )}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32, opacity: refreshing ? 0.6 : 1 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        windowSize={7}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              reloadNow();
              // The category list loads once per visit; a pull also mends a failed load and picks up new categories
              void categoryFetch.reload();
            }}
            colors={[c.primary]}
            tintColor={c.primary}
            progressBackgroundColor={c.surface}
          />
        }
      />
    </Screen>
  );
}

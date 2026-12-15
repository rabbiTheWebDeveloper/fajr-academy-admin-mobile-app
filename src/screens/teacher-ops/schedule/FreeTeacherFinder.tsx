import React, { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, View } from "react-native";

import { usePermissions } from "@/auth/PermissionContext";
import { academyMinutesNow } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Card, EmptyState, ErrorState, FilterRow, Icon, IconButton, IconChip, Row, Screen, SearchBar, Select, Skeleton, SkeletonList, T, type Option } from "@/ui";
import { FEMALE_PHOTO_MODULE, usePhotoSafeTeacherAvatars } from "@/screens/teacher-ops/lib/photo";
import { DAY_KEYS, DAY_LABELS, minsToDisplay, minsToHHMM, parseTimeToMins, todayKey, type DayKey } from "@/screens/teacher-ops/lib/time-utils";
import { DayTimePicker, HourlyOverview, formatSelectedDays } from "@/screens/teacher-ops/schedule/FinderControls";
import { BusyTeacherRow, FreeTeacherCard } from "@/screens/teacher-ops/schedule/FinderCards";
import type { AvailabilityResponse, BusyTeacher, FreeTeacher, HourlySlot } from "@/screens/teacher-ops/schedule/types";

type SortMode = "least_busy" | "name" | "longest_free";

const SORT_OPTIONS: Option<SortMode>[] = [
  { value: "least_busy", label: "Least busy first" },
  { value: "longest_free", label: "Longest free window" },
  { value: "name", label: "Name A → Z" },
];

type ListRow = { kind: "free"; teacher: FreeTeacher } | { kind: "busyToggle"; count: number } | { kind: "busy"; teacher: BusyTeacher };

/** The next whole academy hour, kept inside 08:00 – 21:00 (the website's default start) */
function defaultStartMins(): number {
  const nextHour = Math.floor(academyMinutesNow() / 60) + 1;
  return Math.min(21, Math.max(8, nextHour)) * 60;
}

/** "Find free teacher" (website FreeTeacherFinder): who is free on a weekday between two times */
export function FreeTeacherFinder({ onViewSchedule }: { onViewSchedule: (teacherName: string) => void }) {
  const { c } = useTheme();
  const { can } = usePermissions();
  // The availability route sends every photo and no gender, so a viewer without female-photos Read takes the
  // photos from the teacher list instead, which the server filters for them
  const canSeeFemale = can(FEMALE_PHOTO_MODULE, "read");
  const safePhotos = usePhotoSafeTeacherAvatars(!canSeeFemale);
  const today = todayKey();
  const [days, setDays] = useState<DayKey[]>(() => [today]);
  const day = days[0];
  const multiDay = days.length > 1;
  const toggleDay = (key: DayKey) =>
    setDays((prev) => {
      if (prev.includes(key)) return prev.length === 1 ? prev : prev.filter((d) => d !== key);
      const next = new Set([...prev, key]);
      return DAY_KEYS.filter((d) => next.has(d));
    });
  const [startMins, setStartMins] = useState<number>(defaultStartMins);
  const [endMins, setEndMins] = useState<number>(() => defaultStartMins() + 60);
  const [exactMode, setExactMode] = useState(false);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("least_busy");
  const [showBusy, setShowBusy] = useState(false);

  const duration = endMins - startMins;
  const { data: reply, loading, error, refreshing, refresh, retry } = useFetch<AvailabilityResponse>("/api/admin/teachers/schedule/availability", {
    days: days.join(","),
    day,
    start: minsToHHMM(startMins),
    end: minsToHHMM(endMins),
  });

  // The answer counts only for the day / time on screen: while a new one loads, or after it failed, `reply` still
  // holds the previous window's answer, which is kept only for the hour grid and the category list
  const data = loading || error ? null : reply;
  const categories = reply?.categories ?? [];
  const hourly: HourlySlot[] = reply?.hourly ?? [];
  const totalTeachers = reply?.summary.totalTeachers ?? 0;

  const matches = useCallback(
    (t: FreeTeacher | BusyTeacher) => {
      if (category !== "all" && t.category?._id !== category) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return t.fullName.toLowerCase().includes(q) || t.teacherId.toLowerCase().includes(q) || t.phone.toLowerCase().includes(q) || (t.category?.name || "").toLowerCase().includes(q);
    },
    [category, search]
  );

  const freeList = useMemo(() => {
    if (!data) return [];
    const list = data.free.filter(matches);
    if (sort === "name") list.sort((a, b) => a.fullName.localeCompare(b.fullName));
    else if (sort === "longest_free") list.sort((a, b) => b.freeWindowMins - a.freeWindowMins || a.fullName.localeCompare(b.fullName));
    else list.sort((a, b) => a.classesOnDay - b.classesOnDay || a.fullName.localeCompare(b.fullName));
    return list;
  }, [data, matches, sort]);

  const busyList = useMemo(() => (data ? data.busy.filter(matches) : []), [data, matches]);

  // When nobody is free, offer the nearest hour that has someone free
  const suggestion = useMemo(() => {
    if (!data || data.summary.freeCount > 0) return null;
    let best: HourlySlot | null = null;
    for (const slot of data.hourly) {
      if (slot.freeCount === 0) continue;
      if (!best || Math.abs(slot.startMins - startMins) < Math.abs(best.startMins - startMins)) best = slot;
    }
    return best;
  }, [data, startMins]);

  const rows = useMemo<ListRow[]>(() => {
    if (!data || error) return [];
    const list: ListRow[] = freeList.map((teacher) => ({ kind: "free", teacher }));
    if (busyList.length > 0) {
      list.push({ kind: "busyToggle", count: busyList.length });
      if (showBusy) for (const teacher of busyList) list.push({ kind: "busy", teacher });
    }
    return list;
  }, [data, error, freeList, busyList, showBusy]);

  const pickHour = (h: number) => {
    setStartMins(h);
    setEndMins(Math.min(1440, h + (duration > 0 ? duration : 60)));
  };
  const pickDuration = (d: number) => setEndMins(Math.min(1440, startMins + d));
  const onExactStart = (value: string) => {
    if (!value) return;
    const s = parseTimeToMins(value);
    setStartMins(s);
    if (endMins <= s) setEndMins(Math.min(1440, s + (duration > 0 ? duration : 60)));
  };
  const onExactEnd = (value: string) => {
    if (!value) return;
    const e = parseTimeToMins(value);
    if (e > startMins) setEndMins(e);
  };

  const filtersActive = category !== "all" || search.trim() !== "";
  const categoryOptions = useMemo<Option[]>(() => [{ value: "all", label: "All categories" }, ...categories.map((cat) => ({ value: cat._id, label: cat.name }))], [categories]);
  const dayLong = formatSelectedDays(days);

  const results = error && !loading ? (
    <Card padding={0}>
      <ErrorState title="Could not load availability" message={error} onRetry={retry} compact />
    </Card>
  ) : !data ? (
    <SkeletonList count={4} lines={3} />
  ) : freeList.length === 0 ? (
    <Card padding={0}>
      <EmptyState
        icon="coffee"
        tone="warning"
        compact
        title={filtersActive ? "No free teacher matches your search" : "No teacher is free at this time"}
        message={filtersActive ? "Clear the search or category filter to see every free teacher." : multiDay ? `No active teacher is free across all selected days (${dayLong}) between ${minsToDisplay(startMins)} and ${minsToDisplay(endMins)}.` : `Every active teacher has a class on ${dayLong} between ${minsToDisplay(startMins)} and ${minsToDisplay(endMins)}.`}
        actionLabel={filtersActive ? "Clear filters" : suggestion ? `Try ${suggestion.label} (${suggestion.freeCount} free)` : undefined}
        onAction={
          filtersActive
            ? () => {
                setSearch("");
                setCategory("all");
              }
            : suggestion
              ? () => pickHour(suggestion.startMins)
              : undefined
        }
      />
    </Card>
  ) : null;

  const header = (
    <View style={{ gap: 16, paddingBottom: rows.length > 0 ? 12 : 0 }}>
      <DayTimePicker
        days={days}
        today={today}
        startMins={startMins}
        endMins={endMins}
        exactMode={exactMode}
        onToggleDay={toggleDay}
        onDays={setDays}
        onToggleExact={() => setExactMode((v) => !v)}
        onPickHour={pickHour}
        onPickDuration={pickDuration}
        onExactStart={onExactStart}
        onExactEnd={onExactEnd}
      />

      {hourly.length > 0 ? <HourlyOverview hourly={hourly} totalTeachers={totalTeachers} dayLong={dayLong} startMins={startMins} endMins={endMins} onPickHour={pickHour} /> : null}

      <View style={{ gap: 10 }}>
        <Row gap={12}>
          <IconChip icon="check-circle" tone="success" size={44} />
          <View style={{ flex: 1 }}>
            {!loading ? (
              <T variant="h2">
                {freeList.length} {freeList.length === 1 ? "teacher" : "teachers"} free
                {filtersActive && data && freeList.length !== data.summary.freeCount ? (
                  <T variant="smallStrong" color="faint">
                    {" "}
                    (of {data.summary.freeCount})
                  </T>
                ) : null}
              </T>
            ) : (
              <Skeleton width={170} height={20} />
            )}
            <T variant="caption" color="muted">
              {dayLong} · {minsToDisplay(startMins)} – {minsToDisplay(endMins)}
              {data ? ` · ${data.summary.busyCount} busy · ${data.summary.totalTeachers} active teachers` : ""}
            </T>
          </View>
          <IconButton icon="refresh-cw" onPress={() => void refresh()} disabled={loading} accessibilityLabel="Refresh" background={c.surface} />
        </Row>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, ID, phone" />
        <FilterRow>
          <Select compact icon="filter" value={category} options={categoryOptions} onChange={setCategory} title="Category" />
          <Select compact icon="bar-chart-2" value={sort} options={SORT_OPTIONS} onChange={setSort} title="Sort" />
        </FilterRow>
      </View>

      {results}
    </View>
  );

  const photoOf = (t: FreeTeacher | BusyTeacher): string | null => (canSeeFemale ? t.avatar || null : safePhotos[t._id] || null);

  const renderItem = ({ item }: { item: ListRow }) => {
    if (item.kind === "free") return <FreeTeacherCard teacher={item.teacher} photo={photoOf(item.teacher)} dayShort={DAY_LABELS[day].short} dayCount={days.length} onViewSchedule={onViewSchedule} />;
    if (item.kind === "busy") return <BusyTeacherRow teacher={item.teacher} photo={photoOf(item.teacher)} multiDay={multiDay} onViewSchedule={onViewSchedule} />;
    return (
      <Pressable
        onPress={() => setShowBusy((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: showBusy }}
        style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, marginTop: 4 }}
      >
        <Icon name="users" size={16} color={c.danger} />
        <T variant="bodyStrong" style={{ flex: 1 }}>
          {item.count} {item.count === 1 ? "teacher is" : "teachers are"} busy at this time
        </T>
        <Icon name={showBusy ? "chevron-up" : "chevron-down"} size={18} color={c.textFaint} />
      </Pressable>
    );
  };

  return (
    <Screen scroll={false} padded={false}>
      <FlatList
        data={rows}
        keyExtractor={(item) => (item.kind === "busyToggle" ? "busy-toggle" : `${item.kind}-${item.teacher._id}`)}
        renderItem={renderItem}
        // The photo-safe list can arrive after the availability rows; redraw the cards when it does
        extraData={safePhotos}
        ListHeaderComponent={header}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={7}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
      />
    </Screen>
  );
}

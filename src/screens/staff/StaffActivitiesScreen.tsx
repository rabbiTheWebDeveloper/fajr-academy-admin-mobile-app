import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { DAY_NAMES, MONTH_NAMES, academyDateKey, titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import type { Tone } from "@/theme/palette";
import { Badge, Button, Card, DateField, EmptyState, ErrorState, FilterRow, IconButton, Pagination, Row, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, T, TileGrid, confirmAsync, toast, type IconName } from "@/ui";

import { CountTile, ListHeading, dashToSpace, pageCount, type PagedReply, type StaffRef } from "@/screens/staff/shared";

const LIMIT = 30;

const CATEGORIES = [
  { value: "sales-call", label: "Sales Call" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
  { value: "research", label: "Research" },
  { value: "admin", label: "Admin" },
  { value: "marketing", label: "Marketing" },
  { value: "support", label: "Support" },
  { value: "training", label: "Training" },
  { value: "bd", label: "BD" },
  { value: "other", label: "Other" },
];

const PRIORITY_TONE: Record<string, Tone> = { high: "danger", medium: "warning", low: "neutral" };

/** The website's four status tiles; "blocked" is not a status the model allows (see the report) */
const STATUS_STYLE: { value: string; tone: Tone; icon: IconName; label: string }[] = [
  { value: "todo", tone: "neutral", icon: "circle", label: "To Do" },
  { value: "in-progress", tone: "primary", icon: "play-circle", label: "In Progress" },
  { value: "done", tone: "success", icon: "check-circle", label: "Done" },
  { value: "blocked", tone: "danger", icon: "alert-circle", label: "Blocked" },
];
const STATUS_MAP = Object.fromEntries(STATUS_STYLE.map((s) => [s.value, s]));

interface StaffActivity {
  _id: string;
  staff?: StaffRef | null;
  title: string;
  /** The website shows `note`, which the activity model does not have */
  note?: string;
  category: string;
  priority: string;
  status: string;
  startTime?: string | null;
  endTime?: string | null;
  durationMinutes?: number;
}

interface ActivitiesReply extends PagedReply {
  activities: StaffActivity[];
}

const catLabel = (value: string) => CATEGORIES.find((c) => c.value === value)?.label || value;

/** "2026-11-05" -> "Thursday, November 5" */
function longDay(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return `${DAY_NAMES[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${MONTH_NAMES[m - 1]} ${d}`;
}

const ActivityCard = React.memo(function ActivityCard({ activity, deleting, onStatus, onDelete }: { activity: StaffActivity; deleting: boolean; onStatus: (id: string, status: string) => void; onDelete: (id: string) => void }) {
  const { c } = useTheme();
  const s = STATUS_MAP[activity.status] ?? STATUS_MAP.todo;
  return (
    <Card padding={14}>
      <Row align="flex-start" gap={10}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={2}>
            {activity.title}
          </T>
          {activity.note ? (
            <T variant="small" color="muted" numberOfLines={1}>
              {activity.note}
            </T>
          ) : null}
          <T variant="small" color="muted" numberOfLines={1} style={{ marginTop: 2 }}>
            {activity.staff?.fullName || "—"}
            {activity.staff?.department ? ` · ${titleCase(dashToSpace(activity.staff.department))}` : ""}
          </T>
        </View>
        {deleting ? (
          <ActivityIndicator color={c.danger} style={{ width: 38, height: 38 }} />
        ) : (
          <IconButton icon="trash-2" color={c.danger} accessibilityLabel="Delete activity" onPress={() => onDelete(activity._id)} />
        )}
      </Row>
      <Row gap={6} wrap style={{ marginTop: 10 }}>
        <Badge label={s.label} tone={s.tone} icon={s.icon} />
        <Badge label={catLabel(activity.category)} tone="neutral" />
        <Badge label={titleCase(activity.priority)} tone={PRIORITY_TONE[activity.priority] ?? "neutral"} />
      </Row>
      <Row justify="space-between" style={{ marginTop: 10 }}>
        <View>
          <T variant="mono" color="muted">
            {activity.startTime || "—"}
            {activity.endTime ? ` → ${activity.endTime}` : ""}
          </T>
          <T variant="caption" color="faint">
            {activity.durationMinutes && activity.durationMinutes > 0 ? `${activity.durationMinutes}m` : "—"}
          </T>
        </View>
        {activity.status === "todo" ? <Button title="Start" icon="play" size="sm" variant="outline" onPress={() => onStatus(activity._id, "in-progress")} /> : null}
        {activity.status === "in-progress" ? <Button title="Complete" icon="check" size="sm" variant="success" onPress={() => onStatus(activity._id, "done")} /> : null}
      </Row>
    </Card>
  );
});

/** Activity Logs (the website's /staff-management/activities): every staff member's logged tasks for one day */
export default function StaffActivitiesScreen() {
  const [date, setDate] = useState(() => academyDateKey());
  const [statusFilter, setStatusFilter] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<ActivitiesReply>("/api/staff/activities", { date, page, limit: LIMIT, status: statusFilter, category });

  const activities = useMemo(() => data?.activities ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = pageCount(data?.totalPages);

  const summary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of STATUS_STYLE) counts[s.value] = activities.filter((a) => a.status === s.value).length;
    return counts;
  }, [activities]);

  const filtered = useMemo(() => {
    if (!search) return activities;
    const q = search.toLowerCase();
    return activities.filter((a) => a.staff?.fullName?.toLowerCase().includes(q) || a.title?.toLowerCase().includes(q) || a.staff?.department?.toLowerCase().includes(q));
  }, [activities, search]);

  const remove = useCallback(
    async (id: string) => {
      const ok = await confirmAsync({ title: "Delete this activity?", confirmText: "Delete", destructive: true });
      if (!ok) return;
      setDeletingId(id);
      try {
        await api.delete(`/api/staff/activities/${id}`);
        setData((prev) => (prev ? { ...prev, activities: prev.activities.filter((a) => a._id !== id), total: (prev.total ?? 1) - 1 } : prev));
      } catch (e) {
        toast.error(errorMessage(e, "Delete failed."));
      } finally {
        setDeletingId(null);
      }
    },
    [setData]
  );

  const changeStatus = useCallback(
    async (id: string, status: string) => {
      try {
        const reply = await api.put<{ activity?: Partial<StaffActivity> }>(`/api/staff/activities/${id}`, { status });
        // The route returns the activity without its populated staff, so keep the staff already on screen
        setData((prev) => (prev ? { ...prev, activities: prev.activities.map((a) => (a._id === id ? { ...a, ...reply.activity, staff: a.staff } : a)) } : prev));
      } catch (e) {
        toast.error(errorMessage(e));
      }
    },
    [setData]
  );

  const onStatus = useCallback((id: string, status: string) => void changeStatus(id, status), [changeStatus]);
  const onDelete = useCallback((id: string) => void remove(id), [remove]);

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles />
        <SkeletonList />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <DateField
        label="Date"
        value={date}
        onChange={(key) => {
          if (!key) return;
          setDate(key);
          setPage(1);
        }}
      />

      <TileGrid gap={10}>
        {STATUS_STYLE.map((s) => (
          <CountTile
            key={s.value}
            label={s.label}
            value={summary[s.value] || 0}
            tone={s.tone}
            icon={s.icon}
            selected={statusFilter === s.value}
            onPress={() => {
              setStatusFilter(statusFilter === s.value ? "" : s.value);
              setPage(1);
            }}
          />
        ))}
      </TileGrid>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by staff name, task title, or department..." />
      <FilterRow>
        <Select
          compact
          value={category}
          options={[{ value: "", label: "All Categories" }, ...CATEGORIES]}
          onChange={(v) => {
            setCategory(v);
            setPage(1);
          }}
          title="Category"
          containerStyle={{ minWidth: 160 }}
        />
      </FilterRow>

      <ListHeading title={`Activities — ${longDay(date)}`} count={filtered.length} page={page} totalPages={totalPages} />

      {error ? <ErrorState compact message={error} onRetry={() => void reload()} /> : null}

      {loading ? (
        <SkeletonList count={4} lines={3} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="activity" title="No activities logged for this date." />
      ) : (
        filtered.map((a) => <ActivityCard key={a._id} activity={a} deleting={deletingId === a._id} onStatus={onStatus} onDelete={onDelete} />)
      )}

      <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
    </Screen>
  );
}

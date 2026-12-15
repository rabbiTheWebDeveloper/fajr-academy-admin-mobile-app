import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { useAuth } from "@/auth/AuthContext";
import { tapFeedback } from "@/lib/device";
import { useDebounced, useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { LegendDot, StackedBar } from "@/screens/dashboard/parts/charts";
import { useOnPullRefresh } from "@/screens/dashboard/parts/refresh";
import { MiniStat, SectionCard } from "@/screens/dashboard/parts/SectionCard";
import { replyError } from "@/screens/dashboard/parts/shared";
import { TaskUserCard } from "@/screens/dashboard/parts/TaskUserCard";
import type { TaskStatsReply, UserTaskStat } from "@/screens/dashboard/parts/types";
import { Badge, Button, Chip, EmptyState, ErrorState, FilterRow, Row, SearchBar, Segmented, Select, SkeletonList, T, TileGrid } from "@/ui";

type Scope = "all" | "my-tasks";
type StatusFilter = "all" | "active" | "overdue";
type SortBy = "pending" | "total" | "completion" | "overdue";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "With Active Tasks" },
  { value: "overdue", label: "Has Overdue" },
];

const SORTS: { value: SortBy; label: string }[] = [
  { value: "pending", label: "Sort: Most Pending" },
  { value: "total", label: "Sort: Total Tasks" },
  { value: "completion", label: "Sort: Completion Rate" },
  { value: "overdue", label: "Sort: Most Overdue" },
];

/** How many people's cards show at first; more come with "Show more" (a team can be long) */
const PAGE = 10;

/** The website's "Task Management & Workload Overview": the task pipeline and each person's tasks */
export function TaskOverviewSection() {
  const { c } = useTheme();
  const nav = useNav();
  const { user: me } = useAuth();
  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<TaskStatsReply>("/api/tasks/stats");
  useOnPullRefresh(reload);

  const [scope, setScope] = useState<Scope>("all");
  const [search, setSearch] = useState("");
  const query = useDebounced(search, 250);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("pending");
  const [shown, setShown] = useState(PAGE);

  const stats = data?.success ? (data.stats ?? null) : null;
  const failed = replyError(data, error, "Could not load the task overview.");
  const isAssigner = stats?.isAssigner ?? false;

  const users = useMemo(() => {
    const all = stats?.userStats ?? [];
    let list: UserTaskStat[] = all.filter((u) => u.total > 0);

    // Only people who may assign tasks see everyone; the others (and "My Tasks Only") see their own card
    if (me && (!isAssigner || scope === "my-tasks")) {
      const myEmail = (me.email || "").toLowerCase().trim();
      const myId = String(me._id || "");
      list = list.filter((u) => (u.email && u.email.toLowerCase().trim() === myEmail) || (u.userId && String(u.userId) === myId));
    }

    const q = query.toLowerCase().trim();
    if (q) {
      list = list.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.department ?? "").toLowerCase().includes(q) || (u.role ?? "").toLowerCase().includes(q));
    }

    if (statusFilter === "active") list = list.filter((u) => u.pending > 0);
    else if (statusFilter === "overdue") list = list.filter((u) => u.overdue > 0);

    return [...list].sort((a, b) => {
      if (sortBy === "pending") return b.pending - a.pending;
      if (sortBy === "total") return b.total - a.total;
      if (sortBy === "completion") return b.completionRate - a.completionRate;
      return b.overdue - a.overdue;
    });
  }, [stats, me, isAssigner, scope, query, statusFilter, sortBy]);

  // A new filter starts the list from the top again
  const filterKey = `${scope}|${query}|${statusFilter}|${sortBy}`;
  const [shownFor, setShownFor] = useState(filterKey);
  if (shownFor !== filterKey) {
    setShownFor(filterKey);
    setShown(PAGE);
  }

  // Read the clock when the numbers arrive, so "overdue" matches the server's count
  const now = useMemo(() => (stats ? Date.now() : 0), [stats]);

  const total = stats?.total ?? 0;
  const completed = stats?.completed ?? 0;
  const inProgress = stats?.inProgress ?? 0;
  const underReview = stats?.underReview ?? 0;
  const todo = stats?.todo ?? 0;
  const overdue = stats?.overdue ?? 0;
  const urgent = stats?.urgent ?? 0;
  const rate = stats?.completionRate ?? (total > 0 ? Math.round((completed / total) * 100) : 0);
  // A retry after a failure shows the skeleton again rather than leaving the old error up
  const busy = !stats && (loading || !failed);

  return (
    <SectionCard
      icon="check-square"
      tone="violet"
      title="Task Management & Workload Overview"
      badge="Real-time"
      subtitle="Academy task pipeline health, operational throughput, and team-wise task delegation."
      onRefresh={() => void refresh()}
      refreshing={refreshing || loading}
    >
      <Button title="Open Task Manager" iconRight="arrow-right" block onPress={() => nav.go("Tasks")} />

      {failed && !stats && !loading ? (
        <ErrorState compact message={failed} onRetry={retry} />
      ) : (
        <>
          <TileGrid gap={10}>
            <MiniStat label="Total Tasks" value={total} caption="Academy-wide tasks" icon="layers" loading={busy} />
            <MiniStat label="To Do" value={todo} caption="Awaiting kickoff" icon="circle" loading={busy} />
            <MiniStat label="In Progress" value={inProgress} caption="Active execution" icon="clock" tone="primary" loading={busy} />
            <MiniStat label="Review" value={underReview} caption="Needs approval" icon="alert-circle" tone="warning" loading={busy} />
            <MiniStat label="Completed" value={completed} suffix={`(${rate}%)`} caption="Overall rate" icon="check-circle" tone="success" loading={busy} />
            <MiniStat label="Overdue" value={overdue} caption={overdue > 0 ? "Past deadline" : "All on schedule"} icon="alert-triangle" tone={overdue > 0 ? "danger" : "neutral"} loading={busy} />
          </TileGrid>

          <View style={{ gap: 8 }}>
            <Row justify="space-between" wrap gap={6}>
              <Row gap={6}>
                <T variant="small" color="muted">
                  Task Pipeline Progress
                </T>
                {urgent > 0 ? <Badge label={`${urgent} Urgent`} tone="danger" icon="zap" /> : null}
              </Row>
              <T variant="smallStrong">
                {completed} / {total} Completed ({rate}%)
              </T>
            </Row>
            <StackedBar
              total={total}
              segments={[
                { key: "completed", value: completed, color: c.success },
                { key: "progress", value: inProgress, color: c.primary },
                { key: "review", value: underReview, color: c.warning },
                { key: "todo", value: todo, color: c.borderStrong },
              ]}
            />
            <Row wrap gap={12}>
              <LegendDot color={c.success} label="Completed" />
              <LegendDot color={c.primary} label="In progress" />
              <LegendDot color={c.warning} label="Review" />
              <LegendDot color={c.borderStrong} label="To do" />
            </Row>
          </View>

          <View style={{ gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: c.border }}>
            <View style={{ gap: 4 }}>
              <Row gap={8} wrap>
                <T variant="title">{isAssigner ? "User-Wise Task Distribution" : "My Assigned Tasks & Workload"}</T>
                {stats ? <Badge label={`${users.length} ${users.length === 1 ? "User" : "Users"} With Tasks`} tone="violet" /> : null}
              </Row>
              <T variant="small" color="muted">
                {isAssigner ? "Inspect assigned tasks per team member. Only users with tasks are shown." : "Your personal task queue and active responsibilities."}
              </T>
            </View>

            {isAssigner ? (
              <Segmented
                value={scope}
                options={[
                  { value: "all", label: "All Team Tasks" },
                  { value: "my-tasks", label: "My Tasks Only" },
                ]}
                onChange={(next) => {
                  tapFeedback();
                  setScope(next);
                }}
              />
            ) : null}
            <SearchBar value={search} onChangeText={setSearch} placeholder="Search team member..." />
            <FilterRow>
              {STATUS_FILTERS.map((f) => (
                <Chip
                  key={f.value}
                  label={f.label}
                  selected={statusFilter === f.value}
                  onPress={() => {
                    tapFeedback();
                    setStatusFilter(f.value);
                  }}
                />
              ))}
              <Select value={sortBy} options={SORTS} onChange={setSortBy} title="Sort people by" icon="bar-chart-2" compact />
            </FilterRow>

            {busy ? (
              <SkeletonList count={3} lines={3} />
            ) : users.length === 0 ? (
              <EmptyState compact icon="user-check" title="No team members match this filter" message='Try adjusting your search query or reset the filter to "All".' />
            ) : (
              <View style={{ gap: 12 }}>
                {users.slice(0, shown).map((u, index) => (
                  <TaskUserCard key={`${u.email || u.userId || u.name}-${index}`} user={u} now={now} />
                ))}
                {users.length > shown ? <Button title={`Show more (${users.length - shown} left)`} variant="secondary" block onPress={() => setShown((n) => n + PAGE)} /> : null}
              </View>
            )}
          </View>
        </>
      )}
    </SectionCard>
  );
}

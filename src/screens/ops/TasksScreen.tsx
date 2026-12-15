import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { useFetch } from "@/lib/hooks";
import { useNav, useRouteParams } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import {
  ActionMenu,
  Banner,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  Fab,
  FilterRow,
  Pagination,
  Row,
  Screen,
  SearchBar,
  Select,
  SkeletonList,
  SkeletonTiles,
  StatTile,
  T,
  Tabs,
  TileGrid,
  confirmAsync,
  toast,
  type ActionItem,
  type Option,
} from "@/ui";

import { CreateTaskSheet } from "@/screens/ops/tasks/CreateTaskSheet";
import { TaskCard } from "@/screens/ops/tasks/TaskCard";
import { CATEGORIES, PRIORITY_CONFIG, PRIORITY_ORDER, STATUS_CONFIG, STATUS_ORDER, canUserAssignTask, isOverdue, type AssignableUser, type Task, type TaskReply, type TaskStatus, type TasksReply } from "@/screens/ops/tasks/task-config";

type Scope = "all" | "my-tasks" | "delegated" | "urgent" | "overdue";
type Lane = "all" | TaskStatus;
type LinkParams = { taskId?: string; assignedTo?: string; search?: string };

const PAGE_SIZE = 100;
const SEARCH_DELAY_MS = 300;

/**
 * The filters a dashboard link (/tasks?assignedTo=<user id or e-mail> or /tasks?search=…) opens the page with, or
 * null when the page was not opened by one. A link starts from the fresh page the website loads, so every other
 * filter, the lane and any earlier search are cleared. Only managers may look at someone else's tasks, so only they
 * move to the "All Academy Tasks" tab and get the assignee filter; for everyone else the server keeps the list to
 * their own.
 */
function filtersFromLink(params: Partial<LinkParams>, isAssigner: boolean): { scope: Scope; assignee: string; search: string } | null {
  if (!params.assignedTo && !params.search) return null;
  return {
    scope: isAssigner ? "all" : "my-tasks",
    assignee: isAssigner && params.assignedTo ? params.assignedTo : "all",
    search: params.search ?? "",
  };
}

const STATUS_FILTER_OPTIONS: Option<string>[] = [{ value: "all", label: "All Statuses" }, ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_CONFIG[s].label }))];
const PRIORITY_FILTER_OPTIONS: Option<string>[] = [{ value: "all", label: "All Priorities" }, ...[...PRIORITY_ORDER].reverse().map((p) => ({ value: p, label: PRIORITY_CONFIG[p].label }))];
const CATEGORY_OPTIONS: Option<string>[] = CATEGORIES.map((cat) => ({ value: cat.id, label: cat.label }));

/** Task & Operations Hub (website /tasks). Everyone sees their own tasks; managers also see, assign and delete everyone's. */
export default function TasksScreen() {
  const { c } = useTheme();
  const nav = useNav();
  const params = useRouteParams<LinkParams>();
  const { user } = useAuth();
  const isAssigner = canUserAssignTask(user?.role);
  const link = useMemo(() => filtersFromLink(params, isAssigner), [params, isAssigner]);

  // Opened by a dashboard link, the page starts with the link's filters, so the first load is already the
  // linked list (not the default "My Assigned Tasks" tab, loaded and then thrown away)
  const [scope, setScope] = useState<Scope>(link?.scope ?? "my-tasks");
  const [lane, setLane] = useState<Lane>("all");
  const [search, setSearch] = useState(link?.search ?? "");
  // The search sent to the server: the box's text once the person stops typing. A link or Reset changes both at
  // once, so the list is not loaded a second time with the old text while the delay runs out.
  const [q, setQ] = useState(() => (link?.search ?? "").trim());
  useEffect(() => {
    const next = search.trim();
    const timer = setTimeout(() => setQ(next), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [search]);
  const setSearchNow = useCallback((text: string) => {
    setSearch(text);
    setQ(text.trim());
  }, []);
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState(link?.assignee ?? "all");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<Task | null>(null);

  // A notification or a dashboard task row links to /tasks?taskId=…: open that task straight away. Every opening
  // of the link brings a fresh params object (Tasks is often a tab and stays mounted), so the same task's link
  // opens it again each time, while a plain re-render keeps the same object and opens nothing.
  const openedFromLink = useRef<object | null>(null);
  useEffect(() => {
    if (!params.taskId || openedFromLink.current === params) return;
    openedFromLink.current = params;
    nav.go("OpsTaskDetail", { id: params.taskId });
  }, [params, nav]);

  // The dashboard's task overview links to /tasks?assignedTo=… (one person's tasks) and to /tasks?search=…. A link
  // opened while the page is already showing applies once per opening (same fresh-object rule as above), so the
  // person can still change the filters afterwards. The params the page was opened with are already in the
  // starting state above, so they count as applied.
  const appliedLink = useRef<object | null>(params);
  useEffect(() => {
    if (!link || appliedLink.current === params) return;
    appliedLink.current = params;
    setScope(link.scope);
    setLane("all");
    setStatusFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
    setAssigneeFilter(link.assignee);
    setSearchNow(link.search);
    setPage(1);
  }, [link, params, setSearchNow]);

  // Any change of tab, search or filter starts again from the first page. The page is reset while this render runs
  // (React renders again at once, before any effect), so the request for the new choice already asks for page 1; an
  // effect would reset it only after the old page had been requested with the new choice.
  const pageFilters = JSON.stringify([scope, q, statusFilter, priorityFilter, categoryFilter, assigneeFilter]);
  const [pageFor, setPageFor] = useState(pageFilters);
  if (pageFor !== pageFilters) {
    setPageFor(pageFilters);
    setPage(1);
  }

  // Same query the website builds. Non-managers are always limited to their own tasks by the server; the
  // urgent / overdue tabs still narrow that list (the website forgot to send those for non-managers).
  const query = useMemo(() => {
    const p: Record<string, string | number> = { limit: PAGE_SIZE, page };
    if (scope === "my-tasks" || !isAssigner) p.scope = "my-tasks";
    else if (scope === "delegated") p.scope = "delegated";
    if (scope === "urgent") p.priority = "urgent";
    if (scope === "overdue") p.overdue = "true";
    if (statusFilter !== "all") p.status = statusFilter;
    if (priorityFilter !== "all" && scope !== "urgent") p.priority = priorityFilter;
    if (categoryFilter !== "all") p.category = categoryFilter;
    if (isAssigner && assigneeFilter !== "all") p.assignedTo = assigneeFilter;
    if (q) p.search = q;
    return p;
  }, [scope, isAssigner, statusFilter, priorityFilter, categoryFilter, assigneeFilter, q, page]);

  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<TasksReply>("/api/tasks", query);
  const usersFetch = useFetch<{ success: boolean; users: AssignableUser[] }>("/api/tasks/users", undefined, { enabled: isAssigner, refetchOnFocus: false });
  const users = useMemo(() => usersFetch.data?.users ?? [], [usersFetch.data]);
  const reloadUsers = usersFetch.reload;
  const retryUsers = usersFetch.retry;

  // After the first load, a tab, filter or page change keeps the previous tasks on screen until the new ones
  // arrive (or fail): those rows are dimmed so they are not read as the result of the new choice.
  const stale = !!data && (loading || !!error);

  const tasks = useMemo(() => data?.tasks ?? [], [data]);
  const stats = data?.stats;

  // Pull-to-refresh also reloads the team list, so a failed load of it can be fixed without leaving the screen
  const onRefresh = useCallback(() => {
    void refresh();
    if (isAssigner) void reloadUsers();
  }, [refresh, reloadUsers, isAssigner]);

  const laneCounts = useMemo(() => {
    const counts: Record<Lane, number> = { all: tasks.length, todo: 0, in_progress: 0, under_review: 0, completed: 0, cancelled: 0 };
    for (const task of tasks) if (counts[task.status] !== undefined) counts[task.status] += 1;
    return counts;
  }, [tasks]);

  const shown = useMemo(() => (lane === "all" ? tasks : tasks.filter((task) => task.status === lane)), [tasks, lane]);

  const assigneeOptions = useMemo<Option<string>[]>(() => {
    const list: Option<string>[] = [{ value: "all", label: "All Assignees" }, ...users.map((u) => ({ value: u._id, label: `${u.name} (${u.role})` }))];
    // A dashboard link can name the person by e-mail (or by someone missing from the team list): keep the
    // active filter visible instead of a blank box
    if (assigneeFilter !== "all" && !list.some((o) => o.value === assigneeFilter)) list.push({ value: assigneeFilter, label: assigneeFilter });
    return list;
  }, [users, assigneeFilter]);

  const filtersActive = statusFilter !== "all" || priorityFilter !== "all" || categoryFilter !== "all" || assigneeFilter !== "all" || !!search;
  const resetFilters = () => {
    setStatusFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
    setAssigneeFilter("all");
    setSearchNow("");
  };

  const openTask = useCallback((task: Task) => nav.go("OpsTaskDetail", { id: task._id }), [nav]);
  const openMenu = useCallback((task: Task) => setMenuFor(task), []);

  const moveTask = async (task: Task, status: TaskStatus) => {
    try {
      await api.patch<TaskReply>(`/api/tasks/${task._id}`, { status });
      setData((prev) => (prev ? { ...prev, tasks: prev.tasks.map((t) => (t._id === task._id ? { ...t, status } : t)) } : prev));
      toast.success(`Task moved to ${STATUS_CONFIG[status].label}`);
      void reload();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update status"));
    }
  };

  const deleteTask = async (task: Task) => {
    const ok = await confirmAsync({
      title: "Delete this task?",
      message: "This permanently removes the task, its checklist items and activity notes.",
      confirmText: "Yes, delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/tasks/${task._id}`);
      setData((prev) => (prev ? { ...prev, tasks: prev.tasks.filter((t) => t._id !== task._id) } : prev));
      toast.success("Task deleted successfully");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to delete task"));
    }
  };

  const menuActions: ActionItem[] = menuFor
    ? [
        { key: "open", label: "View details", icon: "maximize-2", description: "Checklist, comments and status", onPress: () => openTask(menuFor) },
        ...STATUS_ORDER.filter((s) => s !== menuFor.status).map<ActionItem>((s) => ({
          key: `move-${s}`,
          label: `Move to ${STATUS_CONFIG[s].label}`,
          icon: STATUS_CONFIG[s].icon,
          onPress: () => void moveTask(menuFor, s),
        })),
        { key: "delete", label: "Delete task", icon: "trash-2", destructive: true, hidden: !isAssigner, onPress: () => void deleteTask(menuFor) },
      ]
    : [];

  const scopeTabs = useMemo(() => {
    const list: { value: Scope; label: string; icon?: "user" | "zap" | "alert-triangle" | "send" | "layers"; count?: number }[] = [];
    if (isAssigner) list.push({ value: "all", label: "All Academy Tasks", icon: "layers", count: stats?.total ?? undefined });
    list.push({ value: "my-tasks", label: "My Assigned Tasks", icon: "user", count: stats?.myPending ? stats.myPending : undefined });
    if (isAssigner) list.push({ value: "delegated", label: "Assigned by Me", icon: "send" });
    list.push({ value: "urgent", label: "Urgent Tasks", icon: "zap" });
    list.push({ value: "overdue", label: "Overdue", icon: "alert-triangle", count: stats?.overdue ?? 0 });
    return list;
  }, [isAssigner, stats]);

  const header = <Tabs value={scope} onChange={setScope} options={scopeTabs} />;

  if (loading && !data) {
    return (
      <Screen header={header}>
        <SkeletonTiles count={6} />
        <SkeletonList count={4} lines={3} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen header={header}>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  const listHeader = (
    <View style={{ gap: 14, paddingBottom: 4 }}>
      <TileGrid>
        <StatTile label="Total Tasks" value={stats?.total ?? tasks.length} sub={isAssigner ? "All departments" : "Your tasks"} icon="file-text" gradient="blue" />
        <StatTile label="My Tasks" value={stats?.myPending ?? 0} sub="Assigned to you" icon="user" gradient="amber" onPress={() => setScope("my-tasks")} />
        <StatTile label="In Progress" value={stats?.inProgress ?? laneCounts.in_progress} sub="Being worked" icon="clock" gradient="sky" />
        <StatTile label="Review" value={stats?.underReview ?? laneCounts.under_review} sub="Pending approval" icon="alert-circle" gradient="violet" />
        <StatTile label="Completed" value={stats?.completed ?? laneCounts.completed} sub="Finished" icon="check-circle" gradient="emerald" />
        <StatTile label="Overdue" value={stats?.overdue ?? tasks.filter((t) => isOverdue(t)).length} sub="Immediate focus" icon="alert-triangle" gradient="rose" onPress={() => setScope("overdue")} />
      </TileGrid>

      <SearchBar value={search} onChangeText={setSearch} placeholder="Search by title, keyword or assignee" />
      <FilterRow>
        <Select compact value={categoryFilter} options={CATEGORY_OPTIONS} onChange={setCategoryFilter} title="Department" icon="briefcase" />
        <Select compact value={statusFilter} options={STATUS_FILTER_OPTIONS} onChange={setStatusFilter} title="Status" icon="activity" />
        <Select compact value={priorityFilter} options={PRIORITY_FILTER_OPTIONS} onChange={setPriorityFilter} title="Priority" icon="flag" />
        {isAssigner ? <Select compact value={assigneeFilter} options={assigneeOptions} onChange={setAssigneeFilter} title="Assignee" icon="user" searchable /> : null}
        {filtersActive ? <Button title="Reset" variant="ghost" size="sm" icon="rotate-ccw" onPress={resetFilters} /> : null}
      </FilterRow>

      {/* The website's board lanes: one lane at a time on a phone */}
      <FilterRow>
        <Chip label="All" selected={lane === "all"} count={laneCounts.all} onPress={() => setLane("all")} />
        {STATUS_ORDER.map((s) => (
          <Chip key={s} label={STATUS_CONFIG[s].label} icon={STATUS_CONFIG[s].icon} selected={lane === s} count={laneCounts[s]} onPress={() => setLane(s)} />
        ))}
      </FilterRow>

      {/* The Assignee filter and the new-task form both need the team list */}
      {isAssigner && usersFetch.error && !usersFetch.loading && users.length === 0 ? (
        <Banner tone="warning" title="Team members could not be loaded" message={usersFetch.error}>
          <Button title="Retry" icon="refresh-cw" variant="outline" size="sm" onPress={retryUsers} style={{ alignSelf: "flex-start" }} />
        </Banner>
      ) : null}

      {loading && data ? (
        <Row gap={8} justify="center" style={{ minHeight: 40 }} accessibilityLabel="Loading tasks">
          <ActivityIndicator size="small" color={c.primary} />
          <T variant="small" color="muted">
            Loading tasks…
          </T>
        </Row>
      ) : error && data ? (
        <View>
          <ErrorState compact title="Could not refresh" message={error} onRetry={retry} />
          <T variant="caption" color="faint" center>
            The dimmed tasks below are from the last successful load.
          </T>
        </View>
      ) : null}
    </View>
  );

  const emptyMessage =
    tasks.length > 0
      ? `No tasks in the ${STATUS_CONFIG[lane as TaskStatus]?.label ?? ""} lane.`
      : scope === "my-tasks"
        ? "You currently have no tasks assigned to you. Enjoy your day!"
        : "No tasks match your current filters or search keyword.";

  return (
    <>
      <Screen header={header} scroll={false} padded={false}>
        <FlatList
          data={shown}
          keyExtractor={(item) => item._id}
          renderItem={({ item }) => (
            <View style={stale ? { opacity: 0.45 } : undefined}>
              <TaskCard task={item} onOpen={openTask} onMenu={openMenu} showStatus={lane === "all"} />
            </View>
          )}
          extraData={stale}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            // An empty list from before a change still loading (or failed) is not this choice's result
            stale ? undefined : (
              <EmptyState
                icon="clipboard"
                title={tasks.length > 0 ? "Nothing in this lane" : "No tasks found"}
                message={emptyMessage}
                actionLabel={isAssigner && tasks.length === 0 ? "Create first task" : undefined}
                onAction={isAssigner && tasks.length === 0 ? () => setCreateOpen(true) : undefined}
              />
            )
          }
          ListFooterComponent={data && data.totalPages > 1 ? <Pagination page={page} totalPages={data.totalPages} total={data.total} onChange={setPage} style={{ marginTop: 4 }} /> : undefined}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: isAssigner ? 96 : 32 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        />
      </Screen>
      {isAssigner ? <Fab label="Assign task" onPress={() => setCreateOpen(true)} /> : null}
      <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.title} subtitle={menuFor ? `Now: ${STATUS_CONFIG[menuFor.status]?.label ?? menuFor.status}` : undefined} actions={menuActions} />
      {isAssigner ? (
        <CreateTaskSheet
          visible={createOpen}
          onClose={() => setCreateOpen(false)}
          users={users}
          usersLoading={usersFetch.loading}
          usersError={usersFetch.error}
          onRetryUsers={retryUsers}
          onCreated={() => void reload()}
        />
      ) : null}
    </>
  );
}

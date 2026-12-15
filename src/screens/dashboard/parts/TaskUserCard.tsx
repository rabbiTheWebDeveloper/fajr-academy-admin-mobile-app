import React, { useCallback, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { formatDate, titleCase } from "@/lib/format";
import { useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { radius, type Tone } from "@/theme/palette";
import type { TaskPreview, UserTaskStat } from "@/screens/dashboard/parts/types";
import { Avatar, Badge, Button, Icon, IconButton, Row, Sheet, T } from "@/ui";

const STATUS: Record<string, { label: string; tone: Tone }> = {
  todo: { label: "To Do", tone: "neutral" },
  in_progress: { label: "In Progress", tone: "primary" },
  under_review: { label: "Under Review", tone: "warning" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

const PRIORITY: Record<string, { label: string; tone: Tone }> = {
  urgent: { label: "Urgent", tone: "danger" },
  high: { label: "High", tone: "warning" },
  medium: { label: "Medium", tone: "primary" },
  low: { label: "Low", tone: "neutral" },
};

/** How many tasks a person's card lists before "See all" */
const PREVIEW_COUNT = 3;

function isOverdue(task: TaskPreview, now: number): boolean {
  return !!task.dueDate && new Date(task.dueDate).getTime() < now && task.status !== "completed" && task.status !== "cancelled";
}

/** The person's tasks on the website's Tasks page */
function tasksPathFor(user: UserTaskStat): string {
  return `/tasks?assignedTo=${encodeURIComponent(user.userId || user.email)}`;
}

interface TaskRowProps {
  task: TaskPreview;
  now: number;
  /** Runs before the row opens Tasks: the "See all" sheet closes itself so it is not left on top of the Tasks page */
  onNavigate?: () => void;
}

const TaskRow = React.memo(function TaskRow({ task, now, onNavigate }: TaskRowProps) {
  const { c } = useTheme();
  const nav = useNav();
  const status = STATUS[task.status] ?? STATUS.todo;
  const priority = PRIORITY[task.priority] ?? PRIORITY.medium;
  const overdue = isOverdue(task, now);
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
      <View style={{ flex: 1, gap: 6 }}>
        <T variant="smallStrong" numberOfLines={2}>
          {task.title}
        </T>
        <Row wrap gap={6}>
          <Badge label={status.label} tone={status.tone} />
          <Badge label={priority.label} tone={priority.tone} />
          {task.category ? <Badge label={titleCase(task.category)} tone="neutral" /> : null}
          {task.dueDate ? <Badge label={`${formatDate(task.dueDate, "dayMonth")}${overdue ? " (Overdue)" : ""}`} icon="calendar" tone={overdue ? "danger" : "neutral"} /> : null}
        </Row>
      </View>
      <IconButton
        icon="external-link"
        size={36}
        onPress={() => {
          onNavigate?.();
          // Tasks opens the task named by ?taskId= straight away (the link notifications use), so this lands on this
          // very task rather than on a title search that can match others or none
          nav.openPath(`/tasks?taskId=${encodeURIComponent(task._id)}`);
        }}
        accessibilityLabel={`Open "${task.title}" in Task Manager`}
      />
    </View>
  );
});

/** One team member with tasks: their counts and the tasks assigned to them */
export const TaskUserCard = React.memo(function TaskUserCard({ user, now }: { user: UserTaskStat; now: number }) {
  const { c } = useTheme();
  const nav = useNav();
  const [allOpen, setAllOpen] = useState(false);
  const closeAll = useCallback(() => setAllOpen(false), []);
  const overdue = user.overdue > 0;
  // As on the website: every task when the reply has them, else the active ones
  const tasks = user.tasks && user.tasks.length > 0 ? user.tasks : (user.activeTasks ?? []);

  return (
    <View style={{ gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: overdue ? c.danger : c.border, backgroundColor: overdue ? c.dangerSoft : c.surface }}>
      <Row align="flex-start" gap={10}>
        {/* Task assignees are office User / Staff accounts only (the website's getAssignableUsers), never teachers or
            students, so the female-photo rule does not apply: their photos show as on the website */}
        <Avatar uri={user.avatar || null} name={user.name} size={40} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {user.name}
          </T>
          {user.email ? (
            <T variant="caption" color="faint" numberOfLines={1}>
              {user.email}
            </T>
          ) : null}
          <Row gap={6} wrap>
            <Badge label={user.role || "Staff"} tone="neutral" />
            {user.department ? (
              <T variant="caption" color="faint">
                • {user.department}
              </T>
            ) : null}
          </Row>
        </View>
        <View style={{ alignItems: "flex-end", gap: 2 }}>
          <Badge label={`${user.total} ${user.total === 1 ? "Task" : "Tasks"}`} tone={overdue ? "danger" : "violet"} />
          {overdue ? (
            <T variant="caption" color="danger" weight="700">
              {user.overdue} Overdue
            </T>
          ) : null}
        </View>
      </Row>

      <Row justify="space-between">
        <Row gap={6}>
          <Icon name="clipboard" size={13} color={c.primary} />
          <T variant="smallStrong">Assigned Tasks ({tasks.length})</T>
        </Row>
        <Pressable onPress={() => nav.openPath(tasksPathFor(user))} hitSlop={8} accessibilityRole="link" style={{ minHeight: 40, justifyContent: "center" }}>
          <T variant="caption" color="primary" weight="700">
            Manage in Hub →
          </T>
        </Pressable>
      </Row>

      {tasks.length > 0 ? (
        <View style={{ gap: 8 }}>
          {tasks.slice(0, PREVIEW_COUNT).map((task) => (
            <TaskRow key={task._id} task={task} now={now} />
          ))}
          {tasks.length > PREVIEW_COUNT ? <Button title={`See all ${tasks.length} tasks`} variant="secondary" size="sm" block onPress={() => setAllOpen(true)} /> : null}
        </View>
      ) : (
        <T variant="small" color="faint" center style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
          No tasks recorded for this user.
        </T>
      )}

      <Row justify="space-between" gap={8} style={{ paddingTop: 2, borderTopWidth: 1, borderTopColor: c.border }}>
        <T variant="caption" color="faint">
          {user.completed} completed • {user.pending} active
        </T>
        <Pressable onPress={() => nav.openPath(tasksPathFor(user))} hitSlop={8} accessibilityRole="link" style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 4 }}>
          <T variant="caption" color="primary" weight="700">
            Open all in Tasks
          </T>
          <Icon name="external-link" size={12} color={c.primary} />
        </Pressable>
      </Row>

      {/* A long task list does not fit on the card, so the full list opens in a sheet */}
      <Sheet visible={allOpen} onClose={() => setAllOpen(false)} title={`${user.name} — Tasks`} subtitle={`${user.total} total · ${user.pending} active · ${user.completed} completed${overdue ? ` · ${user.overdue} overdue` : ""} · ${user.completionRate}% done`} scroll={false} full>
        <FlatList
          data={tasks}
          keyExtractor={(task) => task._id}
          contentContainerStyle={{ padding: 14, gap: 8 }}
          renderItem={({ item }) => <TaskRow task={item} now={now} onNavigate={closeAll} />}
          initialNumToRender={12}
        />
        <View style={{ paddingHorizontal: 14, paddingTop: 8 }}>
          <Button
            title="Manage in Tasks Hub"
            iconRight="arrow-right"
            block
            onPress={() => {
              closeAll();
              nav.openPath(tasksPathFor(user));
            }}
          />
        </View>
      </Sheet>
    </View>
  );
});

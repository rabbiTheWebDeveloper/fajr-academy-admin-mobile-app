import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, TextInput, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useAuth } from "@/auth/AuthContext";
import { copyText } from "@/lib/device";
import { formatDate, formatDateTime, titleCase } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useNav, useRouteParams, useSetTitle } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors } from "@/theme/palette";
import { Avatar, Badge, Banner, Button, Card, EmptyState, ErrorState, Icon, Row, Screen, SkeletonCard, SkeletonList, T, confirmAsync, toast, type ScrollViewRef } from "@/ui";

import { STATUS_CONFIG, STATUS_ORDER, canUserAssignTask, isOverdue, priorityConfig, statusConfig, subtaskProgress, type TaskComment, type TaskPerson, type TaskReply, type TaskStatus } from "@/screens/ops/tasks/task-config";

/** The website's task drawer as its own page: status, people, dates, brief, checklist and the discussion */
export default function TaskDetailScreen() {
  const { c } = useTheme();
  const nav = useNav();
  const setTitle = useSetTitle();
  const { id } = useRouteParams<{ id: string }>();
  const { user } = useAuth();
  const isAssigner = canUserAssignTask(user?.role);
  const scrollRef = useRef<ScrollViewRef>(null);

  const { data, loading, error, refreshing, refresh, reload, retry, setData } = useFetch<TaskReply>(id ? `/api/tasks/${id}` : null);
  const task = data?.task ?? null;

  const [statusBusy, setStatusBusy] = useState<TaskStatus | null>(null);
  const [subtaskBusy, setSubtaskBusy] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const taskTitle = task?.title;
  useEffect(() => {
    if (taskTitle) setTitle(taskTitle);
  }, [taskTitle, setTitle]);

  if (!id) {
    return (
      <Screen>
        <EmptyState icon="clipboard" title="No task chosen" message="Open a task from the task list." />
      </Screen>
    );
  }
  if (loading && !task) {
    return (
      <Screen>
        <SkeletonCard lines={3} />
        <SkeletonList count={3} />
      </Screen>
    );
  }
  if (error && !task) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }
  if (!task) return null;

  const priority = priorityConfig(task.priority);
  const current = statusConfig(task.status);
  const overdue = isOverdue(task);
  const { done, total } = subtaskProgress(task);
  const comments = task.comments || [];

  const changeStatus = async (status: TaskStatus) => {
    if (status === task.status || statusBusy) return;
    setStatusBusy(status);
    try {
      const reply = await api.patch<TaskReply>(`/api/tasks/${task._id}`, { status });
      setData(reply);
      toast.success(`Task moved to ${STATUS_CONFIG[status].label}`);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update status"));
    } finally {
      setStatusBusy(null);
    }
  };

  const toggleSubtask = async (subtaskId: string, isCompleted: boolean) => {
    if (subtaskBusy) return;
    setSubtaskBusy(subtaskId);
    try {
      const reply = await api.patch<TaskReply>(`/api/tasks/${task._id}/subtasks`, { subtaskId, isCompleted: !isCompleted });
      setData(reply);
    } catch (e) {
      toast.error(errorMessage(e, "Failed to toggle item"));
    } finally {
      setSubtaskBusy(null);
    }
  };

  const sendComment = async () => {
    const message = comment.trim();
    if (!message || sending) return;
    setSending(true);
    try {
      const reply = await api.post<TaskReply>(`/api/tasks/${task._id}/comments`, { message });
      setData(reply);
      setComment("");
      toast.success("Comment posted successfully");
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150);
    } catch (e) {
      toast.error(errorMessage(e, "Could not post comment"));
    } finally {
      setSending(false);
    }
  };

  const remove = async () => {
    const ok = await confirmAsync({
      title: "Delete this task?",
      message: "This permanently removes the task, its checklist items and activity notes.",
      confirmText: "Yes, delete",
      destructive: true,
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await api.delete(`/api/tasks/${task._id}`);
      toast.success("Task deleted successfully");
      nav.back();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to delete task"));
      setDeleting(false);
    }
  };

  const composer = (
    <Row gap={8} align="flex-end">
      <TextInput
        value={comment}
        onChangeText={setComment}
        multiline
        maxLength={2000}
        placeholder="Write a progress update or reply…"
        placeholderTextColor={c.placeholder}
        accessibilityLabel="Write a progress update or reply"
        style={{ flex: 1, minHeight: 46, maxHeight: 120, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.lg, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.inputBg, color: c.text, fontSize: 14, textAlignVertical: "center" }}
      />
      <Pressable
        onPress={() => void sendComment()}
        disabled={!comment.trim() || sending}
        accessibilityRole="button"
        accessibilityLabel="Send comment"
        style={{ width: 46, height: 46, borderRadius: radius.lg, alignItems: "center", justifyContent: "center", backgroundColor: c.primary, opacity: !comment.trim() || sending ? 0.4 : 1 }}
      >
        {sending ? <ActivityIndicator size="small" color="#ffffff" /> : <Icon name="send" size={19} color="#ffffff" />}
      </Pressable>
    </Row>
  );

  return (
    <Screen onRefresh={refresh} refreshing={refreshing} footer={composer} scrollRef={scrollRef}>
      <View style={{ gap: 10 }}>
        <Row gap={6} wrap>
          <Badge label={priority.label.toUpperCase()} tone={priority.tone} icon={task.priority === "urgent" ? "zap" : undefined} />
          <Badge label={titleCase(task.category)} tone="neutral" />
          <Badge label={current.label} tone={current.tone} icon={current.icon} />
        </Row>
        <T variant="h2" selectable>
          {task.title}
        </T>
      </View>

      {/* Status pipeline: what the website does by dragging between lanes */}
      <Card padding={14} style={{ gap: 10 }}>
        <Row justify="space-between">
          <T variant="label" color="faint">
            Update task status
          </T>
          <T variant="caption" color="muted">
            Current: {current.label}
          </T>
        </Row>
        {/* Two buttons a row: three a row left about 55 dp for the label at 360 px, cutting "In Progress" and
            "Under Review". The label may wrap to a second line at large font sizes rather than be cut. */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {STATUS_ORDER.map((s) => {
            const cfg = STATUS_CONFIG[s];
            const active = task.status === s;
            const tone = toneColors(c, cfg.tone);
            return (
              <Pressable
                key={s}
                onPress={() => void changeStatus(s)}
                disabled={!!statusBusy}
                accessibilityRole="button"
                accessibilityState={{ selected: active, busy: statusBusy === s }}
                style={{ flexGrow: 1, width: "40%", minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, borderWidth: active ? 2 : 1, borderColor: active ? tone.solid : c.border, backgroundColor: active ? tone.bg : c.surface }}
              >
                {statusBusy === s ? <ActivityIndicator size="small" color={tone.fg} /> : <Icon name={cfg.icon} size={14} color={active ? tone.fg : c.textMuted} />}
                <T variant="smallStrong" color={active ? tone.fg : "muted"} numberOfLines={2} center style={{ flexShrink: 1 }}>
                  {cfg.label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {task.emailNotificationSent ? (
        <Banner tone="success" icon="check-circle" title="Official email dispatched" message={`Sent to ${task.emailRecipient || task.assignedTo?.email}${task.emailSentAt ? ` · ${formatDateTime(task.emailSentAt)}` : ""}`} />
      ) : null}

      <Row gap={10} align="stretch">
        <PersonCard label="Assigned to" person={task.assignedTo} fallbackRole="Staff" />
        <PersonCard label="Delegated by" person={task.assignedBy} fallbackRole="Admin" />
      </Row>

      <Card padding={14}>
        <Row justify="space-between" align="flex-start" gap={10}>
          <View style={{ flex: 1 }}>
            <T variant="caption" color="faint">
              Due date
            </T>
            <T variant="bodyStrong" color={overdue ? "danger" : "text"}>
              {task.dueDate ? formatDate(task.dueDate, "medium") : "No due date"}
            </T>
            {overdue ? (
              <T variant="caption" color="danger" weight="700">
                Overdue
              </T>
            ) : null}
          </View>
          {task.estimatedHours ? (
            <View style={{ flex: 1 }}>
              <T variant="caption" color="faint">
                Est. hours
              </T>
              <T variant="bodyStrong">{task.estimatedHours} hrs</T>
            </View>
          ) : null}
          <View style={{ flex: 1, alignItems: "flex-end" }}>
            <T variant="caption" color="faint">
              Created
            </T>
            <T variant="bodyStrong" color="muted">
              {formatDate(task.createdAt, "medium")}
            </T>
          </View>
        </Row>
      </Card>

      {task.description ? (
        <View style={{ gap: 8 }}>
          <T variant="label" color="faint">
            Instructions & guidelines
          </T>
          <Card padding={14}>
            <T variant="body" selectable style={{ lineHeight: 21 }}>
              {task.description}
            </T>
          </Card>
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <T variant="label" color="faint">
          Checklist ({done}/{total})
        </T>
        {total === 0 ? (
          <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
            No checklist items defined.
          </T>
        ) : (
          task.subtasks.map((st, index) => {
            const busy = subtaskBusy === st._id;
            return (
              <Pressable
                key={st._id || index}
                onPress={st._id ? () => void toggleSubtask(st._id as string, st.isCompleted) : undefined}
                disabled={!!subtaskBusy}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: st.isCompleted, busy }}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: st.isCompleted ? c.success : c.border, backgroundColor: st.isCompleted ? c.successSoft : c.surface }}
              >
                {busy ? (
                  <ActivityIndicator size="small" color={c.primary} />
                ) : (
                  <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: st.isCompleted ? c.success : c.borderStrong, backgroundColor: st.isCompleted ? c.success : "transparent", alignItems: "center", justifyContent: "center" }}>
                    {st.isCompleted ? <Icon name="check" size={14} color="#ffffff" /> : null}
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <T variant="small" weight="600" color={st.isCompleted ? "success" : "text"} style={st.isCompleted ? { textDecorationLine: "line-through" } : undefined}>
                    {st.title}
                  </T>
                  {st.isCompleted && st.completedBy ? (
                    <T variant="caption" color="faint">
                      Done by {st.completedBy}
                      {st.completedAt ? ` · ${formatDateTime(st.completedAt)}` : ""}
                    </T>
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </View>

      <View style={{ gap: 10 }}>
        <T variant="label" color="faint">
          Progress notes & discussion ({comments.length})
        </T>
        {comments.length === 0 ? (
          <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
            No notes yet. Write the first update below.
          </T>
        ) : (
          comments.map((entry, index) => <CommentRow key={entry._id || index} entry={entry} />)
        )}
      </View>

      {isAssigner ? <Button title="Delete task" icon="trash-2" variant="dangerSoft" block loading={deleting} onPress={() => void remove()} /> : null}
    </Screen>
  );
}

function PersonCard({ label, person, fallbackRole }: { label: string; person?: TaskPerson; fallbackRole: string }) {
  return (
    <Card padding={12} style={{ flex: 1, gap: 8 }}>
      <T variant="label" color="faint">
        {label}
      </T>
      <Row gap={8}>
        <Avatar uri={person?.avatar || null} name={person?.name} size={34} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="smallStrong" numberOfLines={1}>
            {person?.name || "—"}
          </T>
          <T variant="caption" color="faint" numberOfLines={1}>
            {person?.role || fallbackRole}
          </T>
        </View>
      </Row>
      {person?.email ? (
        <Pressable onPress={() => void copyText(person.email, "Email copied")} accessibilityRole="button" accessibilityLabel={`Copy ${person.email}`} style={{ minHeight: 40, justifyContent: "center" }}>
          <Row gap={4}>
            <Icon name="copy" size={11} />
            <T variant="caption" color="primary" numberOfLines={1} style={{ flexShrink: 1 }}>
              {person.email}
            </T>
          </Row>
        </Pressable>
      ) : null}
    </Card>
  );
}

const CommentRow = React.memo(function CommentRow({ entry }: { entry: TaskComment }) {
  const { c } = useTheme();
  const automatic = entry.type && entry.type !== "comment";
  if (automatic) {
    return (
      <Row gap={8} align="flex-start" style={{ paddingHorizontal: 6 }}>
        <Icon name={entry.type === "status_change" ? "refresh-cw" : entry.type === "assignment_change" ? "user-check" : "info"} size={13} color={c.textFaint} style={{ marginTop: 2 }} />
        <T variant="caption" color="muted" style={{ flex: 1 }}>
          {entry.message}
          {"  "}
          <T variant="caption" color="faint">
            {entry.userName} · {formatDateTime(entry.createdAt, "")}
          </T>
        </T>
      </Row>
    );
  }
  return (
    <Card padding={12} style={{ gap: 6 }}>
      <Row justify="space-between" align="flex-start" gap={8}>
        <Row gap={8} style={{ flex: 1 }}>
          <Avatar uri={entry.userAvatar || null} name={entry.userName} size={28} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="smallStrong" numberOfLines={1}>
              {entry.userName}
            </T>
            <T variant="caption" color="faint" numberOfLines={1}>
              {entry.userRole || "User"}
            </T>
          </View>
        </Row>
        <T variant="caption" color="faint">
          {formatDateTime(entry.createdAt, "")}
        </T>
      </Row>
      <T variant="body" selectable style={{ lineHeight: 20 }}>
        {entry.message}
      </T>
    </Card>
  );
});

import React from "react";
import { View } from "react-native";

import { formatDate, titleCase } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Avatar, Badge, Card, Icon, IconButton, ProgressBar, Row, T } from "@/ui";

import { isOverdue, priorityConfig, statusConfig, subtaskProgress, type Task } from "@/screens/ops/tasks/task-config";

interface TaskCardProps {
  task: Task;
  onOpen: (task: Task) => void;
  onMenu: (task: Task) => void;
  /** Show the status badge (the "All" lane mixes statuses) */
  showStatus: boolean;
}

/** One task: the website's board card and list row in one */
export const TaskCard = React.memo(function TaskCard({ task, onOpen, onMenu, showStatus }: TaskCardProps) {
  const { c } = useTheme();
  const priority = priorityConfig(task.priority);
  const status = statusConfig(task.status);
  const overdue = isOverdue(task);
  const { done, total } = subtaskProgress(task);
  const commentCount = task.comments?.length || 0;

  return (
    <Card onPress={() => onOpen(task)} padding={14} style={{ gap: 10 }}>
      <Row justify="space-between" align="flex-start">
        <Row gap={6} wrap style={{ flex: 1 }}>
          <Badge label={priority.label.toUpperCase()} tone={priority.tone} icon={task.priority === "urgent" ? "zap" : undefined} />
          <Badge label={titleCase(task.category)} tone="neutral" />
          {showStatus ? <Badge label={status.label} tone={status.tone} icon={status.icon} /> : null}
        </Row>
        <IconButton icon="more-vertical" size={34} accessibilityLabel={`Actions for ${task.title}`} onPress={() => onMenu(task)} />
      </Row>

      <View style={{ gap: 3 }}>
        <T variant="bodyStrong" numberOfLines={2}>
          {task.title}
        </T>
        {task.description ? (
          <T variant="small" color="muted" numberOfLines={2}>
            {task.description}
          </T>
        ) : null}
      </View>

      {total > 0 ? (
        <View style={{ gap: 4 }}>
          <Row justify="space-between">
            <T variant="caption" color="faint">
              Checklist
            </T>
            <T variant="caption" weight="700">
              {done}/{total}
            </T>
          </Row>
          <ProgressBar value={done} max={total} tone="success" height={6} />
        </View>
      ) : null}

      <Row justify="space-between" style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: c.border }}>
        <Row gap={5} style={{ flex: 1 }}>
          <Icon name="calendar" size={13} color={overdue ? c.danger : c.textFaint} />
          <T variant="caption" color={overdue ? "danger" : "muted"} weight={overdue ? "700" : "500"} numberOfLines={1} style={{ flexShrink: 1 }}>
            {task.dueDate ? formatDate(task.dueDate, "medium") : "No due date"}
            {overdue ? " · Overdue" : ""}
          </T>
        </Row>
        <Row gap={10}>
          {commentCount > 0 ? (
            <Row gap={3}>
              <Icon name="message-square" size={12} color={c.textFaint} />
              <T variant="caption" color="faint">
                {commentCount}
              </T>
            </Row>
          ) : null}
          <Row gap={6} style={{ maxWidth: 150 }}>
            <Avatar uri={task.assignedTo?.avatar || null} name={task.assignedTo?.name} size={24} />
            <T variant="caption" color="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {task.assignedTo?.name || "Unassigned"}
            </T>
          </Row>
        </Row>
      </Row>
    </Card>
  );
});

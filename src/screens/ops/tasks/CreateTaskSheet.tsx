import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors } from "@/theme/palette";
import { Banner, Button, Checkbox, DateField, Icon, IconButton, Input, Row, Select, Sheet, T, toast, type Option } from "@/ui";

import { FORM_CATEGORIES, PRIORITY_CONFIG, PRIORITY_ORDER, type AssignableUser, type TaskPriority, type TaskReply } from "@/screens/ops/tasks/task-config";

interface CreateTaskSheetProps {
  visible: boolean;
  onClose: () => void;
  users: AssignableUser[];
  usersLoading: boolean;
  /** Why the team list could not be loaded, or "" */
  usersError: string;
  /** Load the team list again */
  onRetryUsers: () => void;
  onCreated: () => void;
}

/** The website's "Delegate New Task" modal */
export function CreateTaskSheet({ visible, onClose, users, usersLoading, usersError, onRetryUsers, onCreated }: CreateTaskSheetProps) {
  const { c } = useTheme();
  const [title, setTitle] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [category, setCategory] = useState("operations");
  const [dueDate, setDueDate] = useState("");
  const [hours, setHours] = useState("");
  const [description, setDescription] = useState("");
  const [subtaskInput, setSubtaskInput] = useState("");
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [sendEmail, setSendEmail] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);

  // A fresh form each time the sheet opens, as the website resets it after a successful create
  useEffect(() => {
    if (!visible) return;
    setTriedSubmit(false);
  }, [visible]);

  const reset = () => {
    setTitle("");
    setAssigneeId("");
    setPriority("medium");
    setCategory("operations");
    setDueDate("");
    setHours("");
    setDescription("");
    setSubtaskInput("");
    setSubtasks([]);
    setSendEmail(true);
    setTriedSubmit(false);
  };

  const userOptions = useMemo<Option<string>[]>(
    () =>
      users.map((u) => ({
        value: u._id,
        label: u.name,
        description: `${u.email} (${u.role || "Staff"}${u.department ? ` • ${u.department}` : ""})`,
      })),
    [users]
  );

  const addSubtask = () => {
    const text = subtaskInput.trim();
    if (!text) return;
    setSubtasks((prev) => [...prev, text]);
    setSubtaskInput("");
  };

  const submit = async () => {
    setTriedSubmit(true);
    if (!title.trim()) {
      toast.error("Please enter a task title");
      return;
    }
    if (!assigneeId) {
      toast.error("Please select a user to assign the task to");
      return;
    }
    const assignee = users.find((u) => u._id === assigneeId);
    if (!assignee) {
      toast.error("Invalid user selected");
      return;
    }
    const estimated = Number(hours.replace(",", "."));
    if (hours.trim() && (!Number.isFinite(estimated) || estimated < 0)) {
      toast.error("Estimated work hours must be a number of 0 or more");
      return;
    }

    setSubmitting(true);
    try {
      await api.post<TaskReply>("/api/tasks", {
        title: title.trim(),
        description: description.trim(),
        priority,
        category,
        assignedTo: {
          userId: assignee._id,
          name: assignee.name,
          email: assignee.email,
          role: assignee.role,
          department: assignee.department || "",
          avatar: assignee.avatar || "",
        },
        dueDate: dueDate || null,
        estimatedHours: hours.trim() ? estimated : 0,
        subtasks: subtasks.map((text) => ({ title: text })),
        sendEmail,
      });
      toast.success(sendEmail ? `Task assigned & notification email dispatched to ${assignee.name}!` : `Task created and assigned to ${assignee.name}!`);
      reset();
      onClose();
      onCreated();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to create task"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      full
      title="Delegate New Task"
      subtitle="Assign duties to team members with a deadline and an automatic email notification"
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" block style={{ flex: 1 }} onPress={onClose} />
          <Button title={submitting ? "Delegating…" : "Confirm & Assign"} icon="check-circle" block style={{ flex: 1.4 }} loading={submitting} onPress={() => void submit()} />
        </Row>
      }
    >
      <Input label="Task title" required value={title} onChangeText={setTitle} placeholder="e.g. Conduct Ramadan Sales Follow-up Campaign" error={triedSubmit && !title.trim() ? "Task title is required" : undefined} />

      {/* Without the team list nobody can be picked, so a failed load says so and offers another try */}
      {usersError && !usersLoading && users.length === 0 ? (
        <Banner tone="danger" title="Team members could not be loaded" message={usersError}>
          <Button title="Retry" icon="refresh-cw" variant="outline" size="sm" onPress={onRetryUsers} style={{ alignSelf: "flex-start" }} />
        </Banner>
      ) : null}

      <Select
        label="Assign to user / staff"
        required
        value={assigneeId || null}
        options={userOptions}
        onChange={setAssigneeId}
        placeholder={usersLoading && users.length === 0 ? "Loading team members…" : usersError && users.length === 0 ? "Team members could not be loaded" : "Select a team member…"}
        searchable
        icon="user"
        error={triedSubmit && !assigneeId ? "Choose who does this task" : undefined}
      />

      <View style={{ gap: 6 }}>
        <T variant="smallStrong" color="muted">
          Priority level
        </T>
        <Row gap={6}>
          {PRIORITY_ORDER.map((p) => {
            const active = priority === p;
            const tone = toneColors(c, PRIORITY_CONFIG[p].tone);
            return (
              <Pressable
                key={p}
                onPress={() => setPriority(p)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={{ flex: 1, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center", borderWidth: active ? 2 : 1, borderColor: active ? c.primary : c.border, backgroundColor: active ? tone.bg : c.surfaceAlt }}
              >
                <T variant="smallStrong" color={active ? tone.fg : "muted"}>
                  {PRIORITY_CONFIG[p].label}
                </T>
              </Pressable>
            );
          })}
        </Row>
      </View>

      <Select label="Department / category" value={category} options={FORM_CATEGORIES} onChange={setCategory} />

      {/* Full width each: half a row left the chosen date ("Wed, 25 Nov 2026") about 108 dp and cut the year */}
      <DateField label="Due date" value={dueDate} onChange={setDueDate} clearable placeholder="No due date" />
      <Input label="Est. work hours" value={hours} onChangeText={setHours} keyboardType="decimal-pad" placeholder="e.g. 4" />

      <Input label="Detailed instructions / brief" value={description} onChangeText={setDescription} multiline placeholder="Outline key deliverables, expectations, links, or guidelines…" />

      <View style={{ gap: 8 }}>
        <T variant="smallStrong" color="muted">
          Checklist / subtasks ({subtasks.length})
        </T>
        <Row gap={8} align="flex-start">
          <Input value={subtaskInput} onChangeText={setSubtaskInput} placeholder="Add a checklist item" onSubmitEditing={addSubtask} returnKeyType="done" blurOnSubmit={false} containerStyle={{ flex: 1 }} />
          <Button title="Add" variant="secondary" icon="plus" onPress={addSubtask} disabled={!subtaskInput.trim()} style={{ height: 46 }} />
        </Row>
        {subtasks.map((text, index) => (
          <Row key={`${index}-${text}`} gap={8} style={{ paddingLeft: 12, paddingRight: 2, minHeight: 42, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
            <Icon name="square" size={14} color={c.textFaint} />
            <T variant="small" numberOfLines={2} style={{ flex: 1 }}>
              {text}
            </T>
            <IconButton icon="x" size={34} accessibilityLabel={`Remove ${text}`} onPress={() => setSubtasks((prev) => prev.filter((_, i) => i !== index))} />
          </Row>
        ))}
      </View>

      <Banner tone="info" icon="mail" title="Dispatch an instant branded email to the assignee">
        <Checkbox checked={sendEmail} onChange={setSendEmail} label="Send the email" description="The assignee immediately receives an official Fajr Academy email with the full task details and a login link." />
      </Banner>
    </Sheet>
  );
}

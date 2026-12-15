import React, { useEffect, useState } from "react";

import { api, errorMessage } from "@/api/client";
import { academyDateKey, formatDate } from "@/lib/format";
import { successFeedback } from "@/lib/device";
import { AsyncSelect, Banner, Button, DateField, Input, Row, Sheet, T, toast, type Option } from "@/ui";

import type { AssignedStudent, AvailableStudent, StudentsReply } from "@/screens/teachers/parts/types";
import { TintBox } from "@/screens/teachers/parts/ui";

/** The student the assign form starts with (a re-assign from the history list) */
export interface AssignPreset {
  student: Pick<AssignedStudent, "_id" | "fullName" | "studentId">;
  note: string;
}

function toOption(s: AvailableStudent): Option {
  const parts = [`ID: ${s.studentId || "—"}`];
  if (s.phone) parts.push(s.phone);
  if (s.course?.title) parts.push(s.course.title);
  parts.push(s.currentTeacher ? `With ${s.currentTeacher.fullName}` : "Unassigned");
  return { value: s._id, label: s.fullName, description: parts.join(" · ") };
}

/** Assign a student to the teacher with a date and a note (POST /api/teachers/[id]/students) */
export function AssignStudentSheet({ visible, teacherId, teacherName, preset, onClose, onDone }: { visible: boolean; teacherId: string; teacherName: string; preset: AssignPreset | null; onClose: () => void; onDone: () => void }) {
  const [student, setStudent] = useState<Option | null>(null);
  const [date, setDate] = useState(academyDateKey());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setStudent(preset ? { value: preset.student._id, label: preset.student.fullName, description: `ID: ${preset.student.studentId || "—"}` } : null);
    setDate(academyDateKey());
    setNote(preset?.note ?? "");
    setError("");
  }, [visible, preset]);

  // Without a search the server lists the students who have no teacher; with one, any matching student (up to 50)
  const search = async (query: string) => {
    const reply = await api.get<StudentsReply>(`/api/teachers/${teacherId}/students`, { available: "true", search: query });
    return (reply.available ?? []).map(toOption);
  };

  const save = async () => {
    if (!student) {
      setError("Please select a student to assign.");
      return;
    }
    if (!date) {
      setError("Choose the assignment date.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const reply = await api.post<{ message?: string }>(`/api/teachers/${teacherId}/students`, { studentId: student.value, assignedAt: date, note });
      successFeedback();
      toast.success(reply.message || `Assigned ${student.label} successfully!`);
      onDone();
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Failed to assign student."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={saving ? () => undefined : onClose}
      title="Assign Student"
      subtitle={`To teacher: ${teacherName || "Selected Teacher"}`}
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={onClose} />
          <Button title={saving ? "Assigning..." : "Assign"} accessibilityLabel="Assign student" icon="plus" style={{ flex: 1 }} block loading={saving} disabled={!student} onPress={() => void save()} />
        </Row>
      }
    >
      {error ? <Banner tone="danger" message={error} /> : null}
      <AsyncSelect label="Select Student" required value={student} onChange={setStudent} search={search} searchPlaceholder="Search by student name, ID, phone..." title="Select Student" />
      {student ? (
        <T variant="small" color="primary">
          Selected: {student.label}
        </T>
      ) : null}
      <DateField label="Assignment Date" required hint="The date is recorded in the history" value={date} onChange={setDate} />
      <Input label="Assignment Note / Reason (Optional)" value={note} onChangeText={setNote} placeholder="e.g. Regular Tajweed batch, transferred from trial..." />
    </Sheet>
  );
}

/** Unassign a student with a date and a reason (POST /api/teachers/[id]/students/unassign) */
export function UnassignStudentSheet({ target, teacherId, onClose, onDone }: { target: AssignedStudent | null; teacherId: string; onClose: () => void; onDone: () => void }) {
  const [date, setDate] = useState(academyDateKey());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!target) return;
    setDate(academyDateKey());
    setNote("");
  }, [target]);

  const save = async () => {
    if (!target) return;
    if (!date) {
      toast.error("Choose the unassign date.");
      return;
    }
    setSaving(true);
    try {
      const reply = await api.post<{ message?: string }>(`/api/teachers/${teacherId}/students/unassign`, { studentId: target._id, unassignedAt: date, note });
      successFeedback();
      toast.success(reply.message || `Unassigned ${target.fullName} successfully!`);
      onDone();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to unassign student."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={!!target}
      onClose={saving ? () => undefined : onClose}
      title="Unassign Student"
      subtitle="Date and note will be logged to history"
      footer={
        <Row>
          <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block disabled={saving} onPress={onClose} />
          <Button title={saving ? "Unassigning..." : "Yes, Unassign"} icon="user-minus" variant="danger" style={{ flex: 1 }} block loading={saving} onPress={() => void save()} />
        </Row>
      }
    >
      {target ? (
        <TintBox tone="warning">
          <T variant="bodyStrong">{target.fullName}</T>
          <T variant="mono" color="muted">
            ID: {target.studentId || "No ID"}
          </T>
          {target.assignedAt ? (
            <T variant="caption" color="warning">
              Assigned since: {formatDate(target.assignedAt, "medium")}
            </T>
          ) : null}
        </TintBox>
      ) : null}
      <DateField label="Unassign Date" required value={date} onChange={setDate} />
      <Input label="Reason / Note (optional)" multiline value={note} onChangeText={setNote} placeholder="e.g. Completed syllabus, transferred, schedule conflict..." />
    </Sheet>
  );
}

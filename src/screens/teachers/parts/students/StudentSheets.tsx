import React, { useEffect, useRef, useState } from "react";

import { api, errorMessage } from "@/api/client";
import { academyDateKey, formatDate, shiftDateKey } from "@/lib/format";
import { successFeedback } from "@/lib/device";
import { AsyncSelect, Banner, Button, DateField, Input, Row, Sheet, T, toast, type Option } from "@/ui";

import type { AssignedStudent, AvailableStudent, StudentsReply } from "@/screens/teachers/parts/types";
import { TintBox } from "@/screens/teachers/parts/ui";

/** The student the assign form starts with (a re-assign from the history list) */
export interface AssignPreset {
  student: Pick<AssignedStudent, "_id" | "fullName" | "studentId">;
  note: string;
}

/** The academy day of a stored date, for a date field's limits; undefined when there is none */
function dayOf(value?: string | null): string | undefined {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? academyDateKey(date) : undefined;
}

function toOption(s: AvailableStudent): Option {
  const parts = [`ID: ${s.studentId || "—"}`];
  if (s.phone) parts.push(s.phone);
  if (s.course?.title) parts.push(s.course.title);
  // Already with this teacher: assigning again would only move the assign date, so it is not offered
  parts.push(s.isCurrentTeacherThis ? "Already assigned here" : s.currentTeacher ? `With ${s.currentTeacher.fullName}` : "Unassigned");
  return { value: s._id, label: s.fullName, description: parts.join(" · "), disabled: Boolean(s.isCurrentTeacherThis) };
}

/** Assign a student to the teacher with a date and a note (POST /api/teachers/[id]/students) */
export function AssignStudentSheet({ visible, teacherId, teacherName, preset, onClose, onDone }: { visible: boolean; teacherId: string; teacherName: string; preset: AssignPreset | null; onClose: () => void; onDone: () => void }) {
  const [student, setStudent] = useState<Option | null>(null);
  // The teacher each listed student is with now, for the hint under the date
  const currentTeachers = useRef(new Map<string, string>());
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
    for (const s of reply.available ?? []) {
      if (s.currentTeacher && !s.isCurrentTeacherThis) currentTeachers.current.set(s._id, s.currentTeacher.fullName);
      else currentTeachers.current.delete(s._id);
    }
    return (reply.available ?? []).map(toOption);
  };

  const here = teacherName || "this teacher";
  const movingFrom = student ? currentTeachers.current.get(student.value) : undefined;
  const dateHint = movingFrom
    ? `Moving from ${movingFrom}: from this date the classes count for ${here}; ${movingFrom}'s count stops the day before. The routine is copied over.`
    : `From this date the student's classes count for ${here}'s salary.`;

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
      <DateField label="Assignment Date" required hint={dateHint} value={date} max={academyDateKey()} onChange={setDate} />
      <Input label="Assignment Note / Reason (Optional)" value={note} onChangeText={setNote} placeholder="e.g. Regular Tajweed batch, transferred from trial..." />
    </Sheet>
  );
}

/** Unassign a student with a date and a reason (POST /api/teachers/[id]/students/unassign) */
export function UnassignStudentSheet({ target, teacherId, teacherName, onClose, onDone }: { target: AssignedStudent | null; teacherId: string; teacherName: string; onClose: () => void; onDone: () => void }) {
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
      <DateField
        label="Unassign Date"
        required
        value={date}
        min={dayOf(target?.assignedAt)}
        max={academyDateKey()}
        onChange={setDate}
        hint={
          date
            ? `${teacherName || "The teacher"}'s classes with this student count up to ${formatDate(shiftDateKey(date, -1), "medium")}, the day before. The routine is kept as inactive.`
            : "The teacher's classes count up to the day before this date."
        }
      />
      <Input label="Reason / Note (optional)" multiline value={note} onChangeText={setNote} placeholder="e.g. Completed syllabus, transferred, schedule conflict..." />
    </Sheet>
  );
}

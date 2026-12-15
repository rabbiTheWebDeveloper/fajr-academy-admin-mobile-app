import React, { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { DAY_NAMES, formatTime12 } from "@/lib/format";
import { Banner, Button, Checkbox, Col, DateField, Input, Row, Select, Sheet, T, TimeField, toast } from "@/ui";

import {
  ATTENDANCE_LABELS,
  CLASS_TYPE_LABELS,
  DAY_OPTIONS,
  STATUS_LABELS,
  computeEndTime,
  type ClassRow,
  type ClassStatus,
  type ClassType,
  type CourseRef,
  type StudentAttendance,
  type StudentRef,
  type TeacherRef,
} from "./types";

interface Props {
  visible: boolean;
  /** null = create a new class session */
  initial: ClassRow | null;
  teachers: TeacherRef[];
  courses: CourseRef[];
  students: StudentRef[];
  onClose: () => void;
  onSaved: (created: boolean) => void;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** An ISO time → { date "YYYY-MM-DD", time "HH:MM" } in the phone's local time (the website uses a datetime-local input) */
function splitLocal(value?: string | null): { date: string; time: string } {
  if (!value) return { date: "", time: "" };
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { date: "", time: "" };
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

function joinLocal(date: string, time: string): string | null {
  if (!date) return null;
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = (time || "00:00").split(":").map(Number);
  const at = new Date(y, m - 1, d, h || 0, mi || 0);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

const DURATIONS = [30, 45, 60, 75, 90, 120];

/** Create / edit a teacher class session, the website's ClassFormModal */
export function ClassFormSheet({ visible, initial, teachers, courses, students, onClose, onSaved }: Props) {
  const mode = initial ? "edit" : "create";
  const [teacherId, setTeacherId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [topic, setTopic] = useState("");
  const [classType, setClassType] = useState<ClassType>("regular");
  const [status, setStatus] = useState<ClassStatus>("scheduled");
  const [attendance, setAttendance] = useState<StudentAttendance>("not-marked");
  const [dayOfWeek, setDayOfWeek] = useState("saturday");
  const [startTime, setStartTime] = useState("18:00");
  const [duration, setDuration] = useState("45");
  const [actualDuration, setActualDuration] = useState("");
  const [startedDate, setStartedDate] = useState("");
  const [startedTime, setStartedTime] = useState("");
  const [endedDate, setEndedDate] = useState("");
  const [endedTime, setEndedTime] = useState("");
  const [meetLink, setMeetLink] = useState("");
  const [notes, setNotes] = useState("");
  const [onlyAssigned, setOnlyAssigned] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    const started = splitLocal(initial?.startedAt);
    const ended = splitLocal(initial?.endedAt);
    setTeacherId(initial?.teacher?._id || "");
    setStudentId(initial?.student?._id || "");
    setCourseId(initial?.course?._id || "");
    setTopic(initial?.topic || "");
    setClassType(initial?.classType || "regular");
    setStatus(initial?.status || "scheduled");
    setAttendance(initial?.studentAttendance || "not-marked");
    setDayOfWeek(initial?.dayOfWeek || DAY_NAMES[new Date().getDay()].toLowerCase());
    setStartTime(initial?.startTime || "18:00");
    setDuration(String(initial?.duration || 45));
    setActualDuration(initial?.actualDuration != null ? String(initial.actualDuration) : "");
    setStartedDate(started.date);
    setStartedTime(started.time);
    setEndedDate(ended.date);
    setEndedTime(ended.time);
    setMeetLink(initial?.meetLink || "");
    setNotes(initial?.notes || "");
    setOnlyAssigned(false);
    setError("");
  }, [visible, initial]);

  const endTime = useMemo(() => computeEndTime(startTime, Number(duration) || 45), [startTime, duration]);

  const studentOptions = useMemo(() => {
    let list = students;
    if (onlyAssigned && teacherId) list = list.filter((s) => String(s.teacherId || "") === teacherId);
    if (studentId && !list.some((s) => s._id === studentId)) {
      const current = students.find((s) => s._id === studentId) || (initial?.student?._id === studentId ? initial.student : null);
      if (current) list = [current, ...list];
    }
    if (teacherId) {
      list = [...list].sort((a, b) => {
        const aa = String(a.teacherId || "") === teacherId ? 0 : 1;
        const bb = String(b.teacherId || "") === teacherId ? 0 : 1;
        return aa - bb || a.fullName.localeCompare(b.fullName);
      });
    }
    return list.map((s) => ({
      value: s._id,
      label: `${s.fullName}${s.studentId ? ` (${s.studentId})` : ""}${teacherId && String(s.teacherId || "") === teacherId ? " ★" : ""}`,
    }));
  }, [students, onlyAssigned, teacherId, studentId, initial]);

  const teacherOptions = useMemo(() => {
    const list = [...teachers];
    if (initial?.teacher && !list.some((t) => t._id === initial.teacher?._id)) list.unshift(initial.teacher);
    return list.map((t) => ({ value: t._id, label: `${t.fullName}${t.teacherId ? ` (${t.teacherId})` : ""}` }));
  }, [teachers, initial]);

  const courseOptions = useMemo(() => {
    const list = [...courses];
    if (initial?.course && !list.some((co) => co._id === initial.course?._id)) list.unshift(initial.course);
    return list.map((co) => ({ value: co._id, label: co.title }));
  }, [courses, initial]);

  const pickStudent = (id: string) => {
    setStudentId(id);
    const chosen = students.find((s) => s._id === id);
    if (chosen && mode === "create") {
      if (chosen.course && !courseId) setCourseId(String(chosen.course));
      if (chosen.teacherId && !teacherId) setTeacherId(String(chosen.teacherId));
    }
  };

  const submit = async () => {
    setError("");
    if (!teacherId) return setError("Please select a teacher.");
    if (!studentId) return setError("Please select a student.");
    if (!courseId) return setError("Please select a course.");
    if (!/^\d{2}:\d{2}$/.test(startTime)) return setError("Please choose a valid start time.");
    const actual = actualDuration.trim();
    if (actual && !Number.isFinite(Number(actual))) return setError("Actual duration must be a number of minutes.");

    const startedAt = joinLocal(startedDate, startedTime);
    const endedAt = joinLocal(endedDate, endedTime);
    const payload = {
      teacherId,
      studentId,
      courseId,
      dayOfWeek,
      startTime,
      endTime: endTime || startTime,
      duration: Number(duration) || 45,
      actualDuration: actual === "" ? null : Number(actual),
      classType,
      status,
      studentAttendance: attendance,
      topic: topic.trim() || "Class Session",
      meetLink: meetLink.trim() || null,
      notes: notes.trim(),
      startedAt: startedAt ?? (status === "scheduled" ? null : undefined),
      endedAt: endedAt ?? (status !== "completed" ? null : undefined),
    };
    setSaving(true);
    try {
      if (initial) await api.patch(`/api/admin/teachers/classes/${initial._id}`, payload);
      else await api.post("/api/admin/teachers/classes", payload);
      toast.success(initial ? "Class session updated." : "Class session created.");
      onSaved(!initial);
    } catch (e) {
      setError(errorMessage(e, "Failed to save class session."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      full
      title={initial ? `Edit Class · ${initial.classId}` : "Create Class Session"}
      subtitle={initial ? "Update teacher, student, schedule, status, or attendance" : "Schedule or record a teacher class session"}
      footer={
        <Row gap={10}>
          <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button title={initial ? "Save changes" : "Create class"} icon="save" loading={saving} onPress={() => void submit()} style={{ flex: 1 }} />
        </Row>
      }
    >
      <Col gap={12}>
        {error ? <Banner tone="danger" message={error} /> : null}
        <Select<string> label="Teacher" required searchable value={teacherId || null} onChange={setTeacherId} options={teacherOptions} placeholder="Select teacher" />
        <Select<string> label="Student" required searchable value={studentId || null} onChange={pickStudent} options={studentOptions} placeholder="Select student" hint={teacherId ? "★ = assigned to the chosen teacher" : undefined} />
        {teacherId ? <Checkbox checked={onlyAssigned} onChange={setOnlyAssigned} label="Only this teacher's students" /> : null}
        <Select<string> label="Course" required searchable value={courseId || null} onChange={setCourseId} options={courseOptions} placeholder="Select course" />
        <Input label="Topic" value={topic} onChangeText={setTopic} placeholder="Class Session" />
        <Row gap={10} align="flex-start">
          <View style={{ flex: 1 }}>
            <Select<ClassType> label="Class type" value={classType} onChange={setClassType} options={(Object.keys(CLASS_TYPE_LABELS) as ClassType[]).map((v) => ({ value: v, label: CLASS_TYPE_LABELS[v] }))} />
          </View>
          <View style={{ flex: 1 }}>
            <Select<string> label="Day" value={dayOfWeek} onChange={setDayOfWeek} options={DAY_OPTIONS} />
          </View>
        </Row>
        <Row gap={10} align="flex-start">
          <View style={{ flex: 1 }}>
            <TimeField label="Start time" required value={startTime} onChange={setStartTime} />
          </View>
          <View style={{ flex: 1 }}>
            <Select<string> label="Duration" value={duration} onChange={setDuration} options={Array.from(new Set([...DURATIONS.map(String), duration])).map((v) => ({ value: v, label: `${v} min` }))} />
          </View>
        </Row>
        <T variant="caption" color="muted">
          Ends at {endTime ? formatTime12(endTime) : "—"}
        </T>
        <Row gap={10} align="flex-start">
          <View style={{ flex: 1 }}>
            <Select<ClassStatus> label="Status" value={status} onChange={setStatus} options={(Object.keys(STATUS_LABELS) as ClassStatus[]).map((v) => ({ value: v, label: STATUS_LABELS[v] }))} />
          </View>
          <View style={{ flex: 1 }}>
            <Select<StudentAttendance> label="Attendance" value={attendance} onChange={setAttendance} options={(Object.keys(ATTENDANCE_LABELS) as StudentAttendance[]).map((v) => ({ value: v, label: ATTENDANCE_LABELS[v] }))} />
          </View>
        </Row>
        <Input label="Actual duration (min)" value={actualDuration} onChangeText={setActualDuration} keyboardType="number-pad" placeholder="Optional" />
        <Row gap={10} align="flex-start">
          <View style={{ flex: 1 }}>
            <DateField label="Started on" value={startedDate} onChange={setStartedDate} clearable />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label="Started at" value={startedTime} onChange={setStartedTime} minuteStep={1} />
          </View>
        </Row>
        <Row gap={10} align="flex-start">
          <View style={{ flex: 1 }}>
            <DateField label="Ended on" value={endedDate} onChange={setEndedDate} clearable />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label="Ended at" value={endedTime} onChange={setEndedTime} minuteStep={1} />
          </View>
        </Row>
        <Input label="Meeting link" value={meetLink} onChangeText={setMeetLink} autoCapitalize="none" keyboardType="url" placeholder="https://meet.google.com/…" />
        <Input label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Optional notes" />
      </Col>
    </Sheet>
  );
}

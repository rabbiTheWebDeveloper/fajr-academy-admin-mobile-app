import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View, type ViewStyle } from "react-native";

import { api, errorMessage } from "@/api/client";
import { successFeedback } from "@/lib/device";
import { formatTime12, titleCase } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Banner, Button, Icon, IconButton, Input, LoadingView, Row, Select, Sheet, T, TimeField, toast } from "@/ui";
import { courseOptions, teacherOptions } from "@/screens/students/parts/StudentFormFields";
import { idOf, type CourseLite, type SaveReply, type Student, type TeacherLite } from "@/screens/students/parts/shared";

/** Mirrors the schedule helpers of the website's students page (SCHEDULE_DURATION_OPTIONS, calcScheduleEndTime) */
const DURATIONS = [
  { label: "15 mins", value: 15 },
  { label: "30 mins", value: 30 },
  { label: "45 mins (Standard)", value: 45 },
  { label: "60 mins (1 hr)", value: 60 },
  { label: "90 mins (1.5 hrs)", value: 90 },
  { label: "120 mins (2 hrs)", value: 120 },
];

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

// Start time and duration sit side by side only when each has room for its whole text ("Choose a time",
// "45 mins (Standard)"); on a narrow phone (360 px) the row wraps and each takes the full width instead of being cut off.
const START_BOX: ViewStyle = { flexGrow: 1, flexBasis: 165 };
const DURATION_BOX: ViewStyle = { flexGrow: 1, flexBasis: 195 };

function calcEnd(start: string, durMins = 45): string {
  if (!start) return "";
  const [h, m] = start.split(":").map(Number);
  if (Number.isNaN(h)) return "";
  const total = (h || 0) * 60 + (m || 0) + Number(durMins || 45);
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

interface DayTime {
  day: string;
  startTime: string;
  endTime: string;
  duration: number;
}

interface ScheduleForm {
  teacherId: string;
  courseId: string;
  weekly_days: string;
  weekly_days_list: string[];
  startTime: string;
  endTime: string;
  duration: number;
  dayTimes: DayTime[];
}

interface ScheduleRecord {
  teacher?: { _id: string } | string | null;
  course?: { _id: string } | string | null;
  weekly_days?: number;
  weekly_days_list?: string[];
  startTime?: string;
  endTime?: string;
  duration?: number;
  day_times?: { day?: string; startTime?: string; endTime?: string; duration?: number }[];
}

interface Props {
  student: Student;
  teachers: TeacherLite[];
  courses: CourseLite[];
  onClose: () => void;
  onSaved: () => void;
}

function studentCourseId(student: Student, courses: CourseLite[]): string {
  const course = student.course;
  if (!course) return "";
  if (typeof course === "object") return course._id || "";
  const found = courses.find((c) => c._id === course || c.title === course);
  return found ? found._id : course;
}

/** "Manage Student Schedule" (website ScheduleStudentModal): GET and POST /api/schedules */
export function ScheduleSheet({ student, teachers, courses, onClose, onSaved }: Props) {
  const { c } = useTheme();
  const [form, setForm] = useState<ScheduleForm>(() => ({
    teacherId: idOf(student.teacherId),
    courseId: studentCourseId(student, courses),
    weekly_days: "3",
    weekly_days_list: [],
    startTime: "",
    endTime: "",
    duration: 45,
    dayTimes: [],
  }));
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // The course list only helps match the student's course; arriving late must not reload the form over the person's edits
  const coursesRef = useRef(courses);
  coursesRef.current = courses;

  // Fill the form from the student's saved schedule, keeping the student's teacher and course when there is none
  useEffect(() => {
    let alive = true;
    const courses = coursesRef.current;
    api
      .get<{ success?: boolean; schedule?: ScheduleRecord | null }>("/api/schedules", { studentId: student._id })
      .catch(() => null)
      .then((reply) => {
        if (!alive) return;
        let teacherId = idOf(student.teacherId);
        let courseId = "";
        let days = "3";
        let list: string[] = [];
        let start = "";
        let end = "";
        let duration = 45;
        let dayTimes: DayTime[] = [];
        const sch = reply?.success ? reply.schedule : null;
        if (sch) {
          teacherId = idOf(sch.teacher) || teacherId;
          courseId = idOf(sch.course);
          days = sch.weekly_days ? String(sch.weekly_days) : "3";
          list = (sch.weekly_days_list || []).map((d) => String(d).toLowerCase().trim());
          start = sch.startTime || "";
          duration = Number(sch.duration) || 45;
          end = sch.endTime || (start ? calcEnd(start, duration) : "");
          const existing = sch.day_times || [];
          dayTimes = list.map((d) => {
            const found = existing.find((dt) => String(dt.day).toLowerCase().trim() === d);
            const dStart = found?.startTime || start;
            const dDur = Number(found?.duration) || duration;
            return { day: d, startTime: dStart, endTime: found?.endTime || (dStart ? calcEnd(dStart, dDur) : ""), duration: dDur };
          });
        }
        if (!courseId && student.course) {
          const value = typeof student.course === "object" ? student.course._id : student.course;
          const matched = courses.find((co) => co.title === value || co._id === value);
          if (matched) courseId = matched._id;
          else if (typeof value === "string" && value.length === 24) courseId = value;
        }
        setForm((prev) => ({
          ...prev,
          teacherId: teacherId || prev.teacherId,
          courseId: courseId || prev.courseId,
          weekly_days: days,
          weekly_days_list: list.length > 0 ? list : prev.weekly_days_list,
          startTime: start,
          endTime: end,
          duration,
          dayTimes,
        }));
      })
      .finally(() => {
        if (alive) setFetching(false);
      });
    return () => {
      alive = false;
    };
  }, [student]);

  const teacherChoices = useMemo(() => teacherOptions(teachers).filter((o) => o.value !== ""), [teachers]);
  const courseChoices = useMemo(() => courseOptions(courses), [courses]);
  const durationChoices = useMemo(() => DURATIONS.map((d) => ({ value: d.value, label: d.label })), []);
  const shortDurations = useMemo(() => DURATIONS.map((d) => ({ value: d.value, label: `${d.value}m` })), []);

  const setDefaultStart = (newStart: string) =>
    setForm((prev) => {
      const dur = prev.duration || 45;
      return {
        ...prev,
        startTime: newStart,
        endTime: calcEnd(newStart, dur),
        dayTimes: prev.weekly_days_list.map((day) => {
          const existing = prev.dayTimes.find((dt) => dt.day.toLowerCase().trim() === day);
          const dDur = existing?.duration || dur;
          return { day, startTime: newStart, duration: dDur, endTime: newStart ? calcEnd(newStart, dDur) : "" };
        }),
      };
    });

  const setDefaultDuration = (newDur: number) =>
    setForm((prev) => ({
      ...prev,
      duration: newDur,
      endTime: calcEnd(prev.startTime || "", newDur),
      dayTimes: prev.dayTimes.map((dt) => ({ ...dt, duration: newDur, endTime: calcEnd(dt.startTime || prev.startTime || "", newDur) })),
    }));

  const applyDefaultToAll = () => {
    if (!form.startTime) return;
    const end = calcEnd(form.startTime, form.duration);
    setForm((prev) => ({ ...prev, dayTimes: prev.weekly_days_list.map((d) => ({ day: d.toLowerCase().trim(), startTime: prev.startTime, duration: prev.duration, endTime: end })) }));
  };

  const toggleDay = (day: string) =>
    setForm((prev) => {
      const on = prev.weekly_days_list.includes(day);
      const list = on ? prev.weekly_days_list.filter((d) => d !== day) : [...prev.weekly_days_list, day];
      const dayTimes = on
        ? prev.dayTimes.filter((dt) => dt.day !== day)
        : [...prev.dayTimes, { day, startTime: prev.startTime || "", duration: prev.duration || 45, endTime: prev.endTime || (prev.startTime ? calcEnd(prev.startTime, prev.duration || 45) : "") }];
      return { ...prev, weekly_days_list: list, weekly_days: list.length > 0 ? String(list.length) : prev.weekly_days, dayTimes };
    });

  const setDayTime = (day: string, field: "startTime" | "duration", value: string | number) =>
    setForm((prev) => ({
      ...prev,
      dayTimes: prev.dayTimes.map((dt) => {
        if (dt.day.toLowerCase().trim() !== day) return dt;
        const start = field === "startTime" ? String(value) : dt.startTime;
        const dur = field === "duration" ? Number(value) : dt.duration || prev.duration || 45;
        return { ...dt, [field]: field === "duration" ? Number(value) : value, endTime: calcEnd(start, dur) };
      }),
    }));

  const copyToAll = (sourceDay: string) => {
    const source = form.dayTimes.find((dt) => dt.day.toLowerCase().trim() === sourceDay);
    if (!source) return;
    setForm((prev) => ({ ...prev, dayTimes: prev.weekly_days_list.map((d) => ({ day: d.toLowerCase().trim(), startTime: source.startTime, duration: source.duration, endTime: source.endTime })) }));
    toast.info(`${titleCase(sourceDay)}'s time copied to all days`);
  };

  const submit = async () => {
    if (saving) return;
    if (!form.teacherId || !form.courseId) {
      setError("Teacher and Course are required.");
      return;
    }
    // The website's box is a number input with min 1 and max 7, which the browser enforces before saving
    const weeklyDays = form.weekly_days.trim();
    if (weeklyDays && (Number(weeklyDays) < 1 || Number(weeklyDays) > 7)) {
      setError("Weekly days must be between 1 and 7.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const reply = await api.post<SaveReply>("/api/schedules", {
        studentId: student._id,
        teacherId: form.teacherId,
        courseId: form.courseId,
        weekly_days: Number(form.weekly_days) || form.weekly_days_list.length || 0,
        weekly_days_list: form.weekly_days_list,
        startTime: form.startTime,
        endTime: form.endTime || (form.startTime ? calcEnd(form.startTime, form.duration) : ""),
        duration: form.duration,
        day_times: form.dayTimes,
      });
      if (!reply.success) {
        setError(reply.message || "Failed to save the schedule.");
        setSaving(false);
        return;
      }
      successFeedback();
      toast.success("Schedule saved");
      onSaved();
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Network error. Please try again."));
      setSaving(false);
    }
  };

  const count = form.weekly_days_list.length;

  return (
    <Sheet
      visible
      full
      onClose={onClose}
      title="Manage Student Schedule"
      subtitle={`${student.fullName || ""}${student.studentId ? ` (${student.studentId})` : ""}`}
      footer={
        <>
          {/* Pinned next to Save, so a refusal shows even when the person pressed Save from far down the day list */}
          {error ? <Banner tone="danger" message={error} onClose={() => setError("")} /> : null}
          <Row>
            <Button title="Cancel" variant="secondary" style={{ flex: 1 }} block onPress={onClose} disabled={saving} />
            <Button title={saving ? "Saving Schedule..." : "Save Schedule"} icon="calendar" style={{ flex: 1.4 }} block loading={saving} disabled={fetching} onPress={() => void submit()} />
          </Row>
        </>
      }
    >
      {fetching ? <LoadingView label="Loading schedule..." style={{ paddingVertical: 16 }} /> : null}

      <Select label="Assigned Teacher" required value={form.teacherId || null} options={teacherChoices} onChange={(teacherId) => setForm((p) => ({ ...p, teacherId }))} placeholder="Select Teacher" searchable />
      <Select label="Assigned Course" required value={form.courseId || null} options={courseChoices} onChange={(courseId) => setForm((p) => ({ ...p, courseId }))} placeholder="Select Course" searchable />

      <Row justify="space-between" style={{ marginTop: 6 }}>
        <Row gap={8} style={{ flex: 1 }}>
          <Icon name="calendar" size={17} color={c.violet} />
          <T variant="title">Class Schedule</T>
          <T variant="small" color="faint">
            (optional)
          </T>
        </Row>
        {count > 0 ? <Badge label={`${count} ${count === 1 ? "day" : "days"} selected`} tone="violet" /> : null}
      </Row>

      <Input
        label="Weekly Days"
        hint="1 to 7"
        value={form.weekly_days}
        onChangeText={(text) => setForm((p) => ({ ...p, weekly_days: text.replace(/[^\d]/g, "").slice(0, 1) }))}
        placeholder="e.g. 3"
        keyboardType="number-pad"
      />
      <Row align="flex-start" wrap>
        <TimeField label="Default Start Time" value={form.startTime} onChange={setDefaultStart} containerStyle={START_BOX} />
        <Select label="Class Duration" value={form.duration} options={durationChoices} onChange={setDefaultDuration} containerStyle={DURATION_BOX} />
      </Row>

      {form.startTime ? (
        <View style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt, gap: 6 }}>
          <Row gap={6} wrap>
            <Icon name="clock" size={14} color={c.violet} />
            <T variant="small" color="muted">
              Default Session:
            </T>
            <T variant="smallStrong">
              {formatTime12(form.startTime)} → {formatTime12(form.endTime || calcEnd(form.startTime, form.duration))}
            </T>
            <T variant="small" color="muted">
              ({form.duration} mins)
            </T>
          </Row>
          {count > 1 ? <Button title="Apply to All" icon="zap" variant="ghost" size="sm" onPress={applyDefaultToAll} /> : null}
        </View>
      ) : null}

      <T variant="smallStrong" color="muted">
        Select Class Days
      </T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {DAYS.map((day) => {
          const on = form.weekly_days_list.includes(day);
          return (
            <Pressable
              key={day}
              onPress={() => toggleDay(day)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={{ paddingHorizontal: 14, height: 40, borderRadius: radius.md, justifyContent: "center", backgroundColor: on ? c.violet : c.surface, borderWidth: 1, borderColor: on ? c.violet : c.border }}
            >
              <Text style={{ color: on ? "#ffffff" : c.textMuted, fontSize: 13, fontWeight: "700" }}>{titleCase(day)}</Text>
            </Pressable>
          );
        })}
      </View>

      {count > 0 ? (
        <View style={{ gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border }}>
          <Row gap={6}>
            <Icon name="star" size={14} color={c.warning} />
            <T variant="smallStrong">Day-wise Class Time & Duration</T>
          </Row>
          <T variant="caption" color="faint">
            Adjust specific times per day if needed
          </T>
          {form.weekly_days_list.map((day) => {
            const dt = form.dayTimes.find((item) => item.day.toLowerCase() === day.toLowerCase()) || {
              day,
              startTime: form.startTime || "",
              duration: form.duration || 45,
              endTime: form.endTime || (form.startTime ? calcEnd(form.startTime, form.duration) : ""),
            };
            return (
              <View key={day} style={{ gap: 8, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt }}>
                <Row justify="space-between">
                  <T variant="bodyStrong">{titleCase(day)}</T>
                  <Row gap={4}>
                    <T variant="mono" color="violet">
                      {dt.startTime ? formatTime12(dt.startTime) : "--:--"} → {dt.startTime ? formatTime12(dt.endTime || calcEnd(dt.startTime, dt.duration || 45)) : "--:--"}
                    </T>
                    {count > 1 ? <IconButton icon="copy" size={34} accessibilityLabel={`Copy ${day}'s time to all selected days`} onPress={() => copyToAll(day)} /> : null}
                  </Row>
                </Row>
                <Row align="flex-start">
                  <TimeField value={dt.startTime} onChange={(t) => setDayTime(day, "startTime", t)} containerStyle={{ flex: 1.4 }} />
                  <Select value={dt.duration || form.duration || 45} options={shortDurations} onChange={(d) => setDayTime(day, "duration", d)} title={`${titleCase(day)} duration`} containerStyle={{ flex: 1 }} />
                </Row>
              </View>
            );
          })}
        </View>
      ) : null}
    </Sheet>
  );
}

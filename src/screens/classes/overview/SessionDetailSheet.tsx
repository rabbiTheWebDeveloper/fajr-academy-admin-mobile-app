import React, { useRef } from "react";
import { View } from "react-native";

import { copyText } from "@/lib/device";
import { formatDate, formatDateTime } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Button, InfoGrid, Row, Sheet, T } from "@/ui";

import { CourseThumb, MeetActions, PersonRow } from "@/screens/classes/overview/people";
import { timeRange } from "@/screens/classes/overview/SessionCards";
import { attendanceLook, capitalize, classTypeLook, levelTone, sessionTeacher, statusLook, type ClassSession } from "@/screens/classes/overview/types";

/**
 * Everything the server sent about one class session, in full: the phone's answer to the website's table
 * columns and hover tooltips (long topics and notes are cut short on the cards).
 */
export function SessionDetailSheet({ session, onClose }: { session: ClassSession | null; onClose: () => void }) {
  const { c } = useTheme();
  // Keep the last class on show while the sheet slides away
  const last = useRef<ClassSession | null>(session);
  if (session) last.current = session;
  const cls = last.current;

  if (!cls) return null;

  const status = statusLook(cls.status);
  const attendance = attendanceLook(cls.studentAttendance);
  const type = classTypeLook(cls.classType);
  const teacher = sessionTeacher(cls);
  const live = cls.status === "in-progress";

  return (
    <Sheet visible={!!session} onClose={onClose} title={cls.course?.title || "Class Session"} subtitle={cls.classId || undefined} full footer={<Button title="Close" variant="secondary" block onPress={onClose} />}>
      <Row gap={12} align="flex-start">
        <CourseThumb uri={cls.course?.thumbnail} tone={live ? "warning" : "primary"} size={48} />
        <View style={{ flex: 1, gap: 6 }}>
          <Row gap={6} wrap>
            <Badge label={live ? "Live Now" : status.label} tone={status.tone} icon={live ? "radio" : status.icon} />
            <Badge label={attendance.label} tone={attendance.tone} icon={attendance.icon} />
          </Row>
          <Row gap={6} wrap>
            <Badge label={type.label} tone={type.tone} />
            {cls.course?.level ? <Badge label={capitalize(cls.course.level)} tone={levelTone(cls.course.level)} /> : null}
          </Row>
        </View>
      </Row>

      <InfoGrid
        items={[
          { label: "Time", value: timeRange(cls) },
          { label: "Day", value: capitalize(cls.dayOfWeek) },
          { label: "Scheduled duration", value: `${cls.duration || 45} min` },
          { label: "Actual duration", value: cls.actualDuration ? `${cls.actualDuration} min` : undefined },
          { label: "Date", value: cls.createdAt ? formatDate(cls.createdAt, "weekday") : undefined },
          { label: "Started", value: cls.startedAt ? formatDateTime(cls.startedAt) : undefined },
          { label: "Course ID", value: cls.course?.courseId, mono: true },
        ]}
      />

      {cls.classId ? <Button title={`Copy class ID ${cls.classId}`} icon="copy" variant="outline" size="sm" onPress={() => void copyText(cls.classId ?? "", "Class ID copied")} /> : null}

      {teacher ? <PersonRow role="Teacher" name={teacher.fullName} code={teacher.teacherId} avatar={teacher.avatar} phone={teacher.phone} tone="primary" fallbackName="Unknown Teacher" full /> : null}
      <PersonRow role="Student" name={cls.student?.fullName} code={cls.student?.studentId} avatar={cls.student?.avatar} phone={cls.student?.phone} tone="violet" fallbackName="Unknown Student" full />

      {cls.topic ? (
        <View style={{ gap: 4 }}>
          <T variant="label" color="faint">
            Topic
          </T>
          <T variant="body" selectable>
            {cls.topic}
          </T>
        </View>
      ) : null}

      {cls.notes ? (
        <View style={{ gap: 4, padding: 12, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
          <T variant="label" color="faint">
            Notes
          </T>
          <T variant="body" color="muted" selectable style={{ fontStyle: "italic" }}>
            {cls.notes}
          </T>
        </View>
      ) : null}

      <MeetActions cls={cls} joinLabel={live ? "Join Live Class" : "Join Class"} emptyText="No meeting link recorded" variant={live ? "gold" : "primary"} />
    </Sheet>
  );
}

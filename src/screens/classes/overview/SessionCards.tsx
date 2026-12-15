import React from "react";
import { Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { copyText, openExternal } from "@/lib/device";
import { formatDate, formatTime12 } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { gradients, radius, toneColors } from "@/theme/palette";
import { Badge, Icon, IconButton, ProgressBar, Row, T } from "@/ui";

import { CourseThumb, MeetActions, PersonRow } from "@/screens/classes/overview/people";
import {
  GLASS,
  attendanceLook,
  capitalize,
  classTypeLook,
  countdownTone,
  elapsedSeconds,
  formatElapsedSeconds,
  getCountdownInfo,
  levelTone,
  sessionTeacher,
  statusLook,
  type ClassSession,
} from "@/screens/classes/overview/types";

type OpenSession = (cls: ClassSession) => void;

/** "10:00 AM – 10:45 AM" */
export function timeRange(cls: ClassSession): string {
  const start = formatTime12(cls.startTime);
  const end = formatTime12(cls.endTime);
  if (!start && !end) return "—";
  return `${start} – ${end}`;
}

/* ───────────────────────── Ticking parts (kept small so only they redraw each second) ───────────────────────── */

/** The running clock of a live class: "12m 05s" */
function ElapsedText({ cls }: { cls: ClassSession }) {
  const now = useNow(1000);
  return <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "800", fontFamily: "monospace" }}>{formatElapsedSeconds(elapsedSeconds(cls, now.getTime()))}</Text>;
}

/** Elapsed minutes against the planned length of a live class, turning red once it runs over */
function LiveProgress({ cls }: { cls: ClassSession }) {
  const { c } = useTheme();
  const now = useNow(1000);
  const elapsed = elapsedSeconds(cls, now.getTime());
  const duration = cls.duration || 45;
  const target = duration * 60;
  const percent = Math.min(100, Math.round((elapsed / target) * 100));
  const overtime = elapsed > target;

  return (
    <View style={{ gap: 6, padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
      <Row justify="space-between">
        <T variant="small" color="muted">
          Session progress
        </T>
        <T variant="mono">
          {Math.floor(elapsed / 60)} / {duration} mins ({percent}%)
        </T>
      </Row>
      <ProgressBar value={percent} tone={overtime ? "danger" : "warning"} />
      {overtime ? (
        <Row gap={4}>
          <Icon name="alert-circle" size={12} color={c.dangerText} />
          <T variant="caption" color="danger">
            +{Math.floor((elapsed - target) / 60)}m past scheduled duration
          </T>
        </Row>
      ) : null}
    </View>
  );
}

/** The coloured strip on top of a scheduled class: how long until (or since) its start time */
function CountdownStrip({ cls }: { cls: ClassSession }) {
  const { c } = useTheme();
  const now = useNow(15000);
  const info = getCountdownInfo(cls.startTime, now);
  const colors = toneColors(c, countdownTone(info));
  return (
    <Row gap={6} style={{ paddingHorizontal: 14, paddingVertical: 9, backgroundColor: colors.bg }}>
      <Icon name={info.isNow ? "play-circle" : info.isSoon ? "zap" : "clock"} size={14} color={colors.fg} />
      <T variant="smallStrong" color={colors.fg} numberOfLines={1} style={{ flex: 1 }}>
        {info.label}
      </T>
    </Row>
  );
}

/* ───────────────────────── Shared bits ───────────────────────── */

/** The class ID in monospace; tap to copy */
export function ClassIdPill({ classId }: { classId: string }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => void copyText(classId, "Class ID copied")} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Class ID ${classId}. Tap to copy`}>
      <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
        <Text style={{ color: c.textMuted, fontSize: 10.5, fontWeight: "700", fontFamily: "monospace" }}>{classId}</Text>
      </View>
    </Pressable>
  );
}

/**
 * The class ID on a line of its own in the card body. On the website it sits in the coloured bar on top of the
 * card, but at 19 monospace characters it does not fit there beside the status label and timer on a phone.
 */
function ClassIdLine({ classId }: { classId?: string }) {
  if (!classId) return null;
  return (
    <Row gap={8}>
      <T variant="caption" color="faint">
        Class ID
      </T>
      <ClassIdPill classId={classId} />
    </Row>
  );
}

/** Course picture, title, level and class type, with one status badge on the right */
function CourseHeader({ cls, right, thumbTone }: { cls: ClassSession; right: React.ReactNode; thumbTone: "primary" | "warning" }) {
  const type = classTypeLook(cls.classType);
  return (
    <Row gap={10} align="flex-start">
      <CourseThumb uri={cls.course?.thumbnail} tone={thumbTone} />
      <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
        <T variant="bodyStrong" numberOfLines={2}>
          {cls.course?.title || "Class Session"}
        </T>
        <Row gap={6} wrap>
          {cls.course?.level ? <Badge label={capitalize(cls.course.level)} tone={levelTone(cls.course.level)} /> : null}
          <Badge label={type.label} tone={type.tone} />
        </Row>
      </View>
      {right}
    </Row>
  );
}

function People({ cls }: { cls: ClassSession }) {
  const teacher = sessionTeacher(cls);
  return (
    <View style={{ gap: 8 }}>
      <PersonRow role="Teacher" name={teacher?.fullName} code={teacher?.teacherId} avatar={teacher?.avatar} phone={teacher?.phone} tone="primary" fallbackName="Unknown Teacher" />
      <PersonRow role="Student" name={cls.student?.fullName} code={cls.student?.studentId} avatar={cls.student?.avatar} phone={cls.student?.phone} tone="violet" fallbackName="Unknown Student" />
    </View>
  );
}

function TopicLine({ topic }: { topic?: string }) {
  const { c } = useTheme();
  if (!topic) return null;
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: radius.sm, backgroundColor: c.surfaceAlt }}>
      <T variant="small" color="muted" numberOfLines={2}>
        <T variant="smallStrong">Topic: </T>
        {topic}
      </T>
    </View>
  );
}

/* ───────────────────────── Cards ───────────────────────── */

/** A class that is running now: live clock, progress against its planned length, people, and the join button */
export const LiveClassCard = React.memo(function LiveClassCard({ cls, onOpen }: { cls: ClassSession; onOpen: OpenSession }) {
  const { c } = useTheme();
  const attendance = attendanceLook(cls.studentAttendance);

  return (
    <Pressable
      onPress={() => onOpen(cls)}
      accessibilityRole="button"
      accessibilityLabel={`Live class ${cls.course?.title || ""}. Tap for details`}
      style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: `${c.warning}66`, overflow: "hidden" }}
    >
      <LinearGradient colors={[gradients.amber[0], gradients.amber[1]]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingHorizontal: 14, paddingVertical: 9 }}>
        <Row gap={7} style={{ flex: 1 }}>
          <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: "#ffffff" }} />
          <Text numberOfLines={1} style={{ flexShrink: 1, color: "#ffffff", fontSize: 11, fontWeight: "800", letterSpacing: 0.6 }}>
            CLASS IN-PROGRESS
          </Text>
        </Row>
        <Row gap={5} style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: GLASS }}>
          <Icon name="watch" size={12} color="#ffffff" />
          <ElapsedText cls={cls} />
        </Row>
      </LinearGradient>

      <View style={{ padding: 14, gap: 12 }}>
        <CourseHeader cls={cls} thumbTone="warning" right={<Badge label={attendance.label} tone={attendance.tone} icon={attendance.icon} />} />
        <ClassIdLine classId={cls.classId} />
        <LiveProgress cls={cls} />
        <People cls={cls} />
        <Row justify="space-between">
          <Row gap={5}>
            <Icon name="clock" size={13} color={c.textFaint} />
            <T variant="small" color="muted">
              {timeRange(cls)}
            </T>
          </Row>
          <T variant="smallStrong" color="muted">
            {capitalize(cls.dayOfWeek)}
          </T>
        </Row>
        <TopicLine topic={cls.topic} />
        <MeetActions cls={cls} joinLabel="Join Live Class" emptyText="No meeting link recorded" variant="gold" />
      </View>
    </Pressable>
  );
});

/** A class waiting to start: countdown to its start time, slot, people, and the meeting link */
export const ScheduledClassCard = React.memo(function ScheduledClassCard({ cls, onOpen }: { cls: ClassSession; onOpen: OpenSession }) {
  const { c } = useTheme();

  return (
    <Pressable
      onPress={() => onOpen(cls)}
      accessibilityRole="button"
      accessibilityLabel={`Scheduled class ${cls.course?.title || ""}. Tap for details`}
      style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}
    >
      <CountdownStrip cls={cls} />

      <View style={{ padding: 14, gap: 12 }}>
        <CourseHeader cls={cls} thumbTone="primary" right={<Badge label="Scheduled" tone="primary" icon="clock" />} />
        <ClassIdLine classId={cls.classId} />
        <Row justify="space-between" style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.surfaceAlt }}>
          <Row gap={6}>
            <Icon name="clock" size={14} color={c.primary} />
            <T variant="smallStrong">{timeRange(cls)}</T>
          </Row>
          <T variant="small" color="muted">
            Duration: {cls.duration || 45} mins
          </T>
        </Row>
        <People cls={cls} />
        <Row justify="space-between">
          <Row gap={5}>
            <Icon name="calendar" size={13} color={c.textFaint} />
            <T variant="smallStrong" color="muted">
              {capitalize(cls.dayOfWeek)}
            </T>
          </Row>
          {cls.createdAt ? (
            <T variant="caption" color="faint">
              Date: {formatDate(cls.createdAt)}
            </T>
          ) : null}
        </Row>
        <TopicLine topic={cls.topic} />
        <MeetActions cls={cls} joinLabel="Join Meeting" emptyText="Meeting link will be ready prior to class" />
      </View>
    </Pressable>
  );
});

/**
 * The compact (table) view of a live or scheduled class: one tight row per class with its number, ID, people,
 * course, slot and status. Tap for the full details and the contact actions.
 */
export const CompactSessionRow = React.memo(function CompactSessionRow({ cls, index, onOpen }: { cls: ClassSession; index: number; onOpen: OpenSession }) {
  const { c } = useTheme();
  const status = statusLook(cls.status);
  const teacher = sessionTeacher(cls);
  const link = cls.meetLink;

  return (
    <Pressable
      onPress={() => onOpen(cls)}
      android_ripple={{ color: c.border }}
      accessibilityRole="button"
      accessibilityLabel={`Class ${cls.classId || index + 1}. Tap for details`}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.border }}
    >
      <T variant="smallStrong" color="faint" style={{ width: 22, textAlign: "center" }}>
        {index + 1}
      </T>
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Row gap={6} justify="space-between">
          <T variant="mono" color="muted" numberOfLines={1} style={{ flex: 1 }}>
            {cls.classId || "—"}
          </T>
          {cls.status === "in-progress" ? <Badge label="Live Now" tone="warning" icon="radio" /> : <Badge label={status.label} tone={status.tone} icon={status.icon} />}
        </Row>
        <T variant="smallStrong" numberOfLines={1}>
          {teacher?.fullName || "—"}
          <T variant="small" color="faint">
            {"  with  "}
          </T>
          {cls.student?.fullName || "—"}
        </T>
        <T variant="caption" color="muted" numberOfLines={1}>
          {cls.course?.title || "—"}
          {cls.course?.level ? ` (${capitalize(cls.course.level)})` : ""}
        </T>
        <T variant="caption" color="faint" numberOfLines={1}>
          {timeRange(cls)} · {capitalize(cls.dayOfWeek)}
        </T>
      </View>
      {link ? <IconButton icon="video" size={40} color={c.primaryText} background={c.primarySoft} accessibilityLabel="Join the meeting" onPress={() => void openExternal(link)} /> : null}
    </Pressable>
  );
});

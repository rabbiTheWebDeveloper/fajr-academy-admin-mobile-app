import React from "react";
import { Pressable, Text, View } from "react-native";

import { openExternal } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Avatar, Badge, Divider, Icon, ProgressBar, Row, T, type IconName } from "@/ui";

import { MiniStatGrid } from "@/screens/classes/parts";
import { ContactButtons, CourseThumb } from "@/screens/classes/overview/people";
import { timeRange } from "@/screens/classes/overview/SessionCards";
import { attendanceLook, avatarUri, capitalize, levelTone, statusLook, type ClassSession, type TeacherRow, type ViewMode } from "@/screens/classes/overview/types";

/** "Done: 12" style pill on a teacher card */
function StatPill({ icon, label, value, tone }: { icon: IconName; label: string; value: number; tone: Tone }) {
  const { c } = useTheme();
  const colors = toneColors(c, tone);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 5, borderRadius: radius.md, backgroundColor: colors.bg }}>
      <Icon name={icon} size={12} color={colors.fg} />
      <T variant="caption" color="muted">
        {label}
      </T>
      <T variant="smallStrong" weight="800" color={colors.fg}>
        {value}
      </T>
    </View>
  );
}

/** Gold, silver and bronze for the first three places; grey after that */
function RankBadge({ rank }: { rank: number }) {
  const { c } = useTheme();
  const look =
    rank === 1 ? { bg: c.gold, fg: c.navy } : rank === 2 ? { bg: c.borderStrong, fg: c.text } : rank === 3 ? { bg: c.warning, fg: "#ffffff" } : { bg: c.surfaceAlt, fg: c.textMuted };
  return (
    <View style={{ minWidth: 32, height: 32, paddingHorizontal: 4, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: look.bg }}>
      <Text style={{ color: look.fg, fontSize: 11.5, fontWeight: "800" }}>#{rank}</Text>
    </View>
  );
}

interface TeacherCardProps {
  teacher: TeacherRow;
  rank: number;
  expanded: boolean;
  viewMode: ViewMode;
  onToggle: (teacherId: string) => void;
}

/**
 * One teacher in the ranking: who they are, the period's class counts and, when opened, the month's breakdown
 * and career totals. The teacher's class sessions follow as their own rows underneath.
 */
export const TeacherCard = React.memo(function TeacherCard({ teacher, rank, expanded, viewMode, onToggle }: TeacherCardProps) {
  const { c } = useTheme();
  const month = viewMode === "month";

  const monthlyTotal = teacher.monthlyTotal || 0;
  const monthlyCompleted = teacher.monthlyCompleted || 0;
  const monthlyRemaining = teacher.monthlyRemaining !== undefined ? teacher.monthlyRemaining : Math.max(0, monthlyTotal - monthlyCompleted);
  const monthlyScheduled = teacher.monthlyScheduled || 0;
  const monthlyInProgress = teacher.monthlyInProgress || 0;
  const monthlyPresent = teacher.monthlyPresent || 0;
  const monthlyAbsent = teacher.monthlyAbsent || 0;
  const monthlyCompletedRate = monthlyTotal > 0 ? Math.round((monthlyCompleted / monthlyTotal) * 100) : 0;
  const monthlyAttTotal = monthlyPresent + monthlyAbsent;
  const monthlyAttRate = monthlyAttTotal > 0 ? Math.round((monthlyPresent / monthlyAttTotal) * 100) : 0;

  const todayTotal = teacher.todayTotal || 0;
  const todayCompleted = teacher.todayCompleted || 0;
  const todayRemaining = teacher.todayRemaining !== undefined ? teacher.todayRemaining : Math.max(0, todayTotal - todayCompleted);
  const todayScheduled = teacher.todayScheduled || 0;
  const todayInProgress = teacher.todayInProgress || 0;

  const liveCount = month ? monthlyInProgress : todayInProgress;

  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: expanded ? c.primary : c.border, overflow: "hidden" }}>
      <Pressable
        onPress={() => onToggle(teacher._id)}
        android_ripple={{ color: c.border }}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${teacher.fullName || "Teacher"}, rank ${rank}. Tap to ${expanded ? "hide" : "show"} class sessions`}
        style={{ padding: 14, gap: 12 }}
      >
        <Row gap={10}>
          <RankBadge rank={rank} />
          <View>
            <Avatar uri={avatarUri(teacher.avatar)} name={teacher.fullName} size={44} />
            <View style={{ position: "absolute", right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.surface, backgroundColor: teacher.status === "active" ? c.success : c.textFaint }} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T variant="bodyStrong" numberOfLines={1}>
              {teacher.fullName || "—"}
            </T>
            <T variant="caption" color="muted" numberOfLines={1}>
              {teacher.designation || "Instructor"}
            </T>
            <T variant="caption" color="faint" numberOfLines={1} style={{ fontFamily: "monospace" }}>
              {teacher.teacherId || "—"}
              {teacher.phone ? ` · ${teacher.phone}` : ""}
            </T>
          </View>
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={20} color={c.textFaint} />
        </Row>

        <Row gap={6} wrap>
          <StatPill icon="book-open" label={month ? "Month total" : "Today total"} value={month ? monthlyTotal : todayTotal} tone="primary" />
          <StatPill icon="check-square" label="Done" value={month ? monthlyCompleted : todayCompleted} tone="success" />
          <StatPill icon="loader" label="Remaining" value={month ? monthlyRemaining : todayRemaining} tone="danger" />
          <StatPill icon="clock" label="Scheduled" value={month ? monthlyScheduled : todayScheduled} tone="violet" />
          {liveCount > 0 ? <StatPill icon="play" label="Live" value={liveCount} tone="warning" /> : null}
        </Row>

        <Row gap={12}>
          <View style={{ flex: 1, gap: 4 }}>
            <Row justify="space-between">
              <T variant="caption" color="muted">
                Month progress
              </T>
              <T variant="caption" weight="800">
                {monthlyCompletedRate}%
              </T>
            </Row>
            <ProgressBar value={monthlyCompletedRate} tone="success" height={6} />
          </View>
          <ContactButtons phone={teacher.phone} name={teacher.fullName} />
        </Row>
      </Pressable>

      {expanded ? (
        <View style={{ borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surfaceAlt, padding: 14, gap: 12 }}>
          <Row justify="space-between">
            <T variant="label" color="faint">
              This month
            </T>
            <Badge label={`Attendance rate ${monthlyAttRate}%`} tone="success" />
          </Row>
          <MiniStatGrid
            items={[
              { label: "Total", value: monthlyTotal },
              { label: "Completed", value: monthlyCompleted, tone: "success" },
              { label: "Remaining", value: monthlyRemaining, tone: "danger" },
              { label: "Scheduled", value: monthlyScheduled, tone: "violet" },
              { label: "In progress", value: monthlyInProgress, tone: "warning" },
              { label: "Present", value: monthlyPresent, tone: "success" },
              { label: "Absent", value: monthlyAbsent, tone: "danger" },
            ]}
          />
          <Divider />
          <Row justify="space-between">
            <Row gap={6}>
              <Icon name="bar-chart-2" size={14} color={c.primary} />
              <T variant="label" color="faint">
                All-time career stats
              </T>
            </Row>
            <T variant="caption" color="faint" style={{ fontFamily: "monospace" }}>
              ID: {teacher.teacherId || "—"}
            </T>
          </Row>
          <MiniStatGrid
            columns={3}
            items={[
              { label: "Total", value: teacher.totalClasses ?? 0 },
              { label: "Completed", value: teacher.completedCount ?? 0, tone: "success" },
              { label: "Scheduled", value: teacher.scheduledCount ?? 0, tone: "violet" },
              { label: "In progress", value: teacher.inProgressCount ?? 0, tone: "warning" },
              { label: "Present", value: teacher.presentCount ?? 0, tone: "success" },
              { label: "Absent", value: teacher.absentCount ?? 0, tone: "danger" },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
});

/** One class session of an opened teacher: student, course, slot, status, attendance and topic */
export const TeacherSessionRow = React.memo(function TeacherSessionRow({ cls, rank, onOpen }: { cls: ClassSession; rank: number; onOpen: (cls: ClassSession) => void }) {
  const { c } = useTheme();
  const status = statusLook(cls.status);
  const attendance = attendanceLook(cls.studentAttendance);
  const link = cls.meetLink;

  return (
    <Pressable
      onPress={() => onOpen(cls)}
      android_ripple={{ color: c.border }}
      accessibilityRole="button"
      accessibilityLabel={`Class ${rank} with ${cls.student?.fullName || "student"}. Tap for details`}
      style={{ marginLeft: 14, padding: 12, gap: 8, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, borderLeftWidth: 3, borderLeftColor: toneColors(c, status.tone).solid }}
    >
      <Row gap={10}>
        <T variant="caption" color="faint" weight="800" style={{ width: 26 }}>
          #{rank}
        </T>
        <Avatar uri={avatarUri(cls.student?.avatar)} name={cls.student?.fullName || "?"} size={32} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="smallStrong" numberOfLines={1}>
            {cls.student?.fullName || "—"}
          </T>
          <T variant="caption" color="faint" numberOfLines={1}>
            {cls.student?.studentId || "—"}
          </T>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <T variant="smallStrong">{timeRange(cls)}</T>
          <T variant="caption" color="faint">
            {cls.actualDuration ? `${cls.actualDuration} min (actual)` : `${cls.duration ?? 45} min (scheduled)`}
          </T>
        </View>
      </Row>

      <Row gap={8}>
        <CourseThumb uri={cls.course?.thumbnail} size={28} />
        <T variant="small" numberOfLines={1} style={{ flex: 1 }}>
          {cls.course?.title || "—"}
        </T>
        {cls.course?.level ? <Badge label={capitalize(cls.course.level)} tone={levelTone(cls.course.level)} /> : null}
      </Row>

      <Row gap={6} wrap>
        <Badge label={status.label} tone={status.tone} icon={status.icon} />
        <Badge label={attendance.label} tone={attendance.tone} icon={attendance.icon} />
        {link ? (
          <Pressable onPress={() => void openExternal(link)} hitSlop={10} accessibilityRole="link" accessibilityLabel="Join class" style={{ flexDirection: "row", alignItems: "center", gap: 4, marginLeft: "auto", paddingVertical: 4, paddingHorizontal: 4 }}>
            <Icon name="video" size={13} color={c.primaryText} />
            <T variant="smallStrong" color="primary">
              Join Class
            </T>
          </Pressable>
        ) : null}
      </Row>

      {cls.topic ? (
        <T variant="small" numberOfLines={1}>
          {cls.topic}
        </T>
      ) : null}
      {cls.notes ? (
        <T variant="caption" color="muted" numberOfLines={2} style={{ fontStyle: "italic" }}>
          {cls.notes}
        </T>
      ) : null}
    </Pressable>
  );
});

/** Shown under an opened teacher who has no class in the period */
export function TeacherNoSessions({ teacher }: { teacher: TeacherRow }) {
  const { c } = useTheme();
  return (
    <View style={{ marginLeft: 14, paddingVertical: 22, paddingHorizontal: 16, alignItems: "center", gap: 4, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: 1, borderColor: c.border }}>
      <Icon name="calendar" size={26} color={c.textFaint} />
      <T variant="smallStrong" center>
        No class sessions found for this period
      </T>
      <T variant="caption" color="faint" center>
        All-time classes conducted: {teacher.totalClasses ?? 0}
      </T>
    </View>
  );
}

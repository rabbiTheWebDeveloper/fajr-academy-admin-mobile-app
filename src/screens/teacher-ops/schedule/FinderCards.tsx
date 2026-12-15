import React, { memo } from "react";
import { Pressable, Text, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Badge, Icon, Row, T } from "@/ui";
import { DAY_LABELS, formatDuration, type DayKey } from "@/screens/teacher-ops/lib/time-utils";
import { CopyId, PhoneActions, Tag } from "@/screens/teacher-ops/schedule/parts";
import type { BusyTeacher, FreeTeacher } from "@/screens/teacher-ops/schedule/types";

function ViewScheduleLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 36 }}>
      <Text style={{ color: c.primaryText, fontSize: 12.5, fontWeight: "800" }}>{label}</Text>
      <Icon name="arrow-right" size={13} color={c.primaryText} />
    </Pressable>
  );
}

function Line({ icon, color, children }: { icon: React.ComponentProps<typeof Icon>["name"]; color: string; children: React.ReactNode }) {
  return (
    <Row gap={7} align="flex-start">
      <Icon name={icon} size={13} color={color} style={{ marginTop: 3 }} />
      <View style={{ flex: 1 }}>{children}</View>
    </Row>
  );
}

/**
 * One free teacher: their free window, the day's load, next class and contact.
 * `photo` is the photo this viewer may see (the availability route's own avatar ignores the female-photo rule), or null.
 */
export const FreeTeacherCard = memo(function FreeTeacherCard({ teacher: t, photo, dayShort, dayCount = 1, onViewSchedule }: { teacher: FreeTeacher; photo: string | null; dayShort: string; dayCount?: number; onViewSchedule: (name: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 10, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: `${c.success}40`, backgroundColor: c.surface }}>
      <Row gap={12} align="flex-start">
        <Avatar uri={photo} name={t.fullName} size={44} />
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {t.fullName}
          </T>
          <Row gap={6} wrap>
            <CopyId id={t.teacherId} />
            {t.category ? <Badge label={t.category.name} tone="violet" /> : null}
          </Row>
        </View>
      </Row>
      <Tag label={t.isFreeAllDay ? (dayCount > 1 ? `Free all ${dayCount} days` : "Free all day") : `Free till ${t.freeUntil}`} tone="success" icon="check-circle" solid />

      <View style={{ gap: 6 }}>
        <Line icon="clock" color={c.success}>
          <T variant="small" color="muted">
            {dayCount > 1 ? "Common free window" : "Free window"} <T variant="smallStrong">{t.freeFrom} – {t.freeUntil}</T>
            <T variant="small" color="faint"> ({formatDuration(t.freeWindowMins)})</T>
          </T>
        </Line>
        <Line icon="book-open" color={c.primary}>
          <T variant="small" color="muted">
            {t.classesOnDay === 0 ? (dayCount > 1 ? "No classes on selected days" : `No classes on ${dayShort}`) : `${t.classesOnDay} ${t.classesOnDay === 1 ? "class" : "classes"} ${dayCount > 1 ? `across ${dayCount} days` : `on ${dayShort}`} (${formatDuration(t.busyMinsOnDay)} busy)`}
          </T>
        </Line>
        {t.nextClass ? (
          <Line icon="arrow-right" color={c.textFaint}>
            <T variant="small" color="muted" numberOfLines={2}>
              Next class <T variant="smallStrong">{dayCount > 1 && t.nextClass.day ? `${DAY_LABELS[t.nextClass.day].short} ` : ""}{t.nextClass.startTime}</T>
              {t.nextClass.studentName ? ` · ${t.nextClass.studentName}` : ""}
              {t.nextClass.courseTitle ? <T variant="small" color="faint">{` · ${t.nextClass.courseTitle}`}</T> : null}
            </T>
          </Line>
        ) : null}
        {t.untimedClasses > 0 ? (
          <Line icon="alert-triangle" color={c.warning}>
            <T variant="small" color="warning">
              {t.untimedClasses} class{t.untimedClasses > 1 ? "es" : ""} with no time set, please confirm
            </T>
          </Line>
        ) : null}
      </View>

      <Row justify="space-between" gap={8} wrap style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: c.border }}>
        <PhoneActions phone={t.phone} />
        <ViewScheduleLink label="Full schedule" onPress={() => onViewSchedule(t.fullName)} />
      </Row>
    </View>
  );
});

/** One busy teacher: the classes in the way and when they are free again (`photo` as in FreeTeacherCard) */
export const BusyTeacherRow = memo(function BusyTeacherRow({ teacher: t, photo, multiDay = false, onViewSchedule }: { teacher: BusyTeacher; photo: string | null; multiDay?: boolean; onViewSchedule: (name: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: `${c.danger}33`, backgroundColor: c.dangerSoft }}>
      <Row gap={10}>
        <Avatar uri={photo} name={t.fullName} size={36} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="smallStrong" numberOfLines={1}>
            {t.fullName}
          </T>
          <T variant="caption" color="muted" numberOfLines={1}>
            {t.teacherId}
            {t.category ? ` · ${t.category.name}` : ""}
          </T>
        </View>
      </Row>
      <View style={{ gap: 3 }}>
        {t.conflicts.map((conflict, idx) => (
          <T key={`${conflict._id}-${conflict.day || idx}`} variant="small" numberOfLines={1}>
            {multiDay && conflict.day ? <T variant="caption" weight="800" color="danger">{`${DAY_LABELS[conflict.day as DayKey].short.toUpperCase()} `}</T> : null}
            <T variant="smallStrong" color="danger">
              {conflict.startTime} – {conflict.endTime}
            </T>
            {conflict.studentName ? ` · ${conflict.studentName}` : ""}
            {conflict.courseTitle ? <T variant="small" color="faint">{` · ${conflict.courseTitle}`}</T> : null}
          </T>
        ))}
        {multiDay && t.freeDays && t.freeDays.length > 0 ? (
          <T variant="caption" color="success" weight="700">
            Free on {t.freeDays.map((d) => DAY_LABELS[d].short).join(", ")}
          </T>
        ) : null}
      </View>
      <Row justify="space-between" gap={8}>
        <Tag label={`Free again ${t.nextFreeAt}`} tone="danger" />
        <ViewScheduleLink label="Schedule" onPress={() => onViewSchedule(t.fullName)} />
      </Row>
    </View>
  );
});

import React, { memo, useMemo } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { callPhone, copyText, openExternal } from "@/lib/device";
import { useTheme } from "@/theme/ThemeContext";
import { radius, type Tone } from "@/theme/palette";
import { Avatar, Badge, Icon, Row, T, type IconName } from "@/ui";
import { visiblePhoto } from "@/screens/teacher-ops/lib/photo";
import { DAY_KEYS, DAY_LABELS, dayWindow, fmt12, hourLabel, isDayKey, minsToDisplay, parseTimeToMins, type DayKey } from "@/screens/teacher-ops/lib/time-utils";
import { CopyId, PhoneActions, Tag } from "@/screens/teacher-ops/schedule/parts";
import type { DayFilter, ScheduleItem, TeacherRow } from "@/screens/teacher-ops/schedule/types";

const WORKLOAD: Record<TeacherRow["workloadLevel"], { tone: Tone; label: string; icon: IconName }> = {
  heavy: { tone: "danger", label: "Heavy load", icon: "trending-up" },
  moderate: { tone: "warning", label: "Moderate", icon: "clock" },
  light: { tone: "success", label: "Light load", icon: "coffee" },
};

const TYPE_LABEL: Record<string, { tone: Tone; label: string }> = {
  recorded: { tone: "violet", label: "Recorded" },
  hybrid: { tone: "info", label: "Hybrid" },
  live: { tone: "primary", label: "Live" },
};

export const DAY_FILTERS: { key: DayFilter; label: string }[] = [{ key: "all", label: "All days" }, ...DAY_KEYS.map((k) => ({ key: k as DayFilter, label: DAY_LABELS[k].long }))];

const startOf = (s: ScheduleItem) => s.startMins ?? parseTimeToMins(s.startTime);
const endOf = (s: ScheduleItem) => s.endMins ?? parseTimeToMins(s.endTime);

interface CardProps {
  teacher: TeacherRow;
  rank: number;
  selectedDay: DayFilter;
  expanded: boolean;
  /** The day tab chosen inside this card, if any */
  dayTab?: DayFilter;
  today: DayKey;
  /** The viewer holds female-photos Read; without it a female teacher shows initials */
  canSeeFemale: boolean;
  onToggle: (id: string) => void;
  onDayTab: (id: string, day: DayFilter) => void;
}

/** One teacher in "All schedules": the summary line, and when opened the day tabs, timeline and classes */
export const TeacherScheduleCard = memo(function TeacherScheduleCard({ teacher, rank, selectedDay, expanded, dayTab, today, canSeeFemale, onToggle, onDayTab }: CardProps) {
  const { c } = useTheme();
  const wl = WORKLOAD[teacher.workloadLevel] ?? WORKLOAD.light;
  const classesLabel =
    selectedDay === "all" ? `${teacher.totalScheduledClasses} classes / week` : `${teacher.displayedSchedules.length} ${teacher.displayedSchedules.length === 1 ? "class" : "classes"}`;

  return (
    <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: expanded ? c.primary : c.border, backgroundColor: c.surface, overflow: "hidden" }}>
      <Pressable onPress={() => onToggle(teacher._id)} accessibilityRole="button" accessibilityState={{ expanded }} android_ripple={{ color: c.border }} style={{ padding: 14, gap: 10 }}>
        <Row gap={10} align="flex-start">
          <View style={{ minWidth: 28, height: 24, paddingHorizontal: 4, borderRadius: radius.sm, backgroundColor: c.surfaceAlt, alignItems: "center", justifyContent: "center", marginTop: 2 }}>
            <Text style={{ color: c.textMuted, fontSize: 11, fontWeight: "800" }}>#{rank}</Text>
          </View>
          <View>
            <Avatar uri={visiblePhoto(teacher.avatar, teacher.gender, canSeeFemale)} name={teacher.fullName} size={44} />
            <View style={{ position: "absolute", right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.surface, backgroundColor: teacher.status === "active" ? c.success : c.borderStrong }} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <T variant="bodyStrong" numberOfLines={1}>
              {teacher.fullName}
            </T>
            <Row gap={6} wrap>
              <CopyId id={teacher.teacherId} />
              {teacher.category ? <Badge label={teacher.category.name} tone="violet" /> : null}
            </Row>
            <T variant="caption" color="muted" numberOfLines={1}>
              {teacher.designation || "Teacher"}
            </T>
          </View>
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={18} color={c.textFaint} />
        </Row>
        <Row gap={6} wrap>
          <Tag label={wl.label} tone={wl.tone} icon={wl.icon} />
          <Tag label={`${teacher.totalStudentCount} students`} tone="primary" icon="users" />
          <Tag label={classesLabel} tone="violet" />
          <Tag label={`${teacher.totalFreeHours}h free`} tone="success" />
        </Row>
      </Pressable>

      {teacher.phone || teacher.email ? (
        <Row gap={6} wrap justify="space-between" style={{ paddingHorizontal: 14, paddingBottom: 10, marginTop: -4 }}>
          {teacher.phone ? <PhoneActions phone={teacher.phone} /> : <View />}
          {teacher.email ? (
            <Pressable onPress={() => void openExternal(`mailto:${teacher.email}`)} onLongPress={() => void copyText(teacher.email ?? "", "Email copied")} hitSlop={6} accessibilityRole="link" style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 36, maxWidth: "100%" }}>
              <Icon name="mail" size={13} color={c.textMuted} />
              <Text numberOfLines={1} style={{ color: c.textMuted, fontSize: 12 }}>
                {teacher.email}
              </Text>
            </Pressable>
          ) : null}
        </Row>
      ) : null}

      {expanded ? <ExpandedTeacher teacher={teacher} day={dayTab ?? (selectedDay !== "all" ? selectedDay : today)} onDayChange={(d) => onDayTab(teacher._id, d)} today={today} /> : null}
    </View>
  );
});

/** Per-day tabs, the day's timeline with its free gaps, and the class cards */
function ExpandedTeacher({ teacher, day, onDayChange, today }: { teacher: TeacherRow; day: DayFilter; onDayChange: (d: DayFilter) => void; today: DayKey }) {
  const { c } = useTheme();
  const timelineDay: DayKey = isDayKey(day) ? day : today;
  const dayItems = (d: DayKey) => teacher.dayBreakdown?.[d] ?? teacher.displayedSchedules.filter((s) => s.dayOfWeek === d || s.daysList?.includes(d));
  const timelineItems = dayItems(timelineDay);
  const listItems = day === "all" ? (teacher.schedules.length > 0 ? teacher.schedules : teacher.displayedSchedules) : dayItems(day);

  // The website draws a fixed 8 AM – 10 PM day; classes before 8 AM are common, so the day widens to this teacher's week
  const { windowStart, windowEnd } = useMemo(() => dayWindow(teacher.schedules.map((s) => ({ startMins: startOf(s), endMins: endOf(s) }))), [teacher.schedules]);
  const span = Math.max(60, windowEnd - windowStart);

  // Free gaps for the day shown in the timeline, derived locally so they always match the tab
  const gaps = useMemo(() => {
    const sorted = timelineItems
      .map((s) => ({ s: startOf(s), e: endOf(s) }))
      .filter((iv) => iv.e > iv.s)
      .sort((a, b) => a.s - b.s);
    const out: { s: number; e: number }[] = [];
    let cursor = windowStart;
    for (const iv of sorted) {
      if (iv.s - cursor >= 15) out.push({ s: cursor, e: iv.s });
      cursor = Math.max(cursor, iv.e);
    }
    if (windowEnd - cursor >= 15) out.push({ s: cursor, e: windowEnd });
    return out;
  }, [timelineItems, windowStart, windowEnd]);

  const ticks = useMemo(() => {
    const hours = span / 60;
    const steps = Math.min(5, Math.max(1, Math.round(hours)));
    return Array.from({ length: steps + 1 }, (_, i) => windowStart + Math.round((hours * i) / steps) * 60);
  }, [span, windowStart]);

  const sortedList = useMemo(() => [...listItems].sort((a, b) => startOf(a) - startOf(b)), [listItems]);

  return (
    <View style={{ gap: 14, padding: 14, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surfaceAlt }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginHorizontal: -14 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: 8 }} />
        {DAY_FILTERS.map((d) => {
          const active = day === d.key;
          const count = d.key === "all" ? teacher.totalScheduledClasses : (teacher.dayBreakdown?.[d.key]?.length ?? 0);
          return (
            <Pressable
              key={d.key}
              onPress={() => onDayChange(d.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, height: 34, paddingHorizontal: 11, borderRadius: radius.md, borderWidth: 1, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary : c.surface }}
            >
              <Text style={{ color: active ? "#ffffff" : c.textMuted, fontSize: 12, fontWeight: "700" }}>{d.key === "all" ? "All" : DAY_LABELS[d.key].short}</Text>
              <View style={{ minWidth: 18, height: 17, paddingHorizontal: 4, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: active ? "rgba(255,255,255,0.25)" : count > 0 ? c.primarySoft : c.surfaceAlt }}>
                <Text style={{ color: active ? "#ffffff" : count > 0 ? c.primaryText : c.textFaint, fontSize: 10, fontWeight: "800" }}>{count}</Text>
              </View>
            </Pressable>
          );
        })}
        <View style={{ width: 8 }} />
      </ScrollView>

      <View style={{ gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
        <Row justify="space-between" gap={8} wrap>
          <Row gap={6}>
            <Icon name="clock" size={13} color={c.primary} />
            <T variant="label" color="muted">
              {DAY_LABELS[timelineDay].long} timeline
            </T>
          </Row>
          <T variant="caption" color="faint">
            ({hourLabel(windowStart)} – {hourLabel(windowEnd)})
          </T>
        </Row>
        <Row gap={12}>
          <Row gap={5}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: c.primary }} />
            <T variant="caption" color="muted">
              Class ({timelineItems.length})
            </T>
          </Row>
          <Row gap={5}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: c.successSoft, borderWidth: 1, borderColor: `${c.success}66` }} />
            <T variant="caption" color="muted">
              Free
            </T>
          </Row>
        </Row>
        <View style={{ height: 28, borderRadius: radius.sm, overflow: "hidden", backgroundColor: c.successSoft, borderWidth: 1, borderColor: `${c.success}55` }}>
          {timelineItems.map((sc, i) => {
            const s = startOf(sc);
            const e = endOf(sc);
            const left = Math.max(0, Math.min(100, ((s - windowStart) / span) * 100));
            const width = Math.max(1.5, Math.min(100 - left, ((e - s) / span) * 100));
            return <View key={sc._id || i} accessibilityLabel={`${fmt12(sc.startTime)} – ${fmt12(sc.endTime)}`} style={{ position: "absolute", top: 0, bottom: 0, left: `${left}%`, width: `${width}%`, backgroundColor: c.primary, borderRadius: 2 }} />;
          })}
          {timelineItems.length === 0 ? (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <T variant="caption" color="success" weight="700">
                Free all day
              </T>
            </View>
          ) : null}
        </View>
        <Row justify="space-between">
          {ticks.map((t) => (
            <Text key={t} style={{ color: c.textFaint, fontSize: 9.5, fontWeight: "600", fontFamily: "monospace" }}>
              {hourLabel(t)}
            </Text>
          ))}
        </Row>
        {gaps.length > 0 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
            {gaps.map((g) => (
              <Tag key={g.s} label={`${minsToDisplay(g.s)} – ${minsToDisplay(g.e)} · ${((g.e - g.s) / 60).toFixed(1)}h`} tone="success" />
            ))}
          </View>
        ) : null}
      </View>

      <View style={{ gap: 8 }}>
        <Row gap={6}>
          <Icon name="calendar" size={13} color={c.primary} />
          <T variant="label" color="muted">
            Classes ({listItems.length}) · {day === "all" ? "whole week" : DAY_LABELS[day].long}
          </T>
        </Row>
        {sortedList.length === 0 ? (
          <View style={{ padding: 18, alignItems: "center", borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong, backgroundColor: c.surface }}>
            <T variant="small" color="faint" weight="600">
              No classes scheduled.
            </T>
          </View>
        ) : (
          sortedList.map((item, idx) => <ClassCard key={item._id || idx} item={item} />)
        )}
      </View>
    </View>
  );
}

function ClassCard({ item }: { item: ScheduleItem }) {
  const { c } = useTheme();
  const type = TYPE_LABEL[item.type ?? "live"] ?? TYPE_LABEL.live;
  const days = item.daysList && item.daysList.length > 0 ? item.daysList : [item.dayOfWeek];
  return (
    <View style={{ gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
      <Row justify="space-between" gap={8} wrap>
        <Tag label={`${fmt12(item.startTime)} – ${fmt12(item.endTime)}`} tone="primary" icon="clock" />
        <Row gap={4} wrap>
          {days.map((d) => (
            <View key={d} style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: c.surfaceAlt }}>
              <Text style={{ color: c.textMuted, fontSize: 10, fontWeight: "800" }}>{d.slice(0, 3).toUpperCase()}</Text>
            </View>
          ))}
        </Row>
      </Row>
      <T variant="bodyStrong" numberOfLines={1}>
        {item.course?.title || "Course"}
      </T>
      <Row justify="space-between" gap={8} style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: c.border }}>
        <Row gap={6} style={{ flex: 1 }}>
          <Icon name="user" size={12} color={c.textFaint} />
          <T variant="small" weight="600" numberOfLines={1} style={{ flex: 1 }}>
            {item.student?.fullName || "Group / unassigned"}
          </T>
        </Row>
        <Badge label={type.label} tone={type.tone} icon="video" />
      </Row>
      {item.student?.phone ? (
        <Pressable onPress={() => void callPhone(item.student?.phone ?? "")} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Call ${item.student.phone}`} style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 32 }}>
          <Icon name="phone" size={12} color={c.successText} />
          <Text style={{ color: c.successText, fontSize: 12, fontWeight: "700" }}>{item.student.phone}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

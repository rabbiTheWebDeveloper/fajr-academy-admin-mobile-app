import React from "react";
import { View } from "react-native";

import { formatDate, formatMonthKey } from "@/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Card, DateField, Divider, Icon, MonthPicker, ProgressBar, Row, Segmented, StatTile, T, TileGrid, type IconName } from "@/ui";

import { LegendItem, SplitBar } from "@/screens/classes/parts";
import type { DisplayedStats, MainTab, ViewMode } from "@/screens/classes/overview/types";

interface PeriodBarProps {
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  month: string;
  onMonth: (monthKey: string) => void;
  date: string;
  onDate: (dateKey: string) => void;
}

/** Monthly overview or daily view, with the month or the day it looks at */
export function PeriodBar({ viewMode, onViewMode, month, onMonth, date, onDate }: PeriodBarProps) {
  return (
    <View style={{ gap: 10 }}>
      <Segmented
        value={viewMode}
        onChange={onViewMode}
        options={[
          { value: "month", label: "Monthly overview", icon: "calendar" },
          { value: "day", label: "Daily view", icon: "sun" },
        ]}
      />
      {viewMode === "month" ? <MonthPicker value={month} onChange={onMonth} /> : <DateField value={date} onChange={(next) => (next ? onDate(next) : undefined)} placeholder="Choose a day" />}
    </View>
  );
}

interface KpiTilesProps {
  stats: DisplayedStats;
  viewMode: ViewMode;
  month: string;
  date: string;
  tab: MainTab;
  onTab: (tab: MainTab) => void;
}

/** The six KPI tiles. Tapping one opens the list behind its number. */
export function KpiTiles({ stats, viewMode, month, date, tab, onTab }: KpiTilesProps) {
  const { c } = useTheme();
  const monthly = viewMode === "month";
  // The tile of the list on show gets a gold outline, as the website rings its active card
  const ring = (active: boolean) => ({ borderWidth: 2, borderColor: active ? c.gold : "transparent" });

  return (
    <TileGrid>
      <StatTile
        label={monthly ? "Monthly total" : "Today total"}
        value={stats.total}
        sub={monthly ? `Month: ${formatMonthKey(month, true)}` : `Date: ${formatDate(date)}`}
        icon="book-open"
        gradient="blue"
        onPress={() => onTab("teachers")}
        style={ring(tab === "teachers")}
      />
      <StatTile label={monthly ? "Monthly complete" : "Today complete"} value={stats.completed} sub={`${stats.completionRate}% completed`} icon="check-square" gradient="emerald" onPress={() => onTab("teachers")} style={ring(false)} />
      <StatTile label={monthly ? "Monthly remaining" : "Today remaining"} value={stats.remaining} sub={`${stats.remainingRate}% pending`} icon="loader" gradient="rose" onPress={() => onTab("teachers")} style={ring(false)} />
      <StatTile label="Scheduled class" value={stats.scheduled} sub="Tap to view all" icon="clock" gradient="violet" onPress={() => onTab("scheduled")} style={ring(tab === "scheduled")} />
      <StatTile
        label="In-progress class"
        value={stats.inProgress}
        sub={stats.inProgress > 0 ? "Live right now" : "0 active · idle"}
        icon="play"
        gradient="amber"
        onPress={() => onTab("live")}
        style={ring(tab === "live")}
      />
      <StatTile label="Student present" value={stats.present} sub={`${stats.attendanceRate}% rate · ${stats.absent} absent`} icon="check-circle" gradient="sky" onPress={() => onTab("teachers")} style={ring(false)} />
    </TileGrid>
  );
}

/** The title may wrap to a second line: beside its badge a 360 px phone cannot fit "Monthly completion overview" */
function MetricHeader({ icon, title, badge, tone }: { icon: IconName; title: string; badge: string; tone: "success" | "info" | "violet" }) {
  const { c } = useTheme();
  return (
    <Row justify="space-between" gap={8}>
      <Row gap={8} style={{ flex: 1 }}>
        <Icon name={icon} size={15} color={c.primary} />
        <T variant="bodyStrong" style={{ flex: 1 }}>
          {title}
        </T>
      </Row>
      <Badge label={badge} tone={tone} />
    </Row>
  );
}

/** Completion, student attendance and teacher participation for the period, each with its bar */
export function MetricCards({ stats, viewMode }: { stats: DisplayedStats; viewMode: ViewMode }) {
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ gap: 10 }}>
        <MetricHeader icon="trending-up" title={viewMode === "month" ? "Monthly completion overview" : "Daily completion overview"} badge={`${stats.completionRate}% complete`} tone="success" />
        <Row justify="space-between" wrap>
          <LegendItem label="Completed" value={stats.completed} tone="success" />
          <LegendItem label="Remaining" value={stats.remaining} tone="danger" />
        </Row>
        <SplitBar
          parts={[
            { value: stats.completed, tone: "success" },
            { value: stats.remaining, tone: "danger" },
          ]}
        />
      </View>

      <Divider />

      <View style={{ gap: 10 }}>
        <MetricHeader icon="check-circle" title="Student attendance" badge={`${stats.attendanceRate}% present`} tone="info" />
        <Row justify="space-between" wrap>
          <LegendItem label="Present" value={stats.present} tone="success" />
          <LegendItem label="Absent" value={stats.absent} tone="danger" />
          <T variant="caption" color="faint">
            Total: {stats.attendanceTotal}
          </T>
        </Row>
        <SplitBar
          parts={[
            { value: stats.present, tone: "success" },
            { value: stats.absent, tone: "danger" },
          ]}
        />
      </View>

      <Divider />

      <View style={{ gap: 10 }}>
        <MetricHeader icon="users" title="Teacher participation" badge={`${stats.totalTeachers} total teachers`} tone="violet" />
        <Row justify="space-between" wrap>
          <T variant="small" color="muted">
            Active in month: <T variant="smallStrong" color="violet">{stats.activeTeachersMonth}</T>
          </T>
          <T variant="small" color="muted">
            Active today: <T variant="smallStrong" color="primary">{stats.activeTeachersToday}</T>
          </T>
        </Row>
        <ProgressBar value={stats.activeTeachersMonth} max={stats.totalTeachers} tone="violet" height={10} />
      </View>
    </Card>
  );
}

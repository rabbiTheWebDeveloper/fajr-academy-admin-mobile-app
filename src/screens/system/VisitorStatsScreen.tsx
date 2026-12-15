import React, { useMemo, useState } from "react";

import { MONTH_SHORT, formatNumber } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { HourBars, ShareRow, TrendChart, peakHourOf, type HourDatum, type TrendDatum } from "@/screens/system/charts";
import { formatClockSeconds } from "@/screens/system/lib/format";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Button, Card, EmptyState, ErrorState, Screen, SectionHeader, SkeletonList, SkeletonTiles, StatTile, TileGrid } from "@/ui";

/** The reply of GET /api/admin/visitor-stats (src/app/api/admin/visitor-stats/route.js) */
interface VisitorData {
  visitors: {
    daily: { date: string; dailyCount: number; totalCount?: number }[];
    hourly: { hour: number; count: number }[];
    todayTotal: number;
    last30DaysTotal: number;
  };
  teachers: { active: number; inactive: number; "on-leave": number; terminated: number; total: number };
  students: { active: number; inactive: number; completed: number; "at-risk": number; suspended: number; total: number };
}

interface VisitorReply {
  success?: boolean;
  data?: VisitorData;
  message?: string;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "2026-11-05" -> "05 Nov", as the website's chart labels */
function shortDate(dateKey: string): string {
  const [, m, d] = dateKey.split("-").map(Number);
  return m && d ? `${pad2(d)} ${MONTH_SHORT[m - 1]}` : dateKey;
}

/** The website's /visitor-stats page: site visits over 30 days and today by hour, plus teacher and student counts */
export default function VisitorStatsScreen() {
  const { c } = useTheme();
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const { data: reply, loading, error, refreshing, refresh, retry } = useFetch<VisitorReply>("/api/admin/visitor-stats", undefined, { onData: () => setLastRefresh(new Date()) });
  const data = reply?.data;

  const daily = useMemo<TrendDatum[]>(() => (data?.visitors.daily ?? []).map((d) => ({ label: shortDate(d.date), value: d.dailyCount || 0 })), [data]);
  const hourly = useMemo<HourDatum[]>(() => (data?.visitors.hourly ?? []).map((h) => ({ hour: h.hour, label: `${pad2(h.hour)}:00`, count: h.count || 0 })), [data]);
  const peak = peakHourOf(hourly);

  if (loading && !reply) {
    return (
      <Screen>
        <SkeletonTiles count={4} />
        <SkeletonList count={2} />
      </Screen>
    );
  }
  if ((error && !reply) || !data) {
    return (
      <Screen onRefresh={refresh} refreshing={refreshing}>
        <ErrorState title="Failed to load visitor stats" message={error || reply?.message} onRetry={retry} />
      </Screen>
    );
  }

  const teacherRows = [
    { key: "active", label: "Active", value: data.teachers.active, color: c.success },
    { key: "inactive", label: "Inactive", value: data.teachers.inactive, color: c.textMuted },
    { key: "on-leave", label: "On leave", value: data.teachers["on-leave"], color: c.warning },
    { key: "terminated", label: "Terminated", value: data.teachers.terminated, color: c.danger },
  ];
  const studentRows = [
    { key: "active", label: "Active", value: data.students.active, color: c.primary },
    { key: "inactive", label: "Inactive", value: data.students.inactive, color: c.textMuted },
    { key: "completed", label: "Completed", value: data.students.completed, color: c.success },
    { key: "at-risk", label: "At risk", value: data.students["at-risk"], color: c.warning },
    { key: "suspended", label: "Suspended", value: data.students.suspended, color: c.danger },
  ];

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <SectionHeader title="Visitor & User Stats" subtitle={`Site traffic · teacher & student analytics · Updated: ${formatClockSeconds(lastRefresh)}`} icon="users" />
      <Button title="Refresh" icon="refresh-cw" size="sm" loading={refreshing} onPress={() => void refresh()} />

      <TileGrid>
        <StatTile label="Today's Visitors" value={formatNumber(data.visitors.todayTotal)} sub="Unique page visits today" icon="eye" gradient="sky" />
        <StatTile label="Last 30 Days" value={formatNumber(data.visitors.last30DaysTotal)} sub="Total visitor sessions" icon="bar-chart-2" gradient="violet" />
        <StatTile label="Total Teachers" value={formatNumber(data.teachers.total)} sub={`${data.teachers.active} active · ${data.teachers["on-leave"]} on leave`} icon="award" gradient="emerald" />
        <StatTile label="Total Students" value={formatNumber(data.students.total)} sub={`${data.students.active} active · ${data.students["at-risk"]} at-risk`} icon="users" gradient="amber" />
      </TileGrid>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="30-Day Visitor Trend" subtitle="Daily unique visits" icon="trending-up" />
        {daily.length === 0 ? <EmptyState compact icon="trending-up" title="No data yet" /> : <TrendChart data={daily} describe={(n) => `${formatNumber(n)} visit${n === 1 ? "" : "s"}`} />}
      </Card>

      <Card style={{ gap: 12 }}>
        <SectionHeader title="Today's Hourly Traffic" icon="clock" />
        {peak ? <Badge label={`Peak: ${peak.label} (${formatNumber(peak.count)} visits)`} tone="violet" /> : null}
        <HourBars data={hourly} describe={(n) => `${formatNumber(n)} visit${n === 1 ? "" : "s"}`} />
      </Card>

      <Card style={{ gap: 2 }}>
        <SectionHeader title="Teacher Breakdown" subtitle={`${formatNumber(data.teachers.total)} total teachers`} icon="award" style={{ marginBottom: 6 }} />
        {teacherRows.map((row) => (
          <ShareRow key={row.key} dot label={row.label} value={row.value} total={data.teachers.total} color={row.color} />
        ))}
      </Card>

      <Card style={{ gap: 2 }}>
        <SectionHeader title="Student Breakdown" subtitle={`${formatNumber(data.students.total)} total students`} icon="users" style={{ marginBottom: 6 }} />
        {studentRows.map((row) => (
          <ShareRow key={row.key} dot label={row.label} value={row.value} total={data.students.total} color={row.color} />
        ))}
      </Card>
    </Screen>
  );
}

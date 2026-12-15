import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { usePermissions } from "@/auth/PermissionContext";
import { tapFeedback } from "@/lib/device";
import { formatNumber } from "@/lib/format";
import { useNav } from "@/navigation/nav";
import { useTheme } from "@/theme/ThemeContext";
import { BarsChart, AreaChart, ChartDetail, LegendDot, compactNumber, type BarDatum, type DetailLine } from "@/screens/dashboard/parts/charts";
import { SectionCard } from "@/screens/dashboard/parts/SectionCard";
import { PERIOD_OPTIONS, money, type MonthOption, type Period } from "@/screens/dashboard/parts/shared";
import { usePeriodSeries, type DashboardStats } from "@/screens/dashboard/parts/useDashboardStats";
import { Badge, Button, Chip, Divider, ErrorState, FilterRow, Row, Segmented, Skeleton, T } from "@/ui";

const CHART_HEIGHT = 160;

/** "Nov 2026 (Current)" / "Sep 2026", as the website's month dropdowns read */
function monthLabel(option: MonthOption): string {
  return option.isCurrent ? `${option.short} (Current)` : option.short;
}

function monthLongLabel(option: MonthOption): string {
  return option.isCurrent ? `${option.long} (Current Month)` : option.long;
}

/** The Weekly / Monthly switch and, for Monthly, the last three months */
function PeriodControls({ period, onPeriod, months, monthKey, onMonth }: { period: Period; onPeriod: (next: Period) => void; months: MonthOption[]; monthKey: string; onMonth: (next: string) => void }) {
  return (
    <View style={{ gap: 10 }}>
      <Segmented
        value={period}
        options={PERIOD_OPTIONS}
        onChange={(next) => {
          tapFeedback();
          onPeriod(next);
        }}
      />
      {period === "monthly" ? (
        <FilterRow>
          {months.map((option) => (
            <Chip
              key={option.value}
              icon="calendar"
              label={monthLabel(option)}
              selected={option.value === monthKey}
              onPress={() => {
                tapFeedback();
                onMonth(option.value);
              }}
            />
          ))}
        </FilterRow>
      ) : null}
    </View>
  );
}

function ChartLoading() {
  return <Skeleton height={CHART_HEIGHT + 20} rounded={12} />;
}

/** Keeps a tapped bar's index valid when the series under it changes */
function useBarSelection(length: number): [number | null, (index: number | null) => void] {
  const [selected, setSelected] = useState<number | null>(null);
  const valid = selected !== null && selected < length ? selected : null;
  return [valid, setSelected];
}

function stepper(selected: number | null, length: number, select: (index: number) => void): { onPrev?: () => void; onNext?: () => void } {
  if (selected === null) return {};
  return {
    onPrev: selected > 0 ? () => select(selected - 1) : undefined,
    onNext: selected < length - 1 ? () => select(selected + 1) : undefined,
  };
}

/* ───────────────────────── Student registrations ───────────────────────── */

/**
 * The website's two student charts (the "Student Registrations" area chart and the "New Students" bar chart)
 * share one Weekly / Monthly switch, so on the phone they sit in one card under that switch.
 */
export function RegistrationsCard({ stats, months }: { stats: DashboardStats; months: MonthOption[] }) {
  const { c } = useTheme();
  const [period, setPeriod] = useState<Period>("weekly");
  const [monthKey, setMonthKey] = useState(months[0].value);
  const series = usePeriodSeries(stats, period, monthKey);
  const data = series.students;
  const [selected, setSelected] = useBarSelection(data.length);

  const month = months.find((option) => option.value === monthKey) ?? months[0];
  const weekly = period === "weekly";

  const totals = useMemo(
    () =>
      data.reduce(
        (acc, item) => ({ students: acc.students + (Number(item.count) || 0), admission: acc.admission + (Number(item.admissionFee) || 0), monthly: acc.monthly + (Number(item.monthlyFee) || 0) }),
        { students: 0, admission: 0, monthly: 0 }
      ),
    [data]
  );
  const bars = useMemo<BarDatum[]>(() => data.map((item) => ({ label: item.day, value: Number(item.count) || 0 })), [data]);
  const labelEvery = weekly ? 1 : 5;

  const detail = selected !== null ? data[selected] : null;
  const detailLines: DetailLine[] = [];
  if (detail) {
    const admission = Number(detail.admissionFee) || 0;
    const monthly = Number(detail.monthlyFee) || 0;
    detailLines.push({ label: "New students", value: `${detail.count} ${detail.count === 1 ? "Student" : "Students"}`, color: "violet", strong: true });
    detailLines.push({ label: "Admission fee", value: money(admission), color: "success" });
    detailLines.push({ label: "Monthly fee", value: money(monthly), color: "primary" });
    if (admission + monthly > 0) detailLines.push({ label: "Total day value", value: money(admission + monthly), strong: true });
  }

  const changePeriod = (next: Period) => {
    setSelected(null);
    setPeriod(next);
  };
  const changeMonth = (next: string) => {
    setSelected(null);
    setMonthKey(next);
  };

  return (
    <SectionCard
      icon="trending-up"
      tone="primary"
      title={weekly ? "Student Registrations This Week" : `Student Registrations — ${monthLabel(month)}`}
      subtitle={weekly ? "Daily new student registrations" : `Daily student registrations across ${monthLongLabel(month)}`}
      action={<Badge label="Live" tone="success" icon="trending-up" />}
    >
      <PeriodControls period={period} onPeriod={changePeriod} months={months} monthKey={monthKey} onMonth={changeMonth} />

      {series.loading ? (
        <ChartLoading />
      ) : series.error ? (
        <ErrorState compact title="Could not load the chart" message={series.error} onRetry={series.retry} />
      ) : (
        <>
          <AreaChart data={bars} height={CHART_HEIGHT} color={c.primary} formatTick={compactNumber} labelEvery={labelEvery} />

          <Divider />

          <View style={{ gap: 6 }}>
            <T variant="title">{weekly ? "New Students This Week" : `New Students — ${monthLabel(month)}`}</T>
            <T variant="small" color="muted">
              {weekly ? "Daily registrations from student records" : `Daily registrations for ${monthLongLabel(month)}`}
            </T>
            <Row wrap gap={6} style={{ marginTop: 2 }}>
              <Badge label={`${formatNumber(totals.students)} students`} tone="violet" />
              <Badge label={`Adm: ${money(totals.admission)}`} tone="success" />
              <Badge label={`Monthly: ${money(totals.monthly)}`} tone="primary" />
            </Row>
          </View>

          <BarsChart
            data={bars}
            height={CHART_HEIGHT}
            color={c.violet}
            selected={selected}
            onSelect={setSelected}
            labelEvery={labelEvery}
            describe={(d) => `${weekly ? d.label : `Day ${d.label}`}: ${d.value} new ${d.value === 1 ? "student" : "students"}`}
          />
          {detail ? (
            <ChartDetail title={weekly ? detail.day : `Day ${detail.day}`} lines={detailLines} {...stepper(selected, data.length, setSelected)} />
          ) : (
            <T variant="caption" color="faint" center>
              {totals.students === 0 ? "No new students in this period." : "Tap a bar to see that day's students and fees."}
            </T>
          )}
        </>
      )}
    </SectionCard>
  );
}

/* ───────────────────────── Revenue ───────────────────────── */

export function RevenueCard({ stats, months }: { stats: DashboardStats; months: MonthOption[] }) {
  const { c } = useTheme();
  const nav = useNav();
  const { can } = usePermissions();
  const [period, setPeriod] = useState<Period>("weekly");
  const [monthKey, setMonthKey] = useState(months[0].value);
  const series = usePeriodSeries(stats, period, monthKey);
  const data = series.revenue;
  const [selected, setSelected] = useBarSelection(data.length);

  const month = months.find((option) => option.value === monthKey) ?? months[0];
  const weekly = period === "weekly";
  const bars = useMemo<BarDatum[]>(() => data.map((item) => ({ label: item.day, value: Number(item.revenue) || 0 })), [data]);
  const total = useMemo(() => bars.reduce((sum, bar) => sum + bar.value, 0), [bars]);
  const detail = selected !== null ? data[selected] : null;

  return (
    <SectionCard
      icon="dollar-sign"
      tone="primary"
      title={weekly ? "Weekly Revenue" : `Monthly Revenue — ${monthLabel(month)}`}
      subtitle={weekly ? "Daily revenue from completed payments" : `Daily completed payments across ${monthLongLabel(month)}`}
    >
      <PeriodControls
        period={period}
        onPeriod={(next) => {
          setSelected(null);
          setPeriod(next);
        }}
        months={months}
        monthKey={monthKey}
        onMonth={(next) => {
          setSelected(null);
          setMonthKey(next);
        }}
      />

      {series.loading ? (
        <ChartLoading />
      ) : series.error ? (
        <ErrorState compact title="Could not load the chart" message={series.error} onRetry={series.retry} />
      ) : (
        <>
          <BarsChart
            data={bars}
            height={CHART_HEIGHT}
            color={c.primary}
            selected={selected}
            onSelect={setSelected}
            formatTick={(value) => `৳${compactNumber(value)}`}
            labelEvery={weekly ? 1 : 5}
            describe={(d) => `${weekly ? d.label : `Day ${d.label}`}: revenue ${money(d.value)}`}
          />
          {detail ? (
            <ChartDetail title={weekly ? detail.day : `Day ${detail.day}`} lines={[{ label: "Revenue", value: money(detail.revenue), color: "primary", strong: true }]} {...stepper(selected, data.length, setSelected)} />
          ) : (
            <T variant="caption" color="faint" center>
              {total === 0 ? "No completed payments in this period." : `${money(total)} in this period. Tap a bar for that day.`}
            </T>
          )}
        </>
      )}

      {/* The Finance page needs finance-billing; like the Monthly Revenue tile, only offer the link to roles that may open it */}
      {can("finance-billing") ? (
        <Button title="Finance" iconRight="arrow-right" variant="ghost" size="sm" onPress={() => nav.openPath("/finance")} style={{ alignSelf: "flex-end" }} />
      ) : null}
    </SectionCard>
  );
}

/* ───────────────────────── Teacher activity ───────────────────────── */

export function TeacherActivityCard({ stats }: { stats: DashboardStats }) {
  const { c } = useTheme();
  const data = useMemo(() => stats.chartData?.teacherActivityData ?? [], [stats.chartData]);
  const [selected, setSelected] = useBarSelection(data.length);
  const bars = useMemo<BarDatum[]>(() => data.map((item) => ({ label: item.day, value: Number(item.scheduled) || 0, value2: Number(item.completed) || 0 })), [data]);
  const detail = selected !== null ? data[selected] : null;
  const empty = bars.every((bar) => bar.value === 0 && (bar.value2 ?? 0) === 0);

  return (
    <SectionCard icon="activity" tone="violet" title="Teacher Live Activity" subtitle="Completed vs. scheduled sessions this week">
      <Row gap={16}>
        <LegendDot color={c.violet} label="Scheduled" />
        <LegendDot color={c.success} label="Completed" />
      </Row>
      {stats.loading && !stats.chartData ? (
        <ChartLoading />
      ) : !stats.chartData ? (
        <ErrorState compact title="Could not load the chart" message={stats.error} onRetry={stats.retry} />
      ) : (
        <>
          <BarsChart
            data={bars}
            height={CHART_HEIGHT}
            color={c.violet}
            color2={c.success}
            selected={selected}
            onSelect={setSelected}
            describe={(d) => `${d.label}: ${d.value} scheduled, ${d.value2 ?? 0} completed`}
          />
          {detail ? (
            <ChartDetail
              title={detail.day}
              lines={[
                { label: "Scheduled classes", value: String(detail.scheduled), color: "violet", strong: true },
                { label: "Completed classes", value: String(detail.completed), color: "success", strong: true },
              ]}
              {...stepper(selected, data.length, setSelected)}
            />
          ) : (
            <T variant="caption" color="faint" center>
              {empty ? "No class sessions this week." : "Tap a day to see its classes."}
            </T>
          )}
        </>
      )}
    </SectionCard>
  );
}

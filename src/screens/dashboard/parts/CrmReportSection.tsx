import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { tapFeedback } from "@/lib/device";
import { academyDateKey, formatDate, formatNumber, shiftDateKey } from "@/lib/format";
import { useFetch } from "@/lib/hooks";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Donut } from "@/screens/dashboard/parts/charts";
import { useOnPullRefresh } from "@/screens/dashboard/parts/refresh";
import { InfoSheet, MiniStat, SectionCard, type InfoText } from "@/screens/dashboard/parts/SectionCard";
import { CRM_PIE_COLORS, money, recentMonths, replyError, shareOf } from "@/screens/dashboard/parts/shared";
import type { CrmItem, CrmStatsReply, CrmTotals } from "@/screens/dashboard/parts/types";
import { Chip, DateField, EmptyState, ErrorState, FilterRow, Icon, Row, Select, Skeleton, T, TileGrid } from "@/ui";

type Metric = "count" | "total" | "admission" | "monthly";

const METRICS: { value: Metric; label: string }[] = [
  { value: "count", label: "Student Count" },
  { value: "total", label: "Total Amount" },
  { value: "admission", label: "Admission" },
  { value: "monthly", label: "Monthly Fee" },
];

const METRIC_LABEL: Record<Metric, string> = {
  count: "Students In Charge",
  total: "Total Financial Value (BDT)",
  admission: "Admission Fees Collected (BDT)",
  monthly: "Monthly Fees Expected (BDT)",
};

// The website's hover explanations on the four numbers
const INFO: Record<"students" | "admission" | "monthly" | "total", InfoText> = {
  students: { title: "Total Students In Period", body: "Count of all students created or admitted within the selected date range or month (or all time).", formula: "Sum of student records matching date range / month" },
  admission: { title: "Total Admission Fees", body: "Sum of one-time registration / admission fees across all students admitted in this period.", formula: "∑ (student.admissionFee)" },
  monthly: { title: "Total Monthly Recurring Fees", body: "Expected monthly tuition billing generated from this batch of students.", formula: "∑ (student.monthlyFee)" },
  total: { title: "Total Financial Value", body: "Combined gross revenue volume of admission fees plus recurring monthly fees.", formula: "Admission Fees + Monthly Fees" },
};

/** Days as "YYYY-MM-DD" in academy time, both included; "" for both = the month picker decides. One day is from === to. */
interface DayRange {
  from: string;
  to: string;
}

const NO_RANGE: DayRange = { from: "", to: "" };

const EMPTY_TOTALS: CrmTotals = { totalStudents: 0, totalAdmissionFee: 0, totalMonthlyFee: 0, totalAmount: 0 };

function metricValue(item: CrmItem, metric: Metric): number {
  if (metric === "count") return item.studentCount;
  if (metric === "total") return item.totalAmount;
  if (metric === "admission") return item.admissionFee;
  return item.monthlyFee;
}

function metricTotal(totals: CrmTotals, metric: Metric): number {
  if (metric === "count") return totals.totalStudents;
  if (metric === "total") return totals.totalAmount;
  if (metric === "admission") return totals.totalAdmissionFee;
  return totals.totalMonthlyFee;
}

/** The website's "New Sales Report": students and fees per CRM in-charge, as a donut and a list */
export function CrmReportSection() {
  const { c } = useTheme();
  const months = useMemo(() => recentMonths(3), []);
  const periodOptions = useMemo(
    () => [...months.map((m) => ({ value: m.value, label: m.isCurrent ? `${m.long} (Current Month)` : m.long })), { value: "all", label: "All Time (Cumulative)" }],
    [months]
  );

  const [period, setPeriod] = useState(months[0].value);
  // While a date range is set it overrides the month
  const [range, setRange] = useState<DayRange>(NO_RANGE);
  const rangeActive = Boolean(range.from && range.to);
  const today = academyDateKey();
  const presets = [
    { label: "Today", from: today, to: today },
    { label: "Yesterday", from: shiftDateKey(today, -1), to: shiftDateKey(today, -1) },
    { label: "Last 7 Days", from: shiftDateKey(today, -6), to: today },
  ];
  const activePreset = presets.find((p) => p.from === range.from && p.to === range.to);
  const oneDay = range.from === range.to;
  const rangeLabel = !rangeActive ? "" : activePreset ? activePreset.label : oneDay ? formatDate(range.from, "medium") : `${formatDate(range.from, "medium")} – ${formatDate(range.to, "medium")}`;
  const [metric, setMetric] = useState<Metric>("count");
  const [selected, setSelected] = useState<number | null>(null);
  const [info, setInfo] = useState<InfoText | null>(null);
  // Which period the numbers on screen belong to, so one month's figures never show under another's name
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const option = months.find((m) => m.value === period);
  const params = rangeActive ? { from: range.from, to: range.to } : option ? { month: option.month, year: option.year } : { month: "all", year: "all" };
  const shownKey = rangeActive ? `${range.from}..${range.to}` : period;
  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<CrmStatsReply>("/api/dashboard/crm-stats", params, { onData: () => setLoadedFor(shownKey) });
  useOnPullRefresh(reload);

  const fresh = data?.success && loadedFor === shownKey ? data.data : null;
  const failed = replyError(data, error, "Could not load the CRM report.");
  const items = useMemo(() => fresh?.items ?? [], [fresh]);
  const totals = fresh?.totals ?? EMPTY_TOTALS;
  const busy = !fresh && (loading || !failed);

  const slices = useMemo(() => items.map((item, index) => ({ value: metricValue(item, metric), color: CRM_PIE_COLORS[index % CRM_PIE_COLORS.length] })), [items, metric]);
  const drawnCount = slices.filter((slice) => slice.value > 0).length;

  const totalText = metric === "count" ? `${formatNumber(totals.totalStudents)} Students` : money(metricTotal(totals, metric));
  const active = selected !== null ? items[selected] : null;

  // Picking a month switches back to the monthly view
  const choosePeriod = (next: string) => {
    setSelected(null);
    setRange(NO_RANGE);
    setPeriod(next);
  };

  const applyRange = (next: DayRange) => {
    setSelected(null);
    setRange(next);
  };

  // Editing one end keeps the range valid: an empty or crossed other end snaps to the edited date
  const changeRangeEnd = (end: "from" | "to", value: string) => {
    if (!value) applyRange(NO_RANGE);
    else if (end === "from") applyRange({ from: value, to: !range.to || range.to < value ? value : range.to });
    else applyRange({ from: !range.from || range.from > value ? value : range.from, to: value });
  };

  return (
    <SectionCard icon="pie-chart" tone="primary" title="New Sales Report" badge={rangeActive ? `${oneDay ? "Daily" : "Date Range"} · ${rangeLabel}` : "Monthly Analytics"} subtitle="Student count and fee breakdown (admission + monthly) across assigned CRM in-charge staff." onRefresh={() => void refresh()} refreshing={refreshing || loading}>
      <Select value={period} options={periodOptions} onChange={choosePeriod} icon="calendar" title="Period" compact />
      <FilterRow>
        {presets.map((preset) => (
          <Chip
            key={preset.label}
            label={preset.label}
            selected={activePreset?.label === preset.label}
            onPress={() => {
              tapFeedback();
              applyRange({ from: preset.from, to: preset.to });
            }}
          />
        ))}
        {rangeActive ? <Chip label="Clear dates" icon="x" onPress={() => applyRange(NO_RANGE)} /> : null}
      </FilterRow>
      <Row gap={10} align="flex-start">
        <DateField label="From" value={range.from} max={today} onChange={(value) => changeRangeEnd("from", value)} containerStyle={{ flex: 1 }} />
        <DateField label="To" value={range.to} max={today} onChange={(value) => changeRangeEnd("to", value)} containerStyle={{ flex: 1 }} />
      </Row>
      <FilterRow>
        {METRICS.map((m) => (
          <Chip
            key={m.value}
            label={m.label}
            icon={m.value === "count" ? "users" : undefined}
            selected={metric === m.value}
            onPress={() => {
              tapFeedback();
              setMetric(m.value);
            }}
          />
        ))}
      </FilterRow>

      {/* A retry or a new period after a failure shows the skeleton while it loads, not the old error */}
      {failed && !fresh && !loading ? (
        <ErrorState compact message={failed} onRetry={retry} />
      ) : (
        <>
          <TileGrid gap={10}>
            <MiniStat label="Total Students" value={formatNumber(totals.totalStudents)} caption="Assigned to CRM in-charge" tone="primary" loading={busy} onInfo={() => setInfo(INFO.students)} />
            <MiniStat label="Admission Fees" value={money(totals.totalAdmissionFee)} caption="One-time registration" tone="success" loading={busy} onInfo={() => setInfo(INFO.admission)} />
            <MiniStat label="Monthly Fees" value={money(totals.totalMonthlyFee)} caption="Expected monthly billing" tone="violet" loading={busy} onInfo={() => setInfo(INFO.monthly)} />
            <MiniStat label="Total Combined" value={money(totals.totalAmount)} caption="Admission + Monthly" tone="warning" loading={busy} onInfo={() => setInfo(INFO.total)} />
          </TileGrid>

          {busy ? (
            <View style={{ alignItems: "center", gap: 10 }}>
              <Skeleton width={190} height={190} rounded={95} />
              <Skeleton height={44} />
              <Skeleton height={44} />
            </View>
          ) : drawnCount === 0 ? (
            <EmptyState compact icon="user-check" title={rangeActive ? `No new students ${oneDay ? "on" : "in"} ${rangeLabel}` : "No CRM student data found for this period"}
              message={rangeActive ? "Pick other dates, or clear the date filter to see the whole month." : 'Try switching to "All Time" or selecting a different month.'}
            />
          ) : (
            <>
              <View style={{ alignItems: "center", gap: 8 }}>
                <Donut slices={slices} selected={selected}>
                  {active ? (
                    <View style={{ alignItems: "center", paddingHorizontal: 34 }}>
                      <T variant="caption" color="faint" numberOfLines={1}>
                        {active.crmName}
                      </T>
                      <T variant="title" center numberOfLines={1} adjustsFontSizeToFit>
                        {metric === "count" ? `${active.studentCount} Students` : money(metricValue(active, metric))}
                      </T>
                      <T variant="caption" color="primary">
                        {shareOf(metricValue(active, metric), metricTotal(totals, metric))}% share
                      </T>
                    </View>
                  ) : (
                    <View style={{ alignItems: "center", paddingHorizontal: 34 }}>
                      <T variant="label" color="faint">
                        {metric === "count" ? "Total Count" : "Total (৳ BDT)"}
                      </T>
                      <T variant="title" center numberOfLines={1} adjustsFontSizeToFit>
                        {totalText}
                      </T>
                      <T variant="caption" color="primary">
                        {drawnCount} CRM Staff
                      </T>
                    </View>
                  )}
                </Donut>
                <T variant="caption" color="faint" center>
                  Showing distribution by <T variant="caption" weight="700">{METRIC_LABEL[metric]}</T>. Tap a person to pick out their slice.
                </T>
              </View>

              <View style={{ gap: 8 }}>
                {items.map((item, index) => (
                  <CrmRow
                    key={item.crmId}
                    item={item}
                    color={CRM_PIE_COLORS[index % CRM_PIE_COLORS.length]}
                    totals={totals}
                    active={selected === index}
                    onPress={() => {
                      tapFeedback();
                      setSelected(selected === index ? null : index);
                    }}
                    borderColor={selected === index ? c.primary : c.border}
                  />
                ))}
              </View>
            </>
          )}
        </>
      )}
      <InfoSheet info={info} onClose={() => setInfo(null)} />
    </SectionCard>
  );
}

interface CrmRowProps {
  item: CrmItem;
  color: string;
  totals: CrmTotals;
  active: boolean;
  borderColor: string;
  onPress: () => void;
}

/** One CRM in-charge: their share of students and their fees (the website's row plus its hover card) */
const CrmRow = React.memo(function CrmRow({ item, color, totals, active, borderColor, onPress }: CrmRowProps) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      android_ripple={{ color: c.border }}
      style={{ padding: 12, gap: 8, borderRadius: radius.md, borderWidth: 1, borderColor, backgroundColor: active ? c.primarySoft : c.surfaceAlt }}
    >
      <Row gap={10}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />
        <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.primarySoft, alignItems: "center", justifyContent: "center" }}>
          <T variant="smallStrong" color="primary">
            {(item.crmName || "?").charAt(0).toUpperCase()}
          </T>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="smallStrong" numberOfLines={1}>
            {item.crmName}
          </T>
          <T variant="caption" color="faint" numberOfLines={1}>
            {item.crmEmail || (item.crmId === "unassigned" ? "Students without CRM" : "CRM Staff")}
          </T>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Row gap={4}>
            <Icon name="users" size={12} color={c.textFaint} />
            <T variant="smallStrong">{item.studentCount} Students</T>
          </Row>
          <T variant="caption" color="faint">
            ({shareOf(item.studentCount, totals.totalStudents)}% share)
          </T>
        </View>
      </Row>
      <Row justify="space-between" align="flex-end" gap={8}>
        <T variant="caption" color="muted" style={{ flex: 1 }}>
          Adm: <T variant="caption" color="success" weight="700">{money(item.admissionFee)}</T> · Mo: <T variant="caption" color="primary" weight="700">{money(item.monthlyFee)}</T>
        </T>
        <View style={{ alignItems: "flex-end" }}>
          <T variant="smallStrong">{money(item.totalAmount)}</T>
          {active ? (
            <T variant="caption" color="violet">
              {shareOf(item.totalAmount, totals.totalAmount)}% of total amount
            </T>
          ) : null}
        </View>
      </Row>
    </Pressable>
  );
});

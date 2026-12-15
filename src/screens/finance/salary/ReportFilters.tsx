import React, { useMemo } from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { Button, Chip, FilterRow, IconButton, Row, SearchBar, Segmented, Select, T, type Option } from "@/ui";
import {
  MONTH_STATUS_FILTERS,
  PERIOD_LABELS,
  PERIOD_PRESETS,
  SEARCH_MAX,
  SORT_LABELS,
  STATUS_FILTERS,
  STATUS_FILTER_LABELS,
  monthLabel,
  shortMonthLabel,
  type PeriodPreset,
  type ReportView,
  type SortKey,
  type StatusFilter,
} from "@/screens/finance/lib/salary-report";

export type Layout = "list" | "columns";

export interface FilterState {
  view: ReportView;
  /** Single month view; null = the newest month with records */
  month: string | null;
  period: PeriodPreset;
  from: string | null;
  to: string | null;
  status: StatusFilter;
  /** The search the report was asked for (the box itself updates a moment later, see the screen) */
  search: string;
}

const ANY = "any";
const NO_MONTHS = "none";

/** Older / newer buttons around a list of the months that have salary records */
function MonthStepper({ months, month, onChange }: { months: string[]; month: string | null; onChange: (month: string) => void }) {
  const { c } = useTheme();
  const at = month ? months.indexOf(month) : -1;
  const latest = months[months.length - 1];
  const options = useMemo<Option[]>(() => [...months].reverse().map((value) => ({ value, label: monthLabel(value) })), [months]);
  return (
    <Row gap={6}>
      <IconButton icon="chevron-left" accessibilityLabel="Previous month" background={c.surface} disabled={at <= 0} onPress={() => onChange(months[at - 1])} />
      <Select
        value={month ?? NO_MONTHS}
        options={options.length ? options : [{ value: NO_MONTHS, label: "No months yet", disabled: true }]}
        onChange={(value) => {
          if (value !== NO_MONTHS) onChange(value);
        }}
        title="Salary month"
        placeholder="No months yet"
        icon="calendar"
        compact
        disabled={months.length === 0}
        containerStyle={{ flex: 1 }}
      />
      <IconButton icon="chevron-right" accessibilityLabel="Next month" background={c.surface} disabled={at < 0 || at >= months.length - 1} onPress={() => onChange(months[at + 1])} />
      {latest && month && month !== latest ? <Button title="Latest" size="sm" variant="outline" onPress={() => onChange(latest)} /> : null}
    </Row>
  );
}

interface Props {
  state: FilterState;
  onChange: (patch: Partial<FilterState>) => void;
  searchText: string;
  onSearchText: (text: string) => void;
  /** Every month with salary records, oldest first */
  availableMonths: string[];
  /** The month the single month view is showing, as the server resolved it */
  shownMonth: string | null;
  /** The months the report covers, in words */
  rangeLabel: string;
  sort: SortKey;
  onSort: (sort: SortKey) => void;
  layout: Layout;
  onLayout: (layout: Layout) => void;
  hasFilters: boolean;
  onClear: () => void;
  teacherCount?: number;
}

export default function ReportFilters({ state, onChange, searchText, onSearchText, availableMonths, shownMonth, rangeLabel, sort, onSort, layout, onLayout, hasFilters, onClear, teacherCount }: Props) {
  const isMonth = state.view === "month";
  const statuses = isMonth ? MONTH_STATUS_FILTERS : STATUS_FILTERS;
  const { from, to } = state;
  const toChoices = from ? availableMonths.filter((m) => m >= from) : availableMonths;
  const fromChoices = to ? availableMonths.filter((m) => m <= to) : availableMonths;
  const statusLabel = (value: StatusFilter) => (isMonth && value === "due" ? "Due" : isMonth && value === "paid" ? "Paid" : STATUS_FILTER_LABELS[value]);

  return (
    <View style={{ gap: 10 }}>
      <SearchBar value={searchText} onChangeText={(text) => onSearchText(text.slice(0, SEARCH_MAX))} placeholder="Search name, ID, phone, invoice" />

      {isMonth ? (
        <MonthStepper months={availableMonths} month={shownMonth} onChange={(month) => onChange({ month })} />
      ) : (
        <View style={{ gap: 8 }}>
          <Select
            value={state.period}
            options={PERIOD_PRESETS.map((value) => ({ value, label: PERIOD_LABELS[value] }))}
            onChange={(value) => onChange({ period: value })}
            title="Period"
            icon="calendar"
            compact
          />
          {state.period === "custom" ? (
            <Row gap={8}>
              <Select
                value={state.from ?? ANY}
                options={[{ value: ANY, label: "From start" }, ...fromChoices.map((value) => ({ value, label: shortMonthLabel(value) }))]}
                onChange={(value) => onChange({ from: value === ANY ? null : value })}
                title="From month"
                compact
                containerStyle={{ flex: 1 }}
              />
              <T variant="small" color="muted">
                to
              </T>
              <Select
                value={state.to ?? ANY}
                options={[{ value: ANY, label: "Latest" }, ...toChoices.map((value) => ({ value, label: shortMonthLabel(value) }))]}
                onChange={(value) => onChange({ to: value === ANY ? null : value })}
                title="To month"
                compact
                containerStyle={{ flex: 1 }}
              />
            </Row>
          ) : null}
        </View>
      )}

      <FilterRow>
        <Select
          value={state.status}
          options={statuses.map((value) => ({ value, label: statusLabel(value) }))}
          onChange={(value) => onChange({ status: value })}
          title="Payment status"
          icon="filter"
          compact
          containerStyle={{ width: 160 }}
        />
        <Select
          value={sort}
          options={(Object.keys(SORT_LABELS) as SortKey[]).map((value) => ({ value, label: SORT_LABELS[value] }))}
          onChange={onSort}
          title="Sort by"
          icon="bar-chart-2"
          compact
          containerStyle={{ width: 160 }}
        />
        {hasFilters ? <Chip label="Clear filters" icon="x" onPress={onClear} /> : null}
      </FilterRow>

      {!isMonth ? (
        <Segmented
          value={layout}
          onChange={onLayout}
          options={[
            { value: "list", label: "Month list", icon: "list" },
            { value: "columns", label: "Month columns", icon: "columns" },
          ]}
        />
      ) : null}

      <T variant="small" color="muted">
        {teacherCount !== undefined ? (
          <T variant="smallStrong">
            {teacherCount} {teacherCount === 1 ? "teacher" : "teachers"} ·{" "}
          </T>
        ) : null}
        {rangeLabel}
      </T>
    </View>
  );
}

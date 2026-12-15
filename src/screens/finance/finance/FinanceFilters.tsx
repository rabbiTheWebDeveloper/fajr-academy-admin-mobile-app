import React, { useMemo, useState } from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { Button, Chip, DateField, FilterRow, IconButton, Row, SearchBar, Select, Sheet, T, type Option } from "@/ui";
import { formatDate } from "@/lib/format";
import {
  PAYMENT_STATUSES,
  PAYMENT_TYPES,
  STATUS_LABELS,
  TYPE_LABELS,
  currentMonth,
  monthOptions,
  shiftMonth,
  type FinanceFilters as Filters,
  type PaymentStatus,
  type PaymentType,
} from "@/screens/finance/lib/finance-shared";

const ALL = "all";
const SEARCH_MAX = 80;

/** Older / newer arrows around the billing month list, with "All months" as the first choice */
function MonthBar({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const { c } = useTheme();
  const options = useMemo<Option[]>(() => [{ value: ALL, label: "All months" }, ...monthOptions(month).map((value) => ({ value, label: value }))], [month]);
  const step = (delta: number) => {
    const next = shiftMonth(month || currentMonth(), month ? delta : 0);
    if (next) onChange(next);
  };
  const thisMonth = currentMonth();
  return (
    <Row gap={6}>
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 4 }}>
        <IconButton icon="chevron-left" accessibilityLabel="Previous month" background={c.surface} onPress={() => step(-1)} />
        <Select
          value={month || ALL}
          options={options}
          onChange={(value) => onChange(value === ALL ? "" : value)}
          title="Billing month"
          icon="calendar"
          compact
          searchable
          containerStyle={{ flex: 1 }}
        />
        <IconButton icon="chevron-right" accessibilityLabel="Next month" background={c.surface} onPress={() => step(1)} />
      </View>
      {month !== thisMonth ? <Button title="This month" size="sm" variant="outline" onPress={() => onChange(thisMonth)} /> : null}
    </Row>
  );
}

interface Props {
  filters: Filters;
  onChange: (patch: Partial<Filters>) => void;
  /** The search box updates at once; the list follows a moment after typing stops */
  searchText: string;
  onSearchText: (text: string) => void;
  hasFilters: boolean;
  onClear: () => void;
  /** e.g. "42 transactions · ৳1,25,000" */
  resultText: string;
}

/** Everything that narrows the list: one search box, the billing month, status, type, a created-on range and the "recorded by" user */
export default function FinanceFilters({ filters, onChange, searchText, onSearchText, hasFilters, onClear, resultText }: Props) {
  const [datesOpen, setDatesOpen] = useState(false);
  const hasDates = Boolean(filters.startDate || filters.endDate);
  const datesLabel = hasDates ? `Created ${filters.startDate ? formatDate(filters.startDate, "dayMonth") : "any day"} – ${filters.endDate ? formatDate(filters.endDate, "dayMonth") : "today"}` : "Created any time";

  return (
    <View style={{ gap: 10 }}>
      <SearchBar value={searchText} onChangeText={(text) => onSearchText(text.slice(0, SEARCH_MAX))} placeholder="Search student, teacher, TXN, invoice or MR number" />
      <MonthBar month={filters.month} onChange={(month) => onChange({ month })} />
      <FilterRow>
        <Select
          value={filters.status || ALL}
          options={[{ value: ALL, label: "Every status" }, ...PAYMENT_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }))]}
          onChange={(value) => onChange({ status: value === ALL ? "" : (value as PaymentStatus) })}
          title="Payment status"
          compact
          containerStyle={{ width: 140 }}
        />
        <Select
          value={filters.type || ALL}
          options={[{ value: ALL, label: "Every type" }, ...PAYMENT_TYPES.map((value) => ({ value, label: TYPE_LABELS[value] }))]}
          onChange={(value) => onChange({ type: value === ALL ? "" : (value as PaymentType) })}
          title="Payment type"
          compact
          containerStyle={{ width: 140 }}
        />
        <Chip label={datesLabel} icon="calendar" selected={hasDates} onPress={() => setDatesOpen(true)} />
        {filters.createdBy ? <Chip label={`Recorded by ${filters.createdByName || "one user"}`} icon="x" selected onPress={() => onChange({ createdBy: "", createdByName: "" })} /> : null}
        {hasFilters ? <Chip label="Clear filters" icon="x-circle" onPress={onClear} /> : null}
      </FilterRow>
      <T variant="small" color="muted">
        {resultText}
      </T>

      <Sheet
        visible={datesOpen}
        onClose={() => setDatesOpen(false)}
        title="Created between"
        subtitle="Only payments recorded on these days"
        footer={
          <Row gap={10}>
            <Button title="Clear dates" variant="secondary" style={{ flex: 1 }} block disabled={!hasDates} onPress={() => onChange({ startDate: "", endDate: "" })} />
            <Button title="Done" style={{ flex: 1 }} block onPress={() => setDatesOpen(false)} />
          </Row>
        }
      >
        <DateField label="Created from" value={filters.startDate} max={filters.endDate || undefined} onChange={(startDate) => onChange({ startDate })} clearable placeholder="Any day" />
        <DateField label="Created to" value={filters.endDate} min={filters.startDate || undefined} onChange={(endDate) => onChange({ endDate })} clearable placeholder="Today" />
      </Sheet>
    </View>
  );
}

import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { formatNumber } from "@/lib/format";
import { LEAD_SOURCES, LEAD_SOURCE_META, LEAD_STATUS_LABELS, type LeadSource, type LeadStatus } from "@/screens/leads/lib/lead-config";
import { DATE_FIELDS, DEFAULT_DATE_PRESET, SORT_OPTIONS, dateLabel, makeDefaultFilters, type LeadFilterState } from "@/screens/leads/lib/lead-filter-state";
import { describeCondition, isConditionComplete, type DescribeLabels, type FilterCondition, type FilterField } from "@/screens/leads/lib/lead-filters";
import { useSavedViews } from "@/screens/leads/lib/saved-views";
import type { CountryCount, CrmAgent } from "@/screens/leads/lib/types";
import { AdvancedFiltersSheet } from "@/screens/leads/parts/AdvancedFiltersSheet";
import { AgentPickerSheet } from "@/screens/leads/parts/AgentSheets";
import { DateFilterSheet, SavedViewsSheet, SortSheet } from "@/screens/leads/parts/FilterSheets";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, Chip, FilterRow, Icon, Row, SearchBar, Skeleton, T, type IconName } from "@/ui";

/** A pill that opens one of the filter sheets; tinted while that filter is in force */
function FilterButton({ icon, label, active, count, onPress }: { icon: IconName; label: string; active?: boolean; count?: number; onPress: () => void }) {
  const { c } = useTheme();
  const fg = active ? c.primaryText : c.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 40, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primarySoft : c.surface, opacity: pressed ? 0.75 : 1 })}
    >
      <Icon name={icon} size={14} color={fg} />
      <Text numberOfLines={1} style={{ color: fg, fontSize: 12.5, fontWeight: "600", maxWidth: 150 }}>
        {label}
      </Text>
      {typeof count === "number" && count > 0 ? (
        <View style={{ minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#ffffff", fontSize: 10.5, fontWeight: "800" }}>{count}</Text>
        </View>
      ) : null}
      <Icon name="chevron-down" size={13} color={c.textFaint} />
    </Pressable>
  );
}

/** A removable chip naming one filter in force */
function ActiveChip({ label, icon, onRemove }: { label: string; icon?: IconName; onRemove: () => void }) {
  const { c } = useTheme();
  // 34 tall plus 3 on each side reaches the 40 px touch target without reaching into the next chip (they sit 6 apart)
  return (
    <Pressable
      onPress={onRemove}
      hitSlop={3}
      accessibilityRole="button"
      accessibilityLabel={`Remove filter: ${label}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 34, paddingLeft: 12, paddingRight: 8, borderRadius: radius.pill, backgroundColor: c.primarySoft, maxWidth: "100%", opacity: pressed ? 0.7 : 1 })}
    >
      {icon ? <Icon name={icon} size={12} color={c.primaryText} /> : null}
      <Text numberOfLines={1} style={{ color: c.primaryText, fontSize: 11.5, fontWeight: "700", flexShrink: 1 }}>
        {label}
      </Text>
      <Icon name="x" size={13} color={c.primaryText} />
    </Pressable>
  );
}

type OpenSheet = "date" | "agent" | "more" | "saved" | "sort" | null;

interface LeadFilterBarProps {
  value: LeadFilterState;
  onChange: (next: LeadFilterState) => void;
  /** The search box text; it reaches the filters a moment after typing stops */
  searchText: string;
  onSearchText: (text: string) => void;
  /** Resets every filter and the search, keeping the sort order */
  onClear: () => void;
  agents: CrmAgent[];
  countries?: CountryCount[];
  /** Leads per source and how many are on the page out of how many match; null until the first reply has arrived */
  counts: LeadFilterCounts | null;
}

export interface LeadFilterCounts {
  sources: Record<string, number>;
  shown: number;
  total: number;
}

/** Search, date range, CRM in-charge, more filters, saved filters, sort and the source chips */
export function LeadFilterBar({ value, onChange, searchText, onSearchText, onClear, agents, countries, counts }: LeadFilterBarProps) {
  const [open, setOpen] = useState<OpenSheet>(null);
  const savedViews = useSavedViews();
  const close = () => setOpen(null);

  const complete = value.conditions.filter(isConditionComplete);
  const dateChanged = value.datePreset !== DEFAULT_DATE_PRESET || value.dateField !== "createdAt";
  const anyActive = complete.length > 0 || dateChanged || value.search.trim() !== "" || searchText.trim() !== "";

  const find = (field: FilterField) => value.conditions.find((condition) => condition.field === field);
  const setCondition = (field: FilterField, next: FilterCondition | null) => {
    const others = value.conditions.filter((condition) => condition.field !== field);
    const index = value.conditions.findIndex((condition) => condition.field === field);
    const conditions = next ? (index >= 0 ? [...others.slice(0, index), next, ...others.slice(index)] : [...others, next]) : others;
    onChange({ ...value, conditions });
  };

  const resetDate = () => {
    const defaults = makeDefaultFilters();
    onChange({ ...value, datePreset: defaults.datePreset, startDate: defaults.startDate, endDate: defaults.endDate, dateField: defaults.dateField });
  };

  const sourceCondition = find("source");
  const activeSource = sourceCondition?.op === "in" && Array.isArray(sourceCondition.value) && sourceCondition.value.length === 1 ? (sourceCondition.value[0] as LeadSource) : null;

  const crmCondition = find("crmInCharge");
  const crmSelected = crmCondition?.op === "in" && Array.isArray(crmCondition.value) ? crmCondition.value : [];
  const crmLabel =
    crmCondition?.op === "nin"
      ? "CRM: excluding"
      : crmSelected.length === 0
        ? "CRM in-charge"
        : crmSelected.length === 1
          ? crmSelected[0] === "unassigned"
            ? "Unassigned"
            : (agents.find((agent) => agent._id === crmSelected[0])?.fullName ?? "1 person")
          : `${crmSelected.length} people`;

  const labels: DescribeLabels = {
    option: (field, option) => (field === "source" ? (LEAD_SOURCE_META[option as LeadSource]?.label ?? option) : (LEAD_STATUS_LABELS[option as LeadStatus] ?? option)),
    agent: (id) => agents.find((agent) => agent._id === id)?.fullName ?? "Unknown",
  };

  const sortLabel = `Sort: ${SORT_OPTIONS.find((option) => option.value === value.sortBy)?.label ?? ""} ${value.sortOrder === "asc" ? "↑" : "↓"}`;
  const dateChipLabel = `${value.dateField !== "createdAt" ? `${DATE_FIELDS.find((field) => field.value === value.dateField)?.label}: ` : ""}${dateLabel(value)}`;

  return (
    <View style={{ gap: 10 }}>
      <SearchBar value={searchText} onChangeText={onSearchText} placeholder="Search name, number, staff, country, notes…" />

      <FilterRow>
        <FilterButton icon="calendar" label={dateLabel(value)} active={dateChanged} onPress={() => setOpen("date")} />
        <FilterButton icon="users" label={crmLabel} active={!!crmCondition} onPress={() => setOpen("agent")} />
        <FilterButton icon="sliders" label="More filters" active={complete.length > 0} count={complete.length} onPress={() => setOpen("more")} />
        <FilterButton icon="bookmark" label="Saved" count={savedViews.length} onPress={() => setOpen("saved")} />
        <FilterButton icon="bar-chart-2" label={sortLabel} onPress={() => setOpen("sort")} />
      </FilterRow>

      {/* One tap per source, with how many leads each has under the other filters. No count until a reply has
          arrived, rather than zeros that read as "no leads" (the tabs and the pie wait the same way). */}
      <FilterRow>
        <Chip label="All sources" count={counts ? (counts.sources.all ?? 0) : undefined} selected={!sourceCondition} onPress={() => setCondition("source", null)} />
        {LEAD_SOURCES.map((source) => (
          <Chip
            key={source}
            label={`${LEAD_SOURCE_META[source].emoji} ${LEAD_SOURCE_META[source].label}`}
            count={counts ? (counts.sources[source] ?? 0) : undefined}
            selected={activeSource === source}
            onPress={() => setCondition("source", { field: "source", op: "in", value: [source] })}
          />
        ))}
      </FilterRow>

      {dateChanged || complete.length > 0 ? (
        <Row wrap gap={6}>
          {dateChanged ? <ActiveChip icon="calendar" label={dateChipLabel} onRemove={resetDate} /> : null}
          {complete.map((condition) => (
            <ActiveChip key={condition.field} label={describeCondition(condition, labels)} onRemove={() => setCondition(condition.field, null)} />
          ))}
        </Row>
      ) : null}

      <Row justify="space-between" gap={8}>
        {counts ? (
          <T variant="small" color="muted" style={{ flex: 1 }}>
            Showing{" "}
            <T variant="smallStrong">{formatNumber(counts.shown)}</T> of <T variant="smallStrong">{formatNumber(counts.total)}</T> leads
          </T>
        ) : (
          <View style={{ flex: 1 }}>
            <Skeleton width={150} height={14} />
          </View>
        )}
        {anyActive ? <Button title="Clear filters" icon="rotate-ccw" variant="ghost" size="sm" onPress={onClear} /> : null}
      </Row>

      <DateFilterSheet visible={open === "date"} value={value} onChange={onChange} onClose={close} />
      <SortSheet visible={open === "sort"} value={value} onChange={onChange} onClose={close} />
      <SavedViewsSheet visible={open === "saved"} value={value} onChange={onChange} onClose={close} canSave={complete.length > 0 || dateChanged} />
      <AdvancedFiltersSheet
        visible={open === "more"}
        conditions={value.conditions}
        agents={agents}
        countries={countries}
        onApply={(conditions) => {
          onChange({ ...value, conditions });
          close();
        }}
        onClose={close}
      />
      <AgentPickerSheet
        visible={open === "agent"}
        title="CRM in-charge"
        agents={agents}
        selected={crmSelected}
        nobodyLabel="Unassigned"
        onChange={(next) => setCondition("crmInCharge", next.length > 0 ? { field: "crmInCharge", op: "in", value: next } : null)}
        onClose={close}
      />
    </View>
  );
}

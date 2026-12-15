import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { Badge, Button, Chip, FilterRow, Icon, Row, SearchBar, Select, T } from "@/ui";

import { STATUS_FILTERS, TYPE_FILTERS, type ListLayout, type StatusFilter, type TypeFilter, type ViewMode } from "@/screens/classes/overview/types";

interface SessionFiltersProps {
  kind: "live" | "scheduled";
  /** Classes left after the filters */
  count: number;
  search: string;
  onSearch: (text: string) => void;
  type: TypeFilter;
  onType: (type: TypeFilter) => void;
  layout: ListLayout;
  onLayout: (layout: ListLayout) => void;
  /** Live tab only: opens the full-screen monitor */
  onOpenMonitor?: () => void;
}

/** Heading, search, class-type filter and card / compact switch above the live or scheduled list */
export function SessionFilters({ kind, count, search, onSearch, type, onType, layout, onLayout, onOpenMonitor }: SessionFiltersProps) {
  const { c } = useTheme();
  const live = kind === "live";
  return (
    <View style={{ gap: 10 }}>
      <Row justify="space-between" gap={10}>
        <Row gap={8} style={{ flex: 1 }}>
          <Icon name={live ? "play-circle" : "clock"} size={18} color={live ? c.warning : c.primary} />
          <View style={{ flex: 1 }}>
            <T variant="title">{live ? "All active in-progress classes" : "All scheduled classes"}</T>
            <T variant="caption" color="muted">
              {live ? "Live classes happening right now across all teachers and students." : "Upcoming class sessions ordered by scheduled start time."}
            </T>
          </View>
        </Row>
        <Badge label={`${count} ${live ? "active" : "scheduled"}`} tone={live ? "warning" : "primary"} />
      </Row>
      <SearchBar value={search} onChangeText={onSearch} placeholder={live ? "Search live student, teacher, or course..." : "Search student, teacher, or course..."} />
      <FilterRow>
        {TYPE_FILTERS.map((option) => (
          <Chip key={option.value} label={option.label} selected={type === option.value} onPress={() => onType(option.value)} />
        ))}
        <Chip label="Cards" icon="grid" selected={layout === "cards"} onPress={() => onLayout("cards")} />
        <Chip label="Compact" icon="list" selected={layout === "compact"} onPress={() => onLayout("compact")} />
      </FilterRow>
      {onOpenMonitor ? <Button title="Open live monitor" icon="maximize-2" variant="gold" size="sm" block onPress={onOpenMonitor} /> : null}
    </View>
  );
}

interface TeacherFiltersProps {
  search: string;
  onSearch: (text: string) => void;
  status: StatusFilter;
  onStatus: (status: StatusFilter) => void;
  expandAll: boolean;
  onToggleExpandAll: () => void;
  viewMode: ViewMode;
  page: number;
  limit: number;
  total: number;
  /** Hide the "Showing …" line while the list is loading or empty */
  showRange: boolean;
}

/** Teacher search, class status filter, expand / collapse all, and the "Showing 1 to 10 of 42" line */
export function TeacherFilters({ search, onSearch, status, onStatus, expandAll, onToggleExpandAll, viewMode, page, limit, total, showRange }: TeacherFiltersProps) {
  const { c } = useTheme();
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <View style={{ gap: 10 }}>
      <SearchBar value={search} onChangeText={onSearch} placeholder="Search teacher name or ID..." />
      <Row gap={8}>
        <Select<StatusFilter> compact icon="filter" value={status} options={STATUS_FILTERS} onChange={onStatus} title="Class status" containerStyle={{ flex: 1 }} />
        <Button title={expandAll ? "Collapse all" : "Expand all"} icon="sliders" variant="secondary" size="sm" onPress={onToggleExpandAll} style={{ height: 36 }} />
      </Row>
      {showRange ? (
        <Row justify="space-between" wrap>
          <T variant="small" color="muted">
            Showing <T variant="smallStrong">{from}</T> to <T variant="smallStrong">{to}</T> of <T variant="smallStrong">{total}</T> teacher{total !== 1 ? "s" : ""}
          </T>
          <Row gap={4}>
            <Icon name="award" size={13} color={c.warning} />
            <T variant="caption" color="muted">
              Ranked by {viewMode === "month" ? "monthly total classes" : "daily classes"}
            </T>
          </Row>
        </Row>
      ) : null}
    </View>
  );
}

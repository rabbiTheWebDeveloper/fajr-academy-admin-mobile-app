// Mirrors the website's src/lib/lead-filter-state.ts: what the lead list's filter bar holds, and how it
// becomes an API query. Three things differ on the phone:
//   - "today" and "this month" are read from the academy clock (Bangladesh time), not the phone's time zone
//   - buildListParams returns a plain object for the app's API client instead of URLSearchParams
//   - month names come from the app's own list
import { MONTH_SHORT, academyDateKey, shiftDateKey, shiftMonthKey } from "@/lib/format";
import { isConditionComplete, parseFilterConditions, type FilterCondition } from "@/screens/leads/lib/lead-filters";

export type DateField = "createdAt" | "lastUpdatedAt" | "trialClassDate";
export type SortBy = "lastUpdatedAt" | "createdAt" | "trialClassDate" | "clientName";
export type SortOrder = "asc" | "desc";

export interface LeadFilterState {
  search: string;
  /** "this_month", "last_7_days", ..., "custom" or "all" */
  datePreset: string;
  startDate: string;
  endDate: string;
  dateField: DateField;
  conditions: FilterCondition[];
  sortBy: SortBy;
  sortOrder: SortOrder;
}

export const DEFAULT_DATE_PRESET = "this_month";

export const DATE_PRESETS: readonly { value: string; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last_7_days", label: "Last 7 days" },
  { value: "last_30_days", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "all", label: "All time" },
];

export const DATE_FIELDS: readonly { value: DateField; label: string }[] = [
  { value: "createdAt", label: "Date created" },
  { value: "lastUpdatedAt", label: "Last updated" },
  { value: "trialClassDate", label: "Trial class date" },
];

export const SORT_OPTIONS: readonly { value: SortBy; label: string }[] = [
  { value: "lastUpdatedAt", label: "Last updated" },
  { value: "createdAt", label: "Date created" },
  { value: "trialClassDate", label: "Trial date" },
  { value: "clientName", label: "Client name" },
];

/** The last day of a "YYYY-MM" month, as "YYYY-MM-DD" */
const lastDayOf = (monthKey: string) => shiftDateKey(`${shiftMonthKey(monthKey, 1)}-01`, -1);

export function getDateRangeForPreset(preset: string): { start: string; end: string } {
  const today = academyDateKey();
  const month = today.slice(0, 7);

  switch (preset) {
    case "this_month":
      return { start: `${month}-01`, end: lastDayOf(month) };
    case "last_month": {
      const previous = shiftMonthKey(month, -1);
      return { start: `${previous}-01`, end: lastDayOf(previous) };
    }
    case "today":
      return { start: today, end: today };
    case "yesterday": {
      const yesterday = shiftDateKey(today, -1);
      return { start: yesterday, end: yesterday };
    }
    case "last_7_days":
      return { start: shiftDateKey(today, -6), end: today };
    case "last_30_days":
      return { start: shiftDateKey(today, -29), end: today };
    case "all":
    default:
      return { start: "", end: "" };
  }
}

const monthLabel = (monthKey: string) => `${MONTH_SHORT[Number(monthKey.slice(5, 7)) - 1]} ${monthKey.slice(0, 4)}`;

export function getPresetLabel(preset: string, start?: string, end?: string): string {
  const month = academyDateKey().slice(0, 7);
  switch (preset) {
    case "this_month":
      return `${monthLabel(month)} (This Month)`;
    case "last_month":
      return `${monthLabel(shiftMonthKey(month, -1))} (Last Month)`;
    case "today":
      return "Today";
    case "yesterday":
      return "Yesterday";
    case "last_7_days":
      return "Last 7 Days";
    case "last_30_days":
      return "Last 30 Days";
    case "custom":
      return start && end ? `${start} to ${end}` : start ? `From ${start}` : end ? `Until ${end}` : "Custom Range";
    case "all":
      return "All Time";
    default:
      return "This Month";
  }
}

export function makeDefaultFilters(): LeadFilterState {
  const range = getDateRangeForPreset(DEFAULT_DATE_PRESET);
  return {
    search: "",
    datePreset: DEFAULT_DATE_PRESET,
    startDate: range.start,
    endDate: range.end,
    dateField: "createdAt",
    conditions: [],
    sortBy: "lastUpdatedAt",
    sortOrder: "desc",
  };
}

/** The query of GET /api/leads for the filters on screen */
export function buildListParams(state: LeadFilterState, status: string, page: number, limit = 15): Record<string, string | number> {
  const params: Record<string, string | number> = { page, limit };
  if (status !== "all") params.status = status;
  if (state.search.trim()) params.search = state.search.trim();
  if (state.startDate) params.startDate = state.startDate;
  if (state.endDate) params.endDate = state.endDate;
  if (state.dateField !== "createdAt") params.dateField = state.dateField;
  params.sortBy = state.sortBy;
  params.sortOrder = state.sortOrder;

  const conditions = state.conditions.filter(isConditionComplete);
  if (conditions.length > 0) params.filters = JSON.stringify(conditions);
  return params;
}

// ── Saved views ──────────────────────────────────────────────────────────────
// A named set of filters kept on the phone, so "Website leads nobody called this week" is one tap.

export type SavedViewFilters = Pick<LeadFilterState, "datePreset" | "startDate" | "endDate" | "dateField" | "conditions" | "sortBy" | "sortOrder">;

export interface SavedView {
  id: string;
  name: string;
  filters: SavedViewFilters;
}

export const MAX_SAVED_VIEWS = 20;
export const MAX_VIEW_NAME = 40;

/** What a saved view remembers. The search text is left out on purpose: it is rarely what you want back. */
export function pickViewFilters(state: LeadFilterState): SavedViewFilters {
  const { datePreset, startDate, endDate, dateField, conditions, sortBy, sortOrder } = state;
  return { datePreset, startDate, endDate, dateField, conditions: conditions.filter(isConditionComplete), sortBy, sortOrder };
}

/** Reads the stored text defensively: anything that does not look right is dropped rather than trusted. */
export function parseSavedViews(raw: string): SavedView[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const views: SavedView[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const { id, name, filters } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof name !== "string" || !name.trim() || !filters || typeof filters !== "object") continue;
    const f = filters as Record<string, unknown>;

    const conditions = parseFilterConditions(f.conditions);
    const dateField = DATE_FIELDS.find((option) => option.value === f.dateField)?.value;
    const sortBy = SORT_OPTIONS.find((option) => option.value === f.sortBy)?.value;
    if (!conditions.ok || !dateField || !sortBy || typeof f.datePreset !== "string") continue;

    views.push({
      id: id.slice(0, 40),
      name: name.trim().slice(0, MAX_VIEW_NAME),
      filters: {
        datePreset: f.datePreset,
        startDate: typeof f.startDate === "string" ? f.startDate : "",
        endDate: typeof f.endDate === "string" ? f.endDate : "",
        dateField,
        conditions: conditions.conditions,
        sortBy,
        sortOrder: f.sortOrder === "asc" ? "asc" : "desc",
      },
    });
    if (views.length >= MAX_SAVED_VIEWS) break;
  }
  return views;
}

/** The state a saved view restores. Relative ranges ("last 7 days") are worked out again from today. */
export function applySavedView(current: LeadFilterState, view: SavedView): LeadFilterState {
  const { datePreset } = view.filters;
  const range = datePreset === "custom" ? { start: view.filters.startDate, end: view.filters.endDate } : getDateRangeForPreset(datePreset);
  return { ...current, ...view.filters, startDate: range.start, endDate: range.end };
}

/** "Nov 5 – Nov 12", "This month"…: the text on the date filter button */
export function dateLabel(state: Pick<LeadFilterState, "datePreset" | "startDate" | "endDate">): string {
  const shortDate = (key: string) => `${MONTH_SHORT[Number(key.slice(5, 7)) - 1]} ${Number(key.slice(8, 10))}`;
  if (state.datePreset === "custom") {
    if (state.startDate && state.endDate) return `${shortDate(state.startDate)} – ${shortDate(state.endDate)}`;
    if (state.startDate) return `From ${shortDate(state.startDate)}`;
    if (state.endDate) return `Until ${shortDate(state.endDate)}`;
    return "Pick dates";
  }
  return DATE_PRESETS.find((preset) => preset.value === state.datePreset)?.label ?? "This month";
}

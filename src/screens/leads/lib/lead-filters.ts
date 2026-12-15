// Copied from the website's src/lib/lead-filters.ts (only the import paths differ). Keep the two in step:
// the server checks every filter against the same whitelist, so a field or operator missing here is refused there.
// The lead list's custom filters. A filter is a small, validated condition ({ field, op, value }); the UI
// builds them, the API re-validates what it receives and turns each into a MongoDB clause. Nothing the
// client sends is ever used as a query operator, only picked from the whitelists below.
import { LEAD_SOURCES, LEAD_STATUSES } from "@/screens/leads/lib/lead-config";
import { countryName, filterValueToCode } from "@/screens/leads/lib/lead-country";

export type FilterField =
  | "source"
  | "status"
  | "crmInCharge"
  | "addedBy"
  | "country"
  | "followUps"
  | "lastFollowUp"
  | "appliedAgain"
  | "trialClass";

export type FilterOp =
  | "in"
  | "nin"
  | "contains"
  | "empty"
  | "notEmpty"
  | "eq"
  | "gte"
  | "lte"
  | "never"
  | "within"
  | "notWithin"
  | "yes"
  | "no"
  | "scheduled"
  | "notScheduled"
  | "upcoming"
  | "overdue";

/** What the user has to fill in for an operator. */
export type FilterValueKind = "options" | "agents" | "countries" | "text" | "count" | "days" | "none";

export interface FilterOpDef {
  op: FilterOp;
  label: string;
  value: FilterValueKind;
}

export interface FilterFieldDef {
  field: FilterField;
  label: string;
  hint: string;
  ops: readonly FilterOpDef[];
}

export interface FilterCondition {
  field: FilterField;
  op: FilterOp;
  value?: string[] | string | number;
}

/** In the agent filters this stands for "nobody": no CRM in-charge, or a lead added by the system. */
export const UNASSIGNED = "unassigned";
/** In the country multi-select filter this stands for leads with no country saved. */
export const NO_COUNTRY = "__none__";

export const MAX_CONDITIONS = 12;
const MAX_LIST_VALUES = 60;
const MAX_TEXT_LENGTH = 80;
const MAX_COUNT = 100_000;
const MAX_DAYS = 3650;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const DAY_MS = 24 * 60 * 60 * 1000;

const anyOf = (value: FilterValueKind): FilterOpDef[] => [
  { op: "in", label: "is any of", value },
  { op: "nin", label: "is none of", value },
];

export const FILTER_FIELDS: readonly FilterFieldDef[] = [
  { field: "source", label: "Lead source", hint: "Where the lead came from", ops: anyOf("options") },
  { field: "status", label: "Status", hint: "Pipeline stage", ops: anyOf("options") },
  { field: "crmInCharge", label: "CRM in-charge", hint: "Who looks after the lead", ops: anyOf("agents") },
  { field: "addedBy", label: "Added by", hint: "Who entered the lead", ops: anyOf("agents") },
  {
    field: "country",
    label: "Country",
    hint: "Where the family lives",
    ops: [
      { op: "in", label: "is any of", value: "countries" },
      { op: "nin", label: "is none of", value: "countries" },
      { op: "contains", label: "contains", value: "text" },
      { op: "empty", label: "is empty", value: "none" },
      { op: "notEmpty", label: "is filled in", value: "none" },
    ],
  },
  {
    field: "followUps",
    label: "Follow-ups logged",
    hint: "How many times the lead was contacted",
    ops: [
      { op: "eq", label: "is exactly", value: "count" },
      { op: "gte", label: "is at least", value: "count" },
      { op: "lte", label: "is at most", value: "count" },
    ],
  },
  {
    field: "lastFollowUp",
    label: "Last follow-up",
    hint: "Find leads that went quiet",
    ops: [
      { op: "never", label: "never happened", value: "none" },
      { op: "within", label: "was within the last", value: "days" },
      { op: "notWithin", label: "was not in the last", value: "days" },
    ],
  },
  {
    field: "appliedAgain",
    label: "Applied again",
    hint: "The same number came in more than once",
    ops: [
      { op: "yes", label: "has applied again", value: "none" },
      { op: "no", label: "has not applied again", value: "none" },
    ],
  },
  {
    field: "trialClass",
    label: "Trial class",
    hint: "Trial class date",
    ops: [
      { op: "scheduled", label: "is scheduled", value: "none" },
      { op: "notScheduled", label: "is not scheduled", value: "none" },
      { op: "upcoming", label: "is upcoming", value: "none" },
      { op: "overdue", label: "is overdue", value: "none" },
    ],
  },
];

export const FILTER_FIELD_MAP = Object.fromEntries(FILTER_FIELDS.map((def) => [def.field, def])) as Record<
  FilterField,
  FilterFieldDef
>;

/** The values a fixed-choice field accepts. */
export const OPTION_VALUES: Partial<Record<FilterField, readonly string[]>> = {
  source: LEAD_SOURCES,
  status: LEAD_STATUSES,
};

export const getOpDef = (field: FilterField, op: FilterOp): FilterOpDef | undefined =>
  FILTER_FIELD_MAP[field]?.ops.find((candidate) => candidate.op === op);

/** A fresh condition for the builder: the field's first operator, with nothing chosen yet. */
export function newCondition(field: FilterField): FilterCondition {
  const first = FILTER_FIELD_MAP[field].ops[0];
  return { field, op: first.op, ...(first.value === "none" ? {} : { value: defaultFilterValue(first.value) }) };
}

/** The empty value a builder row starts with for a kind of operator. */
export function defaultFilterValue(kind: FilterValueKind): FilterCondition["value"] {
  if (kind === "options" || kind === "agents" || kind === "countries") return [];
  if (kind === "text") return "";
  return undefined;
}

// ── Validation ───────────────────────────────────────────────────────────────

type ValueResult = { ok: true; value?: FilterCondition["value"] } | { ok: false; message: string };

function normalizeValue(field: FilterField, kind: FilterValueKind, raw: unknown): ValueResult {
  switch (kind) {
    case "none":
      return { ok: true };
    case "countries": {
      if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_LIST_VALUES) {
        return { ok: false, message: `Pick at least one value for "${FILTER_FIELD_MAP[field].label}".` };
      }
      const unique = new Map<string, string>();
      for (const item of raw) {
        if (typeof item !== "string") return { ok: false, message: "Country values must be text." };
        const trimmed = item.trim();
        if (!trimmed || trimmed.length > MAX_TEXT_LENGTH) {
          return { ok: false, message: "Each country must be non-empty text." };
        }
        const key = trimmed.toLowerCase();
        if (!unique.has(key)) unique.set(key, trimmed);
      }
      return { ok: true, value: [...unique.values()] };
    }
    case "options":
    case "agents": {
      if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_LIST_VALUES) {
        return { ok: false, message: `Pick at least one value for "${FILTER_FIELD_MAP[field].label}".` };
      }
      const allowed = OPTION_VALUES[field];
      const unique = new Set<string>();
      for (const item of raw) {
        if (typeof item !== "string") return { ok: false, message: "Filter values must be text." };
        const valid =
          kind === "agents" ? item === UNASSIGNED || OBJECT_ID.test(item) : Boolean(allowed?.includes(item));
        if (!valid) return { ok: false, message: `"${String(item).slice(0, 30)}" is not a valid ${FILTER_FIELD_MAP[field].label} value.` };
        unique.add(kind === "agents" ? item.toLowerCase() : item);
      }
      return { ok: true, value: [...unique] };
    }
    case "text": {
      const text = typeof raw === "string" ? raw.trim() : "";
      if (!text || text.length > MAX_TEXT_LENGTH) {
        return { ok: false, message: `Enter 1 to ${MAX_TEXT_LENGTH} characters for "${FILTER_FIELD_MAP[field].label}".` };
      }
      return { ok: true, value: text };
    }
    case "count":
    case "days": {
      const number = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
      const min = kind === "days" ? 1 : 0;
      const max = kind === "days" ? MAX_DAYS : MAX_COUNT;
      if (typeof number !== "number" || !Number.isInteger(number) || number < min || number > max) {
        return { ok: false, message: `"${FILTER_FIELD_MAP[field].label}" needs a whole number from ${min} to ${max}.` };
      }
      return { ok: true, value: number };
    }
  }
}

export type ParseResult = { ok: true; conditions: FilterCondition[] } | { ok: false; message: string };

/** Checks a list of conditions (already JSON-parsed) and returns it in clean, canonical form. */
export function parseFilterConditions(input: unknown): ParseResult {
  if (!Array.isArray(input)) return { ok: false, message: "Filters must be a list." };
  if (input.length > MAX_CONDITIONS) return { ok: false, message: `Use at most ${MAX_CONDITIONS} filters.` };

  const conditions: FilterCondition[] = [];
  for (const item of input) {
    if (!item || typeof item !== "object") return { ok: false, message: "Each filter must be an object." };
    const { field, op, value } = item as Record<string, unknown>;
    const fieldDef = FILTER_FIELDS.find((def) => def.field === field);
    if (!fieldDef) return { ok: false, message: `Unknown filter "${String(field).slice(0, 30)}".` };
    const opDef = fieldDef.ops.find((def) => def.op === op);
    if (!opDef) return { ok: false, message: `"${fieldDef.label}" cannot be filtered that way.` };

    const checked = normalizeValue(fieldDef.field, opDef.value, value);
    if (!checked.ok) return checked;
    conditions.push({ field: fieldDef.field, op: opDef.op, ...(checked.value === undefined ? {} : { value: checked.value }) });
  }
  return { ok: true, conditions };
}

/** Parses the `filters` query-string value. A missing value means "no filters". */
export function parseFilterParam(raw: string | null | undefined): ParseResult {
  if (!raw) return { ok: true, conditions: [] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, message: "Filters could not be read." };
  }
  return parseFilterConditions(parsed);
}

/** Whether a builder row is filled in enough to be applied. */
export function isConditionComplete(condition: FilterCondition): boolean {
  const opDef = getOpDef(condition.field, condition.op);
  if (!opDef) return false;
  return normalizeValue(condition.field, opDef.value, condition.value).ok;
}

// ── MongoDB translation ──────────────────────────────────────────────────────

export interface QueryOptions {
  now?: Date;
  /** Turns an id string into whatever the id fields store. Aggregations need real ObjectIds; plain finds cast for you. */
  toId?: (id: string) => unknown;
}

type Clause = Record<string, unknown>;

function agentClause(path: string, op: FilterOp, values: string[], toId: (id: string) => unknown): Clause {
  const ids = values.filter((value) => value !== UNASSIGNED).map(toId);
  const includesNobody = values.includes(UNASSIGNED);

  if (op === "nin") {
    if (ids.length && includesNobody) return { [path]: { $nin: ids, $ne: null } };
    if (ids.length) return { [path]: { $nin: ids } };
    return { [path]: { $ne: null } };
  }
  if (ids.length && includesNobody) return { $or: [{ [path]: { $in: ids } }, { [path]: null }] };
  if (ids.length) return { [path]: { $in: ids } };
  return { [path]: null }; // null also matches a missing field
}

/** The MongoDB clause for one condition. Returns null for a condition that does not narrow anything. */
export function conditionToQuery(condition: FilterCondition, options: QueryOptions = {}): Clause | null {
  const now = options.now ?? new Date();
  const toId = options.toId ?? ((id: string) => id);
  const list = Array.isArray(condition.value) ? condition.value : [];
  const number = typeof condition.value === "number" ? condition.value : 0;

  switch (condition.field) {
    case "source":
      return { leadSource: condition.op === "nin" ? { $nin: list } : { $in: list } };
    case "status":
      return { status: condition.op === "nin" ? { $nin: list } : { $in: list } };
    case "crmInCharge":
      return agentClause("crmInChargeId", condition.op, list, toId);
    case "addedBy":
      return agentClause("leadAddedBy", condition.op, list, toId);

    case "country": {
      // Matches the lead's country code (typed country, else the phone number's country). Older saved filters hold
      // names ("Bangladesh"); those are turned into codes. "No country" is a lead whose country is not known.
      if (condition.op === "in" || condition.op === "nin") {
        const codes: (string | null)[] = list.map((item) => (item === NO_COUNTRY ? null : filterValueToCode(item)));
        if (codes.length === 0) return null;
        return { countryCode: condition.op === "nin" ? { $nin: codes } : { $in: codes } };
      }
      if (condition.op === "contains") {
        const text = String(condition.value ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return { country: { $regex: text, $options: "i" } };
      }
      // "Empty" means the country is not known at all (nothing typed and no recognisable phone number)
      return condition.op === "empty" ? { countryCode: null } : { countryCode: { $ne: null } };
    }

    case "followUps": {
      // A lead with no followUpCount at all has never been followed up, so it counts as 0.
      if (condition.op === "eq") return number === 0 ? { followUpCount: { $in: [0, null] } } : { followUpCount: number };
      if (condition.op === "gte") return number <= 0 ? null : { followUpCount: { $gte: number } };
      return { $or: [{ followUpCount: { $lte: number } }, { followUpCount: null }] };
    }

    case "lastFollowUp": {
      if (condition.op === "never") return { lastFollowUpAt: null };
      const cutoff = new Date(now.getTime() - number * DAY_MS);
      if (condition.op === "within") return { lastFollowUpAt: { $gte: cutoff } };
      return { $or: [{ lastFollowUpAt: null }, { lastFollowUpAt: { $lt: cutoff } }] };
    }

    case "appliedAgain":
      return condition.op === "yes" ? { reapplyCount: { $gt: 0 } } : { reapplyCount: { $in: [0, null] } };

    case "trialClass": {
      if (condition.op === "scheduled") return { trialClassDate: { $ne: null } };
      if (condition.op === "notScheduled") return { trialClassDate: null };
      if (condition.op === "upcoming") return { trialClassDate: { $gte: now } };
      return { trialClassDate: { $lt: now } }; // overdue; a missing date never compares as earlier
    }
  }
}

/** All conditions as a list of clauses to AND together. */
export function conditionsToQuery(conditions: readonly FilterCondition[], options: QueryOptions = {}): Clause[] {
  return conditions.map((condition) => conditionToQuery(condition, options)).filter((clause): clause is Clause => clause !== null);
}

// ── Plain-language summary ───────────────────────────────────────────────────

export interface DescribeLabels {
  /** Label for one value of a fixed-choice field, e.g. ("source", "website") -> "Website". */
  option: (field: FilterField, value: string) => string;
  agent: (id: string) => string;
}

function listText(values: string[]): string {
  const shown = values.slice(0, 3).join(", ");
  return values.length > 3 ? `${shown} +${values.length - 3}` : shown;
}

/** A short phrase for a filter chip, e.g. "Source: WhatsApp, Website" or "No follow-up in 7 days". */
export function describeCondition(condition: FilterCondition, labels: DescribeLabels): string {
  const fieldLabel = FILTER_FIELD_MAP[condition.field].label;
  const list = Array.isArray(condition.value) ? condition.value : [];
  const named = list.map((value) =>
    condition.field === "crmInCharge" || condition.field === "addedBy"
      ? value === UNASSIGNED
        ? condition.field === "addedBy"
          ? "System"
          : "Unassigned"
        : labels.agent(value)
      : condition.field === "country"
        ? value === NO_COUNTRY
          ? "No country"
          : countryName(filterValueToCode(value))
        : labels.option(condition.field, value)
  );

  switch (condition.op) {
    case "in":
      return `${fieldLabel}: ${listText(named)}`;
    case "nin":
      return `${fieldLabel} not: ${listText(named)}`;
    case "contains":
      return `Country contains "${condition.value}"`;
    case "empty":
      return "Country is unknown";
    case "notEmpty":
      return "Country is known";
    case "eq":
      return `Follow-ups = ${condition.value}`;
    case "gte":
      return `Follow-ups ≥ ${condition.value}`;
    case "lte":
      return `Follow-ups ≤ ${condition.value}`;
    case "never":
      return "Never followed up";
    case "within":
      return `Followed up in the last ${condition.value} days`;
    case "notWithin":
      return `No follow-up in ${condition.value} days`;
    case "yes":
      return "Applied again";
    case "no":
      return "Has not applied again";
    case "scheduled":
      return "Trial scheduled";
    case "notScheduled":
      return "No trial scheduled";
    case "upcoming":
      return "Trial upcoming";
    case "overdue":
      return "Trial overdue";
  }
}

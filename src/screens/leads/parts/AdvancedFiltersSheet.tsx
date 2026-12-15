import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { LEAD_SOURCES, LEAD_SOURCE_META, LEAD_STATUSES, LEAD_STATUS_LABELS } from "@/screens/leads/lib/lead-config";
import {
  FILTER_FIELDS,
  FILTER_FIELD_MAP,
  MAX_CONDITIONS,
  UNASSIGNED,
  defaultFilterValue,
  getOpDef,
  isConditionComplete,
  newCondition,
  type FilterCondition,
  type FilterField,
  type FilterOp,
  type FilterValueKind,
} from "@/screens/leads/lib/lead-filters";
import { COUNTRIES, flagEmoji } from "@/screens/leads/lib/countries";
import { UNKNOWN_COUNTRY, countryName, filterValueToCode } from "@/screens/leads/lib/lead-country";
import type { CountryCount, CrmAgent } from "@/screens/leads/lib/types";
import { AgentPickerSheet } from "@/screens/leads/parts/AgentSheets";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, Card, Chip, Icon, IconButton, Input, MultiSelect, Row, Select, Sheet, T } from "@/ui";

/** Switching operators keeps what was typed when the new operator takes the same kind of value */
function withOperator(condition: FilterCondition, op: FilterOp): FilterCondition {
  const oldKind = getOpDef(condition.field, condition.op)?.value;
  const newKind = getOpDef(condition.field, op)?.value;
  if (!newKind || newKind === "none") return { field: condition.field, op };
  if (newKind === oldKind) return { ...condition, op };
  return { field: condition.field, op, value: defaultFilterValue(newKind) };
}

const nobodyLabel = (field: FilterField) => (field === "addedBy" ? "System (no staff member)" : "Unassigned");

/** Tap-to-toggle chips for a short fixed list (sources, statuses) */
function OptionChips({ field, selected, onChange }: { field: FilterField; selected: string[]; onChange: (next: string[]) => void }) {
  const options =
    field === "source"
      ? LEAD_SOURCES.map((value) => ({ value: value as string, label: `${LEAD_SOURCE_META[value].emoji} ${LEAD_SOURCE_META[value].label}` }))
      : LEAD_STATUSES.map((value) => ({ value: value as string, label: LEAD_STATUS_LABELS[value] }));
  return (
    <Row wrap gap={6}>
      {options.map((option) => {
        const on = selected.includes(option.value);
        return <Chip key={option.value} label={option.label} icon={on ? "check" : undefined} selected={on} onPress={() => onChange(on ? selected.filter((value) => value !== option.value) : [...selected, option.value])} />;
      })}
    </Row>
  );
}

interface ValueEditorProps {
  condition: FilterCondition;
  kind: FilterValueKind;
  agents: CrmAgent[];
  countries?: CountryCount[];
  onChange: (value: FilterCondition["value"]) => void;
  onPickAgents: () => void;
}

/** Countries with lead counts first (as the server counted them), then every other country */
function countryOptions(counts: CountryCount[] | undefined, selected: string[]) {
  const seen = new Set<string>();
  const options: { value: string; label: string }[] = [];
  for (const row of counts ?? []) {
    seen.add(row.country);
    options.push({ value: row.country, label: `${row.country === UNKNOWN_COUNTRY ? "❔" : flagEmoji(row.country)} ${row.label || countryName(row.country)} (${row.count})` });
  }
  for (const value of selected) {
    const code = filterValueToCode(value);
    if (!seen.has(value) && !seen.has(code)) {
      seen.add(value);
      options.push({ value, label: value === UNKNOWN_COUNTRY ? "Unknown" : countryName(code) });
    }
  }
  if (!seen.has(UNKNOWN_COUNTRY)) options.push({ value: UNKNOWN_COUNTRY, label: "❔ Unknown" });
  for (const country of COUNTRIES) if (!seen.has(country.iso)) options.push({ value: country.iso, label: `${flagEmoji(country.iso)} ${country.name}` });
  return options;
}

function ValueEditor({ condition, kind, agents, countries, onChange, onPickAgents }: ValueEditorProps) {
  const { c } = useTheme();
  const list = Array.isArray(condition.value) ? condition.value : [];

  switch (kind) {
    case "none":
      return null;
    case "options":
      return <OptionChips field={condition.field} selected={list} onChange={onChange} />;
    case "agents": {
      const names = list.map((id) => (id === UNASSIGNED ? nobodyLabel(condition.field) : (agents.find((agent) => agent._id === id)?.fullName ?? "Unknown")));
      return (
        <Pressable
          onPress={onPickAgents}
          accessibilityRole="button"
          style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.inputBg }}
        >
          <Icon name="users" size={16} color={c.textFaint} />
          <Text numberOfLines={1} style={{ flex: 1, color: names.length ? c.text : c.placeholder, fontSize: 14 }}>
            {names.length === 0 ? "Choose people…" : names.length <= 2 ? names.join(", ") : `${names.length} people`}
          </Text>
          <Icon name="chevron-right" size={16} color={c.textFaint} />
        </Pressable>
      );
    }
    case "countries":
      return <MultiSelect<string> values={list} options={countryOptions(countries, list)} onChange={onChange} searchable title="Countries" placeholder="Choose countries…" />;
    case "text":
      return <Input value={typeof condition.value === "string" ? condition.value : ""} onChangeText={onChange} placeholder="e.g. Saudi Arabia" maxLength={80} autoCapitalize="words" />;
    case "count":
    case "days":
      return (
        <Row gap={10}>
          <Input
            value={typeof condition.value === "number" ? String(condition.value) : ""}
            onChangeText={(text) => {
              const digits = text.replace(/\D/g, "");
              onChange(digits === "" ? undefined : Number(digits));
            }}
            keyboardType="number-pad"
            maxLength={6}
            accessibilityLabel={kind === "days" ? "Number of days" : "Number of follow-ups"}
            containerStyle={{ width: 120 }}
          />
          <T color="muted">{kind === "days" ? "days" : "times"}</T>
        </Row>
      );
  }
}

interface AdvancedFiltersSheetProps {
  visible: boolean;
  conditions: FilterCondition[];
  agents: CrmAgent[];
  countries?: CountryCount[];
  onApply: (next: FilterCondition[]) => void;
  onClose: () => void;
}

/** "More filters": a list of conditions a lead must all match, built from the server's whitelist of fields */
export function AdvancedFiltersSheet({ visible, conditions, agents, countries, onApply, onClose }: AdvancedFiltersSheetProps) {
  const { c } = useTheme();
  const [draft, setDraft] = useState<FilterCondition[]>(conditions);
  const [picking, setPicking] = useState<number | null>(null);

  // Every opening starts from the filters in force
  useEffect(() => {
    if (visible) setDraft(conditions);
  }, [visible, conditions]);

  const unused = useMemo(() => FILTER_FIELDS.filter((def) => !draft.some((condition) => condition.field === def.field)), [draft]);
  const allComplete = draft.every(isConditionComplete);

  const update = (index: number, next: FilterCondition) => setDraft((rows) => rows.map((row, i) => (i === index ? next : row)));
  const remove = (index: number) => setDraft((rows) => rows.filter((_, i) => i !== index));
  const pickingRow = picking !== null ? draft[picking] : undefined;

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="More filters"
      subtitle="A lead is shown only when it matches every filter you add."
      full
      footer={
        <Row>
          <Button title="Clear all" variant="secondary" block style={{ flex: 1 }} disabled={draft.length === 0} onPress={() => setDraft([])} />
          <Button title="Show matching leads" block style={{ flex: 1.4 }} disabled={!allComplete} onPress={() => onApply(draft)} />
        </Row>
      }
    >
      {draft.length === 0 ? (
        <View style={{ alignItems: "center", gap: 6, padding: 20, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong }}>
          <Icon name="sliders" size={22} color={c.textFaint} />
          <T variant="bodyStrong">No extra filters yet</T>
          <T variant="small" color="muted" center>
            Pick what to filter by below, for example leads that came from the website, or went quiet for a week.
          </T>
        </View>
      ) : null}

      {draft.map((condition, index) => {
        const fieldDef = FILTER_FIELD_MAP[condition.field];
        const opDef = getOpDef(condition.field, condition.op);
        return (
          <Card key={condition.field} padding={12} style={{ gap: 10 }}>
            <Row align="flex-start" gap={8}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="bodyStrong">{fieldDef.label}</T>
                <T variant="caption" color="muted">
                  {fieldDef.hint}
                </T>
              </View>
              <IconButton icon="x" size={38} accessibilityLabel={`Remove ${fieldDef.label} filter`} onPress={() => remove(index)} />
            </Row>
            {fieldDef.ops.length > 1 ? (
              <Select<FilterOp>
                value={condition.op}
                title={`${fieldDef.label} condition`}
                options={fieldDef.ops.map((op) => ({ value: op.op, label: op.label }))}
                onChange={(op) => update(index, withOperator(condition, op))}
              />
            ) : null}
            {opDef ? <ValueEditor condition={condition} kind={opDef.value} agents={agents} countries={countries} onChange={(value) => update(index, { ...condition, value })} onPickAgents={() => setPicking(index)} /> : null}
            {!isConditionComplete(condition) ? (
              <T variant="caption" color="warning" weight="600">
                Fill this in, or remove it, to apply.
              </T>
            ) : null}
          </Card>
        );
      })}

      {unused.length > 0 && draft.length < MAX_CONDITIONS ? (
        <View style={{ gap: 8 }}>
          <T variant="label" color="faint">
            Add a filter
          </T>
          {unused.map((def) => (
            <Pressable
              key={def.field}
              onPress={() => setDraft((rows) => [...rows, newCondition(def.field)])}
              accessibilityRole="button"
              android_ripple={{ color: c.border }}
              style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border }}
            >
              <Icon name="plus" size={16} color={c.primary} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">{def.label}</T>
                <T variant="caption" color="muted">
                  {def.hint}
                </T>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      <AgentPickerSheet
        visible={picking !== null && !!pickingRow}
        title={pickingRow ? FILTER_FIELD_MAP[pickingRow.field].label : "Staff"}
        agents={agents}
        selected={pickingRow && Array.isArray(pickingRow.value) ? pickingRow.value : []}
        nobodyLabel={pickingRow ? nobodyLabel(pickingRow.field) : "Unassigned"}
        onChange={(next) => {
          if (picking !== null && pickingRow) update(picking, { ...pickingRow, value: next });
        }}
        onClose={() => setPicking(null)}
      />
    </Sheet>
  );
}

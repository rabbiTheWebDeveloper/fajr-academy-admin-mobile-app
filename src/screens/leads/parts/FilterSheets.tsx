import React, { useState } from "react";
import { Pressable, View } from "react-native";

import {
  DATE_FIELDS,
  DATE_PRESETS,
  MAX_SAVED_VIEWS,
  MAX_VIEW_NAME,
  SORT_OPTIONS,
  applySavedView,
  getDateRangeForPreset,
  pickViewFilters,
  type DateField,
  type LeadFilterState,
  type SortBy,
  type SortOrder,
} from "@/screens/leads/lib/lead-filter-state";
import { useSavedViews, writeSavedViews } from "@/screens/leads/lib/saved-views";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Button, DateField as DatePicker, Icon, IconButton, Input, Row, Segmented, Select, Sheet, T } from "@/ui";

interface FilterSheetProps {
  visible: boolean;
  value: LeadFilterState;
  onChange: (next: LeadFilterState) => void;
  onClose: () => void;
}

/** The date range: quick presets, or two dates of your own, and which of the lead's dates it applies to */
export function DateFilterSheet({ visible, value, onChange, onClose }: FilterSheetProps) {
  const { c } = useTheme();

  const choosePreset = (preset: string) => {
    const range = getDateRangeForPreset(preset);
    onChange({ ...value, datePreset: preset, startDate: range.start, endDate: range.end });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Date range" footer={<Button title="Done" block onPress={onClose} />}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {DATE_PRESETS.map((preset) => {
          const on = value.datePreset === preset.value;
          return (
            <Pressable
              key={preset.value}
              onPress={() => choosePreset(preset.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={{ width: "48%", flexGrow: 1, minHeight: 44, justifyContent: "center", paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.surface }}
            >
              <T variant="bodyStrong" color={on ? "primary" : "text"}>
                {preset.label}
              </T>
            </Pressable>
          );
        })}
      </View>

      <T variant="label" color="faint">
        Or pick your own dates
      </T>
      <Row gap={10} align="flex-start">
        <DatePicker
          label="From"
          value={value.startDate}
          max={value.endDate || undefined}
          clearable
          onChange={(startDate) => onChange({ ...value, datePreset: "custom", startDate })}
          containerStyle={{ flex: 1 }}
        />
        <DatePicker
          label="To"
          value={value.endDate}
          min={value.startDate || undefined}
          clearable
          onChange={(endDate) => onChange({ ...value, datePreset: "custom", endDate })}
          containerStyle={{ flex: 1 }}
        />
      </Row>

      <Select<DateField> label="Filter by" value={value.dateField} options={DATE_FIELDS.map((field) => ({ value: field.value, label: field.label }))} onChange={(dateField) => onChange({ ...value, dateField })} />
    </Sheet>
  );
}

/** Which order the list comes in */
export function SortSheet({ visible, value, onChange, onClose }: FilterSheetProps) {
  const { c } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title="Sort leads" footer={<Button title="Done" block onPress={onClose} />}>
      <View style={{ gap: 4 }}>
        {SORT_OPTIONS.map((option) => {
          const on = value.sortBy === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange({ ...value, sortBy: option.value as SortBy })}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              android_ripple={{ color: c.border }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 46, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: on ? c.primarySoft : "transparent" }}
            >
              <T variant="bodyStrong" color={on ? "primary" : "text"} style={{ flex: 1 }}>
                {option.label}
              </T>
              {on ? <Icon name="check" size={18} color={c.primary} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Segmented<SortOrder>
        value={value.sortOrder}
        onChange={(sortOrder) => onChange({ ...value, sortOrder })}
        options={[
          { value: "desc", label: "Descending", icon: "arrow-down" },
          { value: "asc", label: "Ascending", icon: "arrow-up" },
        ]}
      />
    </Sheet>
  );
}

/** Named sets of filters kept on this phone, so a view used every day is one tap */
export function SavedViewsSheet({ visible, value, onChange, onClose, canSave }: FilterSheetProps & { canSave: boolean }) {
  const { c } = useTheme();
  const views = useSavedViews();
  const [name, setName] = useState("");
  const full = views.length >= MAX_SAVED_VIEWS;

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed || full) return;
    writeSavedViews([...views, { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: trimmed.slice(0, MAX_VIEW_NAME), filters: pickViewFilters(value) }]);
    setName("");
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Saved filters" subtitle="Kept on this phone. Tap one to use it again.">
      {views.length === 0 ? (
        <View style={{ padding: 16, borderRadius: radius.md, borderWidth: 1, borderStyle: "dashed", borderColor: c.borderStrong }}>
          <T variant="small" color="muted" center>
            Nothing saved yet.
          </T>
        </View>
      ) : (
        <View style={{ gap: 2 }}>
          {views.map((view) => (
            <Row key={view.id} gap={4}>
              <Pressable
                onPress={() => {
                  onChange(applySavedView(value, view));
                  onClose();
                }}
                accessibilityRole="button"
                android_ripple={{ color: c.border }}
                style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, paddingHorizontal: 10, borderRadius: radius.md }}
              >
                <Icon name="bookmark" size={15} color={c.primary} />
                <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                  {view.name}
                </T>
              </Pressable>
              <IconButton icon="trash-2" size={40} accessibilityLabel={`Delete saved filter ${view.name}`} onPress={() => writeSavedViews(views.filter((item) => item.id !== view.id))} />
            </Row>
          ))}
        </View>
      )}

      <View style={{ gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.border }}>
        <Input value={name} onChangeText={setName} maxLength={MAX_VIEW_NAME} placeholder="Name these filters…" accessibilityLabel="Name for the saved filters" disabled={!canSave} onSubmitEditing={save} returnKeyType="done" />
        <Button title="Save current filters" icon="bookmark" block disabled={!canSave || !name.trim() || full} onPress={save} />
        {!canSave ? (
          <T variant="caption" color="muted">
            Choose some filters first.
          </T>
        ) : null}
        {full ? (
          <T variant="caption" color="warning">
            You can keep {MAX_SAVED_VIEWS}. Delete one to add another.
          </T>
        ) : null}
      </View>
    </Sheet>
  );
}

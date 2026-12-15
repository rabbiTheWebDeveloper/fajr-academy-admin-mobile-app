import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, TextInput, View, type StyleProp, type ViewStyle } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/theme/ThemeContext";
import { radius, toneColors, type Tone } from "@/theme/palette";
import { Button, Row, T, type IconName } from "@/ui/core";
import { Field, type Option } from "@/ui/forms";
import { useInTabs } from "@/ui/Screen";
import { Sheet } from "@/ui/Sheet";

/* ───────────────────────── Scrolling tab strip ───────────────────────── */

interface TabsProps<V extends string> {
  value: V;
  onChange: (value: V) => void;
  options: { value: V; label: string; icon?: IconName; count?: number }[];
  style?: StyleProp<ViewStyle>;
}

/**
 * Page tabs that scroll sideways: for 4 or more tabs, or long labels (use <Segmented> for 2–3 short ones).
 * Put it in <Screen header={…}> to keep it pinned above the scrolling content.
 */
export function Tabs<V extends string>({ value, onChange, options, style }: TabsProps<V>) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border }, style]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 10, gap: 2 }}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 46, borderBottomWidth: 2.5, borderBottomColor: active ? c.primary : "transparent" }}
            >
              {option.icon ? <Feather name={option.icon} size={15} color={active ? c.primary : c.textFaint} /> : null}
              <Text style={{ color: active ? c.primaryText : c.textMuted, fontSize: 13.5, fontWeight: active ? "700" : "600" }}>{option.label}</Text>
              {typeof option.count === "number" ? (
                <View style={{ minWidth: 20, paddingHorizontal: 6, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: active ? c.primarySoft : c.surfaceAlt }}>
                  <Text style={{ color: active ? c.primaryText : c.textMuted, fontSize: 10.5, fontWeight: "700" }}>{option.count}</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/** A sideways-scrolling row for filter chips / compact selects, so a filter bar never wraps into many lines */
export function FilterRow({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={[{ flexGrow: 0, marginHorizontal: -16 }, style]} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, alignItems: "center" }}>
      {children}
    </ScrollView>
  );
}

/* ───────────────────────── Floating action button ───────────────────────── */

/**
 * The round "+" button over the bottom-right corner: the page's main create action.
 * Render it as the last child of the screen's root (outside <Screen>'s scroll area), e.g.
 *
 *   <>
 *     <Screen>…</Screen>
 *     <Fab icon="plus" label="Add student" onPress={…} />
 *   </>
 */
export function Fab({ icon = "plus", label, onPress, tone = "primary" }: { icon?: IconName; label?: string; onPress: () => void; tone?: Tone }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const inTabs = useInTabs();
  const colors = toneColors(c, tone);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label || "Add"}
      android_ripple={{ color: "rgba(255,255,255,0.25)" }}
      style={{
        position: "absolute",
        right: 16,
        bottom: 16 + (inTabs ? 0 : insets.bottom),
        height: 54,
        minWidth: 54,
        paddingHorizontal: label ? 18 : 0,
        borderRadius: 27,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: colors.solid,
        elevation: 6,
        shadowColor: "#000",
        shadowOpacity: 0.25,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        overflow: "hidden",
      }}
    >
      <Feather name={icon} size={22} color="#ffffff" />
      {label ? <Text style={{ color: "#ffffff", fontSize: 14, fontWeight: "700" }}>{label}</Text> : null}
    </Pressable>
  );
}

/* ───────────────────────── Action menu ───────────────────────── */

export interface ActionItem {
  key: string;
  label: string;
  icon?: IconName;
  /** A second, smaller line */
  description?: string;
  destructive?: boolean;
  disabled?: boolean;
  /** Leave the item out (e.g. the role lacks the permission) */
  hidden?: boolean;
  onPress: () => void;
}

/**
 * A bottom sheet of actions: the app's stand-in for the website's "⋮" row menus and action button rows.
 *
 *   <ActionMenu visible={!!menuFor} onClose={() => setMenuFor(null)} title={menuFor?.fullName} actions={[
 *     { key: "edit", label: "Edit", icon: "edit-2", hidden: !can("student-crm", "update"), onPress: … },
 *     { key: "delete", label: "Delete", icon: "trash-2", destructive: true, onPress: … },
 *   ]} />
 */
export function ActionMenu({ visible, onClose, title, subtitle, actions }: { visible: boolean; onClose: () => void; title?: string; subtitle?: string; actions: ActionItem[] }) {
  const { c } = useTheme();
  const shown = actions.filter((action) => !action.hidden);
  return (
    <Sheet visible={visible} onClose={onClose} title={title || "Actions"} subtitle={subtitle} contentStyle={{ padding: 8, gap: 0 }}>
      {shown.map((action) => (
        <Pressable
          key={action.key}
          disabled={action.disabled}
          onPress={() => {
            onClose();
            // Let the sheet start closing before the action opens another sheet or dialog
            setTimeout(action.onPress, 60);
          }}
          accessibilityRole="button"
          android_ripple={{ color: c.border }}
          style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 12, paddingVertical: 13, borderRadius: radius.md, opacity: action.disabled ? 0.45 : 1 }}
        >
          <View style={{ width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: action.destructive ? c.dangerSoft : c.surfaceAlt }}>
            <Feather name={action.icon ?? "chevron-right"} size={17} color={action.destructive ? c.danger : c.textMuted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: action.destructive ? c.dangerText : c.text, fontSize: 14.5, fontWeight: "600" }}>{action.label}</Text>
            {action.description ? (
              <T variant="small" color="muted">
                {action.description}
              </T>
            ) : null}
          </View>
        </Pressable>
      ))}
      {shown.length === 0 ? (
        <T color="muted" center style={{ padding: 20 }}>
          No actions available for your role.
        </T>
      ) : null}
    </Sheet>
  );
}

/* ───────────────────────── Multi-select ───────────────────────── */

interface MultiSelectProps<V extends string | number> {
  label?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  values: V[];
  options: Option<V>[];
  onChange: (values: V[]) => void;
  placeholder?: string;
  title?: string;
  disabled?: boolean;
  searchable?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

/** A dropdown that takes several choices: shows "3 selected" (or the labels) and opens a sheet of checkboxes */
export function MultiSelect<V extends string | number = string>({ label, required, hint, error, values, options, onChange, placeholder = "Select…", title, disabled, searchable, containerStyle }: MultiSelectProps<V>) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = options.filter((option) => values.includes(option.value));
  const summary = chosen.length === 0 ? "" : chosen.length <= 2 ? chosen.map((option) => option.label).join(", ") : `${chosen.length} selected`;
  const showSearch = searchable ?? options.length > 8;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((option) => option.label.toLowerCase().includes(q) || option.description?.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const toggle = (value: V) => onChange(values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);

  return (
    <Field label={label} required={required} hint={hint} error={error} style={containerStyle}>
      <Pressable
        disabled={disabled}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: disabled ? c.surfaceAlt : c.inputBg, opacity: disabled ? 0.7 : 1 }}
      >
        <Text numberOfLines={1} style={{ flex: 1, color: summary ? c.text : c.placeholder, fontSize: 14 }}>
          {summary || placeholder}
        </Text>
        <Feather name="chevron-down" size={16} color={c.textFaint} />
      </Pressable>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={title || label || "Select"}
        subtitle={`${chosen.length} selected`}
        scroll={false}
        footer={
          <Row>
            <Button title="Clear" variant="secondary" style={{ flex: 1 }} block onPress={() => onChange([])} />
            <Button title="Done" style={{ flex: 1 }} block onPress={() => setOpen(false)} />
          </Row>
        }
      >
        {showSearch ? (
          <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
            <SheetSearch value={query} onChangeText={setQuery} />
          </View>
        ) : null}
        <FlatList
          data={visible}
          keyExtractor={(item) => String(item.value)}
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: 420 }}
          contentContainerStyle={{ padding: 8 }}
          ListEmptyComponent={
            <T color="muted" center style={{ padding: 20 }}>
              Nothing matches.
            </T>
          }
          renderItem={({ item }) => {
            const on = values.includes(item.value);
            return (
              <Pressable disabled={item.disabled} onPress={() => toggle(item.value)} android_ripple={{ color: c.border }} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 10, paddingVertical: 11, borderRadius: radius.md, opacity: item.disabled ? 0.45 : 1 }}>
                <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: on ? c.primary : c.borderStrong, backgroundColor: on ? c.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
                  {on ? <Feather name="check" size={14} color="#ffffff" /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.text, fontSize: 14.5, fontWeight: on ? "700" : "500" }}>{item.label}</Text>
                  {item.description ? (
                    <T variant="small" color="muted">
                      {item.description}
                    </T>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />
      </Sheet>
    </Field>
  );
}

function SheetSearch({ value, onChangeText, placeholder = "Search" }: { value: string; onChangeText: (text: string) => void; placeholder?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, height: 44, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.borderStrong, backgroundColor: c.inputBg }}>
      <Feather name="search" size={16} color={c.textFaint} />
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={c.placeholder} autoCapitalize="none" autoCorrect={false} style={{ flex: 1, color: c.text, fontSize: 14, paddingVertical: 8 }} />
      {value ? (
        <Pressable onPress={() => onChangeText("")} hitSlop={10} accessibilityLabel="Clear search">
          <Feather name="x" size={16} color={c.textFaint} />
        </Pressable>
      ) : null}
    </View>
  );
}

/* ───────────────────────── Server-searched select ───────────────────────── */

interface AsyncSelectProps<V extends string | number> {
  label?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  /** The chosen option (the caller keeps the whole option, so its label can be shown without a lookup) */
  value: Option<V> | null;
  onChange: (option: Option<V> | null) => void;
  /** Called with what was typed ("" when the sheet opens). Return the matching options from the server. */
  search: (query: string) => Promise<Option<V>[]>;
  placeholder?: string;
  searchPlaceholder?: string;
  title?: string;
  icon?: IconName;
  disabled?: boolean;
  clearable?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * A dropdown whose options come from the server as the person types: for picking one student, teacher or
 * user out of thousands (the website's searchable comboboxes).
 *
 *   <AsyncSelect label="Student" value={student} onChange={setStudent}
 *     search={async (q) => (await api.get("/api/students", { search: q, limit: 20 })).students.map((s) => ({ value: s._id, label: s.fullName, description: s.studentId }))} />
 */
export function AsyncSelect<V extends string | number = string>({ label, required, hint, error, value, onChange, search, placeholder = "Search and select…", searchPlaceholder = "Type to search", title, icon = "search", disabled, clearable, containerStyle }: AsyncSelectProps<V>) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<Option<V>[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState("");
  const searchRef = useRef(search);
  searchRef.current = search;

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setLoading(true);
    const timer = setTimeout(
      () => {
        searchRef
          .current(query.trim())
          .then((found) => {
            if (!alive) return;
            setOptions(found);
            setFailed("");
          })
          .catch((e: unknown) => {
            if (alive) setFailed(e instanceof Error && e.message ? e.message : "Could not load the list.");
          })
          .finally(() => {
            if (alive) setLoading(false);
          });
      },
      query ? 350 : 0
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, query]);

  return (
    <Field label={label} required={required} hint={hint} error={error} style={containerStyle}>
      <Pressable
        disabled={disabled}
        onPress={() => {
          setQuery("");
          setOpen(true);
        }}
        accessibilityRole="button"
        style={{ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46, paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: error ? c.danger : c.borderStrong, backgroundColor: disabled ? c.surfaceAlt : c.inputBg, opacity: disabled ? 0.7 : 1 }}
      >
        <Feather name={icon} size={16} color={c.textFaint} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ color: value ? c.text : c.placeholder, fontSize: 14 }}>
            {value ? value.label : placeholder}
          </Text>
          {value?.description ? (
            <Text numberOfLines={1} style={{ color: c.textFaint, fontSize: 11.5 }}>
              {value.description}
            </Text>
          ) : null}
        </View>
        {clearable && value && !disabled ? (
          <Pressable onPress={() => onChange(null)} hitSlop={10} accessibilityLabel="Clear">
            <Feather name="x" size={16} color={c.textFaint} />
          </Pressable>
        ) : (
          <Feather name="chevron-down" size={16} color={c.textFaint} />
        )}
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={title || label || "Select"} scroll={false} full>
        <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
          <SheetSearch value={query} onChangeText={setQuery} placeholder={searchPlaceholder} />
        </View>
        {loading && options.length === 0 ? (
          <View style={{ padding: 28, alignItems: "center" }}>
            <ActivityIndicator color={c.primary} />
          </View>
        ) : (
          <FlatList
            data={options}
            keyExtractor={(item) => String(item.value)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 8 }}
            ListEmptyComponent={
              <T color={failed ? "danger" : "muted"} center style={{ padding: 24 }}>
                {failed || (query ? "Nothing matches your search." : "Nothing to choose from yet.")}
              </T>
            }
            renderItem={({ item }) => {
              const on = value?.value === item.value;
              return (
                <Pressable
                  disabled={item.disabled}
                  onPress={() => {
                    onChange(item);
                    setOpen(false);
                  }}
                  android_ripple={{ color: c.border }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 12, borderRadius: radius.md, backgroundColor: on ? c.primarySoft : "transparent", opacity: item.disabled ? 0.45 : 1 }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: on ? c.primaryText : c.text, fontSize: 14.5, fontWeight: on ? "700" : "500" }}>{item.label}</Text>
                    {item.description ? (
                      <T variant="small" color="muted">
                        {item.description}
                      </T>
                    ) : null}
                  </View>
                  {on ? <Feather name="check" size={18} color={c.primary} /> : null}
                </Pressable>
              );
            }}
          />
        )}
      </Sheet>
    </Field>
  );
}

/* ───────────────────────── Small layout helpers ───────────────────────── */

/**
 * Label/value pairs in two columns: for detail sheets ("Phone … / Joined … / Batch …").
 * Items whose value is empty are left out unless `showEmpty` is set.
 */
export function InfoGrid({ items, columns = 2, showEmpty, style }: { items: { label: string; value?: React.ReactNode; mono?: boolean; full?: boolean }[]; columns?: 1 | 2; showEmpty?: boolean; style?: StyleProp<ViewStyle> }) {
  const shown = items.filter((item) => showEmpty || (item.value !== undefined && item.value !== null && item.value !== ""));
  return (
    <View style={[{ flexDirection: "row", flexWrap: "wrap", rowGap: 12 }, style]}>
      {shown.map((item) => (
        <View key={item.label} style={{ width: item.full || columns === 1 ? "100%" : "50%", paddingRight: 10, gap: 2 }}>
          <T variant="caption" color="faint">
            {item.label}
          </T>
          {typeof item.value === "string" || typeof item.value === "number" ? (
            <T variant={item.mono ? "mono" : "bodyStrong"} selectable>
              {item.value}
            </T>
          ) : (
            (item.value ?? <T color="faint">—</T>)
          )}
        </View>
      ))}
    </View>
  );
}

/** A row of small buttons under a card or in a sheet footer that wraps instead of overflowing */
export function ButtonRow({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: "row", flexWrap: "wrap", gap: 8 }, style]}>{children}</View>;
}

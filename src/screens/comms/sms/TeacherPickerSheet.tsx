import React, { memo, useCallback, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Button, ErrorState, Icon, Row, SearchBar, Select, Sheet, SkeletonList, T, type Option } from "@/ui";

import type { TeacherOption } from "@/screens/comms/sms/types";

const TeacherRow = memo(function TeacherRow({ teacher, checked, onToggle }: { teacher: TeacherOption; checked: boolean; onToggle: (id: string) => void }) {
  const { c } = useTheme();
  const disabled = !teacher.phone;
  const details = [teacher.teacherId, teacher.category?.name, teacher.status !== "active" ? teacher.status : ""].filter(Boolean).join(" · ");
  return (
    <Pressable
      onPress={disabled ? undefined : () => onToggle(teacher._id)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      android_ripple={disabled ? undefined : { color: c.border }}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.md, backgroundColor: checked ? c.primarySoft : "transparent", opacity: disabled ? 0.5 : 1 }}
    >
      <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: checked ? c.primary : c.borderStrong, backgroundColor: checked ? c.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
        {checked ? <Icon name="check" size={14} color="#ffffff" /> : null}
      </View>
      {/* Initials only, as on the website: the recipients route does not apply the female-photos rule to `avatar` */}
      <Avatar name={teacher.fullName} size={34} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T variant="bodyStrong" numberOfLines={1}>
          {teacher.fullName}
        </T>
        <T variant="caption" color="muted" numberOfLines={1}>
          {details}
        </T>
        <T variant="mono" color={teacher.phone ? "muted" : "danger"} numberOfLines={1}>
          {teacher.phone ?? "No valid phone"}
        </T>
      </View>
    </Pressable>
  );
});

interface Props {
  visible: boolean;
  onClose: () => void;
  teachers: TeacherOption[];
  categories: { _id: string; name: string }[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}

/** Step 1 of Send SMS: tick teachers, with search, a category filter, "Select all shown" and "Clear" */
export function TeacherPickerSheet({ visible, onClose, teachers, categories, loading, error, onRetry, selected, onChange }: Props) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  const categoryOptions = useMemo<Option<string>[]>(() => [{ value: "all", label: "All categories" }, ...categories.map((cat) => ({ value: cat._id, label: cat.name }))], [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => {
      if (category !== "all" && t.category?._id !== category) return false;
      if (!q) return true;
      return t.fullName.toLowerCase().includes(q) || t.teacherId.toLowerCase().includes(q) || (t.phone || t.rawPhone).includes(q);
    });
  }, [teachers, search, category]);

  // Read the latest selection through refs so `toggle` keeps one identity and only the tapped row re-renders
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const toggle = useCallback((id: string) => {
    const next = new Set(selectedRef.current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChangeRef.current(next);
  }, []);

  const selectShown = () => {
    const next = new Set(selected);
    for (const t of filtered) if (t.phone) next.add(t._id);
    onChange(next);
  };

  const clearShown = () => {
    const next = new Set(selected);
    for (const t of filtered) next.delete(t._id);
    onChange(next);
  };

  let list: React.ReactNode;
  if (error) list = <ErrorState title="Could not load teachers" message={error} onRetry={onRetry} compact />;
  else if (loading) list = <SkeletonList count={6} style={{ padding: 14 }} />;
  else
    list = (
      <FlatList
        data={filtered}
        keyExtractor={(t) => t._id}
        extraData={selected}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={20}
        windowSize={9}
        contentContainerStyle={{ padding: 8 }}
        style={{ flex: 1 }}
        ListEmptyComponent={
          <T color="muted" center style={{ padding: 28 }}>
            {teachers.length ? "No teacher matches your search." : "No teachers found."}
          </T>
        }
        renderItem={({ item }) => <TeacherRow teacher={item} checked={selected.has(item._id)} onToggle={toggle} />}
      />
    );

  return (
    <Sheet visible={visible} onClose={onClose} title="Teachers" subtitle={`${selected.size} selected`} scroll={false} full footer={<Button title="Done" block onPress={onClose} />}>
      <View style={{ paddingHorizontal: 14, paddingTop: 12, gap: 10 }}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search name, ID or phone" />
        <Select compact value={category} options={categoryOptions} onChange={setCategory} title="Category" icon="filter" />
        <Row gap={8}>
          <Button title="Select all shown" size="sm" variant="secondary" icon="check-square" disabled={!teachers.length} onPress={selectShown} style={{ flex: 1 }} block />
          <Button title="Clear" size="sm" variant="secondary" icon="x" disabled={!selected.size} onPress={clearShown} style={{ flex: 1 }} block />
        </Row>
      </View>
      <View style={{ flex: 1 }}>{list}</View>
    </Sheet>
  );
}

import React, { useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Avatar, Icon, SearchBar, Sheet, T } from "@/ui";

import type { SupportAssignee } from "@/screens/ops/support/support-types";

interface AssignStaffSheetProps {
  visible: boolean;
  onClose: () => void;
  users: SupportAssignee[];
  /** The id assigned now, "" when unassigned */
  value: string;
  onPick: (userId: string) => void;
}

/** The website's "Assign coordinator / staff member" dropdown, as a searchable sheet */
export function AssignStaffSheet({ visible, onClose, users, value, onPick }: AssignStaffSheetProps) {
  const { c } = useTheme();
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? users.filter((u) => `${u.fullName} ${u.email} ${u.role}`.toLowerCase().includes(q)) : users;
  }, [users, query]);
  const rows = useMemo(() => [{ id: "", fullName: "— Unassigned —", email: "", role: "" }, ...matches], [matches]);

  const close = () => {
    setQuery("");
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={close} title="Assign coordinator" subtitle="Staff member who handles this ticket" scroll={false} full>
      <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search by name, email or role" />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id || "unassigned"}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 8 }}
        ListFooterComponent={
          matches.length === 0 ? (
            <T color="muted" center style={{ padding: 24 }}>
              {query.trim() ? "No staff member matches your search." : "No staff members to assign."}
            </T>
          ) : undefined
        }
        renderItem={({ item }) => {
          const on = item.id === value;
          return (
            <Pressable
              onPress={() => {
                close();
                if (!on) onPick(item.id);
              }}
              android_ripple={{ color: c.border }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderRadius: radius.md, backgroundColor: on ? c.primarySoft : "transparent" }}
            >
              {item.id ? <Avatar name={item.fullName} size={34} /> : <Icon name="user-x" size={20} color={c.warning} style={{ width: 34, textAlign: "center" }} />}
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong" color={on ? "primary" : item.id ? "text" : "warning"} numberOfLines={1}>
                  {item.fullName}
                </T>
                {item.id ? (
                  <T variant="small" color="muted" numberOfLines={1}>
                    {item.role} · {item.email}
                  </T>
                ) : null}
              </View>
              {on ? <Icon name="check" size={18} color={c.primary} /> : null}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

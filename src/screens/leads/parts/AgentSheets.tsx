import React, { useMemo, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { UNASSIGNED } from "@/screens/leads/lib/lead-filters";
import type { CrmAgent } from "@/screens/leads/lib/types";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Badge, Button, Icon, Row, SearchBar, Sheet, T } from "@/ui";

/*
 * The CRM agent list is every active user account, which can run into the thousands, so both pickers render it
 * with a FlatList inside a full-height sheet rather than all at once.
 */

const matches = (agent: CrmAgent, query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [agent.fullName, agent.role, agent.designation, agent.email].some((value) => value?.toLowerCase().includes(q));
};

function Initial({ name, muted }: { name: string; muted?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: muted ? c.surfaceAlt : c.primarySoft }}>
      <Text style={{ color: muted ? c.textMuted : c.primaryText, fontWeight: "800", fontSize: 12 }}>{name}</Text>
    </View>
  );
}

interface AssignSheetProps {
  /** The lead being assigned, or null when closed */
  leadName: string | null;
  currentId: string | null;
  agents: CrmAgent[];
  onClose: () => void;
  /** "" leaves the lead unassigned */
  onPick: (agentId: string) => void;
}

/** "Assign CRM Agent": one person for one lead, or nobody */
export function AssignSheet({ leadName, currentId, agents, onClose, onPick }: AssignSheetProps) {
  const { c } = useTheme();
  const [query, setQuery] = useState("");
  const visible = useMemo(() => agents.filter((agent) => matches(agent, query)), [agents, query]);

  const close = () => {
    setQuery("");
    onClose();
  };

  return (
    <Sheet visible={leadName !== null} onClose={close} title="Assign CRM Agent" subtitle={`${leadName ?? ""} · ${agents.length} users`} scroll={false} full>
      <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search user by name or role..." />
      </View>
      <FlatList
        data={visible}
        keyExtractor={(item) => item._id}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        contentContainerStyle={{ padding: 8, gap: 2 }}
        ListHeaderComponent={
          <Pressable
            onPress={() => {
              setQuery("");
              onPick("");
            }}
            accessibilityRole="button"
            android_ripple={{ color: c.border }}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 50, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: !currentId ? c.primarySoft : "transparent" }}
          >
            <Initial name="—" muted />
            <T variant="bodyStrong" color="muted" style={{ flex: 1 }}>
              Leave Unassigned
            </T>
            {!currentId ? <Icon name="check" size={17} color={c.primary} /> : null}
          </Pressable>
        }
        ListEmptyComponent={
          <T color="muted" center style={{ padding: 24 }}>
            No one found.
          </T>
        }
        renderItem={({ item }) => {
          const selected = item._id === currentId;
          return (
            <Pressable
              onPress={() => {
                setQuery("");
                onPick(item._id);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              android_ripple={{ color: c.border }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 10, borderRadius: radius.md, backgroundColor: selected ? c.primarySoft : "transparent" }}
            >
              <Initial name={item.fullName?.[0]?.toUpperCase() || "U"} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T variant="bodyStrong" color={selected ? "primary" : "text"} numberOfLines={1}>
                  {item.fullName}
                </T>
                <T variant="caption" color="faint" style={{ textTransform: "capitalize" }}>
                  {item.role || item.designation || "Staff"}
                </T>
              </View>
              {selected ? <Icon name="check" size={17} color={c.primary} /> : null}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

interface AgentPickerSheetProps {
  visible: boolean;
  title: string;
  agents: CrmAgent[];
  /** Agent ids, plus UNASSIGNED for "nobody" */
  selected: string[];
  /** What "nobody" is called: "Unassigned" for the CRM in-charge, "System (no staff member)" for added by */
  nobodyLabel: string;
  onChange: (next: string[]) => void;
  onClose: () => void;
}

/** A searchable checklist of staff, for the CRM in-charge and added-by filters */
export function AgentPickerSheet({ visible, title, agents, selected, nobodyLabel, onChange, onClose }: AgentPickerSheetProps) {
  const { c } = useTheme();
  const [query, setQuery] = useState("");
  const items = useMemo(() => {
    const everyone = [{ id: UNASSIGNED, label: nobodyLabel, hint: "" }, ...agents.map((agent) => ({ id: agent._id, label: agent.fullName, hint: agent.role || "" }))];
    const q = query.trim().toLowerCase();
    return q ? everyone.filter((item) => `${item.label} ${item.hint}`.toLowerCase().includes(q)) : everyone;
  }, [agents, nobodyLabel, query]);

  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id]);
  const close = () => {
    setQuery("");
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title={title}
      subtitle={`${selected.length} selected`}
      scroll={false}
      full
      footer={
        <Row>
          <Button title="Clear" variant="secondary" block style={{ flex: 1 }} disabled={selected.length === 0} onPress={() => onChange([])} />
          <Button title="Done" block style={{ flex: 1 }} onPress={close} />
        </Row>
      }
    >
      <View style={{ paddingHorizontal: 14, paddingTop: 12 }}>
        <SearchBar value={query} onChangeText={setQuery} placeholder="Search staff…" />
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        contentContainerStyle={{ padding: 8 }}
        ListEmptyComponent={
          <T color="muted" center style={{ padding: 24 }}>
            No one found.
          </T>
        }
        renderItem={({ item }) => {
          const on = selected.includes(item.id);
          return (
            <Pressable
              onPress={() => toggle(item.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              android_ripple={{ color: c.border }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 10, borderRadius: radius.md }}
            >
              <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: on ? c.primary : c.borderStrong, backgroundColor: on ? c.primary : "transparent", alignItems: "center", justifyContent: "center" }}>
                {on ? <Icon name="check" size={14} color="#ffffff" /> : null}
              </View>
              <T variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {item.label}
              </T>
              {item.hint ? <Badge label={item.hint.toUpperCase()} tone="neutral" /> : null}
            </Pressable>
          );
        }}
      />
    </Sheet>
  );
}

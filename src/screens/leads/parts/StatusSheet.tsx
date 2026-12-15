import React from "react";
import { Pressable, View } from "react-native";

import { LEAD_STATUSES, type LeadStatus } from "@/screens/leads/lib/lead-config";
import { STATUS_META } from "@/screens/leads/lib/lead-meta";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Icon, IconChip, Sheet, T } from "@/ui";

interface StatusSheetProps {
  /** The lead's name, or null when closed */
  leadName: string | null;
  current: LeadStatus | null;
  onClose: () => void;
  onPick: (status: LeadStatus) => void;
}

/** "Update Lead Status": every pipeline stage with what it means */
export function StatusSheet({ leadName, current, onClose, onPick }: StatusSheetProps) {
  const { c } = useTheme();
  return (
    <Sheet visible={leadName !== null} onClose={onClose} title="Update Lead Status" subtitle={leadName ?? ""} contentStyle={{ padding: 10, gap: 4 }}>
      {LEAD_STATUSES.map((status) => {
        const meta = STATUS_META[status];
        const isCurrent = status === current;
        return (
          <Pressable
            key={status}
            onPress={() => onPick(status)}
            accessibilityRole="button"
            accessibilityState={{ selected: isCurrent }}
            android_ripple={{ color: c.border }}
            style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: isCurrent ? c.primary : "transparent", backgroundColor: isCurrent ? c.primarySoft : "transparent" }}
          >
            <IconChip icon={meta.icon} tone={meta.tone} size={36} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T variant="bodyStrong">{meta.label}</T>
              <T variant="caption" color="faint" numberOfLines={2}>
                {meta.description}
              </T>
            </View>
            {isCurrent ? <Icon name="check" size={18} color={c.primary} /> : null}
          </Pressable>
        );
      })}
    </Sheet>
  );
}

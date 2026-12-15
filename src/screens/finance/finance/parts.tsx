import React from "react";
import { View } from "react-native";

import { useTheme } from "@/theme/ThemeContext";
import type { Tone } from "@/theme/palette";
import { Avatar, Badge, Icon, T, type IconName } from "@/ui";
import { roleLabel, statusLabel, userOf, type PaymentStatus, type PaymentUser } from "@/screens/finance/lib/finance-shared";

const STATUS_LOOK: Record<PaymentStatus, { tone: Tone; icon: IconName }> = {
  completed: { tone: "success", icon: "check-circle" },
  pending: { tone: "warning", icon: "clock" },
  refunded: { tone: "danger", icon: "rotate-ccw" },
  failed: { tone: "neutral", icon: "x-circle" },
  cancelled: { tone: "neutral", icon: "slash" },
};

/** The payment status as an icon and a word, so it never depends on colour alone */
export function PaymentStatusBadge({ status }: { status: string }) {
  const look = STATUS_LOOK[status as PaymentStatus] ?? STATUS_LOOK.failed;
  return <Badge label={statusLabel(status)} tone={look.tone} icon={look.icon} />;
}

/** Who did something to a payment and when: their photo (or initials), name and the time. `large` also shows the role. */
export function UserStamp({ label, icon, user, when, large }: { label: string; icon: IconName; user: PaymentUser | string | null | undefined; when: string; large?: boolean }) {
  const { c } = useTheme();
  const person = userOf(user);
  const name = person ? person.fullName || "Unknown user" : "";
  const size = large ? 36 : 26;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 }}>
      {person ? (
        <Avatar uri={person.avatar} name={name} size={size} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.surfaceAlt, alignItems: "center", justifyContent: "center" }}>
          <Icon name={icon} size={large ? 16 : 12} color={c.textMuted} />
        </View>
      )}
      <View style={{ flexShrink: 1, minWidth: 0 }}>
        <T variant={large ? "bodyStrong" : "smallStrong"} numberOfLines={1}>
          {person ? name : large ? "Not recorded" : "—"}
        </T>
        <T variant="caption" color="muted" numberOfLines={1}>
          {large && person?.role ? `${roleLabel(person.role)} · ` : ""}
          {label} {when}
        </T>
      </View>
    </View>
  );
}

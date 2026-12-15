import React from "react";
import { View } from "react-native";

import type { UserAccount } from "@/screens/system/roles/types";
import { Avatar, Badge, Card, IconButton, Row, T } from "@/ui";

/** One row of the website's users table: name and email, phone, assigned role and status */
function UserCardBase({ user, onPress }: { user: UserAccount; onPress: (user: UserAccount) => void }) {
  const inactive = user.isActive === false;
  return (
    <Card onPress={() => onPress(user)} style={{ gap: 10 }}>
      <Row gap={12}>
        <Avatar name={user.fullName} size={42} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T variant="bodyStrong" numberOfLines={1}>
            {user.fullName}
          </T>
          <T variant="small" color="muted" numberOfLines={1}>
            {user.email}
          </T>
          <T variant="small" color="faint" numberOfLines={1}>
            {[user.designation, user.department].filter(Boolean).join(" · ") || user.phone || "—"}
          </T>
        </View>
        <IconButton icon="more-vertical" accessibilityLabel={`Actions for ${user.fullName}`} onPress={() => onPress(user)} />
      </Row>
      <Row gap={8}>
        {user.employeeId ? <Badge label={user.employeeId} tone="primary" icon="hash" /> : <Badge label="No ID" tone="warning" />}
        <Badge label={user.role} tone="violet" icon="shield" />
        <Badge label={inactive ? "INACTIVE" : "ACTIVE"} tone={inactive ? "danger" : "success"} />
      </Row>
    </Card>
  );
}

export const UserCard = React.memo(UserCardBase);

/** A Bangladeshi number in the international form WhatsApp links need: "01712…" -> "8801712…" */
export function whatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (/^01\d{9}$/.test(digits)) return `88${digits}`;
  return digits;
}

import React, { useMemo } from "react";
import { Pressable, View } from "react-native";

import { getModulePermissionSummary } from "@/lib/permissions";
import { roleOverview } from "@/screens/system/roles/matrix";
import { SYSTEM_ROLE_NAMES, type Role } from "@/screens/system/roles/types";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Card, Icon, IconButton, IconChip, Row, T } from "@/ui";

interface RoleCardProps {
  role: Role;
  /** Opens the read-only CRUD grid */
  onView: (role: Role) => void;
  /** Opens the actions menu; left out when the person may neither edit nor delete */
  onMenu?: (role: Role) => void;
}

/** One row of the website's roles table: name, description, permission overview, users and status */
function RoleCardBase({ role, onView, onMenu }: RoleCardProps) {
  const { c } = useTheme();
  const perms = role.permissions || [];
  const overview = useMemo(() => roleOverview(role.permissions), [role.permissions]);
  const isSystem = SYSTEM_ROLE_NAMES.includes(role.name);

  return (
    <Card onPress={() => onView(role)} style={{ gap: 12 }}>
      <Row align="flex-start" gap={12}>
        <IconChip icon="shield" tone="primary" />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Row gap={6} wrap>
            <T variant="title" numberOfLines={1}>
              {role.name}
            </T>
            {isSystem ? <Badge label="System" tone="violet" /> : null}
          </Row>
          <T variant="small" color="muted" numberOfLines={2}>
            {role.description || "—"}
          </T>
        </View>
        {onMenu ? <IconButton icon="more-vertical" accessibilityLabel={`Actions for ${role.name}`} onPress={() => onMenu(role)} /> : null}
      </Row>

      {overview.isWildcard ? (
        <Badge label="Full Wildcard Access (*)" tone="violet" icon="star" />
      ) : (
        <View style={{ gap: 8 }}>
          <Row gap={6} wrap>
            {overview.activeModules.slice(0, 2).map((m) => {
              const s = getModulePermissionSummary(perms, m.id);
              return <Badge key={m.id} label={`${m.label} ${s.isFull ? "(Full)" : s.isReadOnly ? "(Read-Only)" : `(${s.actionCount}/4)`}`} tone={s.isFull ? "success" : s.isReadOnly ? "primary" : "warning"} />;
            })}
            {overview.activeModules.length > 2 ? (
              <Pressable onPress={() => onView(role)} hitSlop={6} accessibilityRole="button">
                <Badge label={`+${overview.activeModules.length - 2} more…`} tone="neutral" />
              </Pressable>
            ) : null}
            {overview.activeModules.length === 0 ? (
              <T variant="small" color="faint" style={{ fontStyle: "italic" }}>
                No permissions assigned
              </T>
            ) : null}
          </Row>
          <Row gap={12}>
            {overview.fullCount > 0 ? (
              <T variant="smallStrong" color="success">
                {overview.fullCount} Full
              </T>
            ) : null}
            {overview.readOnlyCount > 0 ? (
              <T variant="smallStrong" color="primary">
                {overview.readOnlyCount} Read-Only
              </T>
            ) : null}
            <Pressable onPress={() => onView(role)} hitSlop={8} accessibilityRole="button" style={{ marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Icon name="eye" size={13} color={c.violetText} />
              <T variant="smallStrong" color="violet">
                View CRUD Grid
              </T>
            </Pressable>
          </Row>
        </View>
      )}

      <Row gap={8}>
        <Badge label={`${role.usersCount || 0} Users`} tone="neutral" icon="users" />
        <Badge label={(role.status || "active").toUpperCase()} tone={role.status === "inactive" ? "danger" : "success"} />
      </Row>
    </Card>
  );
}

export const RoleCard = React.memo(RoleCardBase);

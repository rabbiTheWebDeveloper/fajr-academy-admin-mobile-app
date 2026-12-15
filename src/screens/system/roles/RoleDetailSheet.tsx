import React from "react";
import { View } from "react-native";

import { PERMISSION_MODULE_GROUPS, getModulePermissionSummary, type PermissionModule } from "@/lib/permissions";
import { CrudChip } from "@/screens/system/roles/CrudChip";
import { ACTION_CHIPS, type Role } from "@/screens/system/roles/types";
import { useTheme } from "@/theme/ThemeContext";
import { radius } from "@/theme/palette";
import { Banner, Button, Row, Sheet, T } from "@/ui";

const GROUPS = Object.entries(PERMISSION_MODULE_GROUPS) as [string, PermissionModule[]][];

/** The website's "CRUD Access Breakdown" dialog: every module of every group with its R / C / U / D state */
export function RoleDetailSheet({ role, onClose }: { role: Role | null; onClose: () => void }) {
  const { c } = useTheme();
  const perms = role?.permissions || [];
  const isWildcard = perms.includes("*");

  return (
    <Sheet
      visible={!!role}
      onClose={onClose}
      full
      title={role ? `${role.name} · CRUD Access Breakdown` : ""}
      subtitle={isWildcard ? "Full Wildcard Administrator" : `${perms.length} active actions assigned`}
      footer={<Button title="Close Breakdown" variant="navy" block onPress={onClose} />}
    >
      {isWildcard ? (
        <Banner
          tone="violet"
          icon="star"
          title="Super Administrator Role"
          message="This role contains the wildcard (*) permission. It has unrestricted Create, Read, Update, and Delete access across all modules."
        />
      ) : (
        GROUPS.map(([group, modules]) => (
          <View key={group} style={{ gap: 8 }}>
            <T variant="label" color="muted" style={{ borderBottomWidth: 1, borderBottomColor: c.border, paddingBottom: 6 }}>
              {group}
            </T>
            {modules.map((m) => {
              const s = getModulePermissionSummary(perms, m.id);
              const states = [s.hasRead, s.hasCreate, s.hasUpdate, s.hasDelete];
              return (
                <Row
                  key={m.id}
                  gap={10}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderStyle: s.hasAny ? "solid" : "dashed",
                    borderColor: c.border,
                    backgroundColor: s.hasAny ? c.surfaceAlt : "transparent",
                    opacity: s.hasAny ? 1 : 0.55,
                  }}
                >
                  <T variant="smallStrong" numberOfLines={2} style={{ flex: 1 }}>
                    {m.label}
                  </T>
                  <Row gap={4}>
                    {ACTION_CHIPS.map((a, i) => (
                      <CrudChip key={a.id} size="sm" short={a.short} label={a.label} tone={a.tone} on={states[i]} />
                    ))}
                  </Row>
                </Row>
              );
            })}
          </View>
        ))
      )}
    </Sheet>
  );
}

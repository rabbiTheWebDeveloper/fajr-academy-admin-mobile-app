import React, { createContext, useContext, useMemo } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Feather from "@expo/vector-icons/Feather";

import type { SessionUser } from "@/api/session";
import { useAuth } from "@/auth/AuthContext";
import { getModulePermissionSummary, hasModuleAction, type CrudAction } from "@/lib/permissions";
import { useTheme } from "@/theme/ThemeContext";
import { Badge, Banner, T } from "@/ui";

/**
 * Who may do what, exactly as on the website (src/context/PermissionContext.tsx there).
 *
 *   const { can, isSuperAdmin } = usePermissions();
 *   if (can("student-crm", "create")) …            // module id + read | create | update | delete
 *   <PermissionGuard module="finance-billing" action="delete">…</PermissionGuard>
 *
 * The server checks every request again, so this only decides what the app shows.
 */
export interface PermissionValue {
  user: SessionUser | null;
  can: (moduleId: string, action?: CrudAction) => boolean;
  canAny: (moduleId: string, actions: CrudAction[]) => boolean;
  /** True when the role can look at the module but change nothing in it */
  isReadOnly: (moduleId: string) => boolean;
  isSuperAdmin: boolean;
}

const PermissionContext = createContext<PermissionValue>({
  user: null,
  can: () => false,
  canAny: () => false,
  isReadOnly: () => false,
  isSuperAdmin: false,
});

export function isSuperAdminUser(user: SessionUser | null | undefined): boolean {
  if (!user) return false;
  const permissions = user.permissions;
  return user.role === "super-admin" || !!permissions?.includes("*") || (user.role === "admin" && (!permissions || permissions.length === 0));
}

export function PermissionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  const value = useMemo<PermissionValue>(() => {
    const isSuperAdmin = isSuperAdminUser(user);
    const permissions: string[] = user?.permissions ?? [];
    return {
      user,
      isSuperAdmin,
      can: (moduleId, action = "read") => !!user && (isSuperAdmin || hasModuleAction(permissions, moduleId, action)),
      canAny: (moduleId, actions) => !!user && (isSuperAdmin || actions.some((action) => hasModuleAction(permissions, moduleId, action))),
      isReadOnly: (moduleId) => !!user && !isSuperAdmin && getModulePermissionSummary(permissions, moduleId).isReadOnly,
    };
  }, [user]);

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>;
}

export function usePermissions(): PermissionValue {
  return useContext(PermissionContext);
}

/** Shows its children only when the role has the action on the module */
export function PermissionGuard({ module, action = "read", children, fallback = null }: { module: string; action?: CrudAction; children: React.ReactNode; fallback?: React.ReactNode }) {
  const { can } = usePermissions();
  return <>{can(module, action) ? children : fallback}</>;
}

/** A strip on top of a page the role can only look at */
export function ReadOnlyNotice({ module, featureName, style }: { module: string; featureName?: string; style?: StyleProp<ViewStyle> }) {
  const { isReadOnly } = usePermissions();
  if (!isReadOnly(module)) return null;
  return (
    <Banner tone="info" icon="eye" title="Read-only mode" message={`You have viewing access only for ${featureName || "this module"}. Creating, changing or deleting records is restricted.`} style={style}>
      <Badge label="View only" tone="info" />
    </Banner>
  );
}

/** The whole-page message when the role has no access to a screen */
export function AccessDenied({ featureName, style }: { featureName?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ alignItems: "center", justifyContent: "center", padding: 32, gap: 10 }, style]}>
      <View style={{ width: 68, height: 68, borderRadius: 20, backgroundColor: c.dangerSoft, alignItems: "center", justifyContent: "center", marginBottom: 6 }}>
        <Feather name="lock" size={30} color={c.danger} />
      </View>
      <T variant="h2" center>
        Access restricted
      </T>
      <T variant="body" color="muted" center>
        You do not have permission to view {featureName || "this page"}. Ask an administrator to adjust your role.
      </T>
    </View>
  );
}

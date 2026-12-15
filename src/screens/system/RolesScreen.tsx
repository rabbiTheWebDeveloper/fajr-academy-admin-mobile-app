import React, { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

import { api, errorMessage } from "@/api/client";
import { ReadOnlyNotice, usePermissions } from "@/auth/PermissionContext";
import { callPhone, copyText, openWhatsApp } from "@/lib/device";
import { useFetch } from "@/lib/hooks";
import { RoleCard } from "@/screens/system/roles/RoleCard";
import { RoleDetailSheet } from "@/screens/system/roles/RoleDetailSheet";
import { RoleFormSheet } from "@/screens/system/roles/RoleFormSheet";
import { UserCard, whatsappNumber } from "@/screens/system/roles/UserCard";
import { ResetPasswordSheet, UserFormSheet } from "@/screens/system/roles/UserSheets";
import type { Role, RolesReply, UserAccount, UsersReply } from "@/screens/system/roles/types";
import { useTheme } from "@/theme/ThemeContext";
import { ActionMenu, EmptyState, ErrorState, Fab, Screen, Segmented, SkeletonList, T, confirmAsync, toast } from "@/ui";

type Tab = "roles" | "users";

/**
 * The website's /roles page ("Staff & Granular Roles"): roles with their per-module CRUD permission matrix,
 * and the dashboard user accounts that hold them.
 */
export default function RolesScreen() {
  const { c } = useTheme();
  const { can } = usePermissions();
  const canCreate = can("roles-permissions", "create");
  const canUpdate = can("roles-permissions", "update");
  const canDelete = can("roles-permissions", "delete");

  const [tab, setTab] = useState<Tab>("roles");
  // Like the website, the accounts are only loaded once the Users tab is opened
  const [usersOpened, setUsersOpened] = useState(false);

  const rolesFetch = useFetch<RolesReply>("/api/roles");
  const usersFetch = useFetch<UsersReply>(usersOpened ? "/api/users" : null, { limit: 100 });
  const roles = useMemo(() => rolesFetch.data?.roles ?? [], [rolesFetch.data]);
  const users = useMemo(() => usersFetch.data?.users ?? [], [usersFetch.data]);

  const [roleMenu, setRoleMenu] = useState<Role | null>(null);
  const [detailRole, setDetailRole] = useState<Role | null>(null);
  const [roleForm, setRoleForm] = useState<{ role: Role | null } | null>(null);
  const [userMenu, setUserMenu] = useState<UserAccount | null>(null);
  const [userForm, setUserForm] = useState<{ user: UserAccount | null } | null>(null);
  const [resetFor, setResetFor] = useState<UserAccount | null>(null);

  const switchTab = (next: Tab) => {
    setTab(next);
    if (next === "users") setUsersOpened(true);
  };

  const reloadAll = useCallback(() => {
    void rolesFetch.reload();
    if (usersOpened) void usersFetch.reload();
  }, [rolesFetch, usersFetch, usersOpened]);

  const deleteRole = async (role: Role) => {
    const ok = await confirmAsync({ title: `Delete role "${role.name}"?`, message: "This cannot be undone.", confirmText: "Delete", destructive: true });
    if (!ok) return;
    try {
      await api.delete("/api/roles", { id: role._id });
      toast.success(`Role "${role.name}" deleted.`);
      void rolesFetch.reload();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to delete role."));
    }
  };

  const deleteUser = async (user: UserAccount) => {
    const ok = await confirmAsync({ title: `Delete user "${user.fullName}"?`, message: "This cannot be undone.", confirmText: "Delete", destructive: true });
    if (!ok) return;
    try {
      await api.delete(`/api/users/${user._id}`);
      toast.success(`User "${user.fullName}" deleted.`);
      reloadAll();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to delete."));
    }
  };

  // The same update the edit form sends, with only the status flipped
  const setActive = async (user: UserAccount, isActive: boolean) => {
    try {
      await api.put(`/api/users/${user._id}`, { fullName: user.fullName, email: user.email, role: user.role, phone: user.phone || "", isActive });
      toast.success(isActive ? `${user.fullName} activated.` : `${user.fullName} deactivated.`);
      void usersFetch.reload();
    } catch (e) {
      toast.error(errorMessage(e, "Failed to update the user."));
    }
  };

  const openRoleMenu = useCallback((role: Role) => setRoleMenu(role), []);
  const openUserMenu = useCallback((user: UserAccount) => setUserMenu(user), []);
  const viewRole = useCallback((role: Role) => setDetailRole(role), []);

  const active = tab === "roles" ? rolesFetch : usersFetch;
  const header = (
    <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, gap: 12, backgroundColor: c.bg }}>
      <Segmented
        value={tab}
        onChange={switchTab}
        options={[
          { value: "roles", label: "Roles", icon: "shield", count: roles.length },
          { value: "users", label: "Users", icon: "users", count: users.length },
        ]}
      />
      <ReadOnlyNotice module="roles-permissions" featureName="Role & Permission" />
    </View>
  );

  const intro = (
    <T variant="small" color="muted" style={{ marginBottom: 4 }}>
      Manage administrators, staff accounts, and granular CRUD (Create, Read-Only, Update, Delete) access permissions.
    </T>
  );

  const body = () => {
    // No data and no error yet also covers the moment the Users tab is first opened, before its load starts
    if (!active.data && !active.error) return <SkeletonList count={5} lines={3} style={{ padding: 16 }} />;
    if (active.error && !active.data) return <ErrorState message={active.error} onRetry={active.retry} />;
    if (tab === "roles") {
      return (
        <FlatList
          data={roles}
          keyExtractor={(role) => role._id}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 }}
          ListHeaderComponent={intro}
          refreshControl={<RefreshControl refreshing={rolesFetch.refreshing} onRefresh={() => void rolesFetch.refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
          ListEmptyComponent={<EmptyState icon="shield" title="No roles found." message={canCreate ? 'Tap "Create Role" to get started.' : undefined} />}
          renderItem={({ item }) => <RoleCard role={item} onView={viewRole} onMenu={canUpdate || canDelete ? openRoleMenu : undefined} />}
        />
      );
    }
    return (
      <FlatList
        data={users}
        keyExtractor={(user) => user._id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 }}
        ListHeaderComponent={intro}
        refreshControl={<RefreshControl refreshing={usersFetch.refreshing} onRefresh={() => void usersFetch.refresh()} colors={[c.primary]} tintColor={c.primary} progressBackgroundColor={c.surface} />}
        ListEmptyComponent={<EmptyState icon="users" title="No users found." message={canCreate ? 'Tap "Create User" to add a staff or administrator.' : undefined} />}
        renderItem={({ item }) => <UserCard user={item} onPress={openUserMenu} />}
      />
    );
  };

  return (
    <>
      <Screen scroll={false} padded={false} header={header}>
        {body()}
      </Screen>

      {canCreate ? (
        <Fab
          label={tab === "roles" ? "Create Role" : "Create User"}
          onPress={() => (tab === "roles" ? setRoleForm({ role: null }) : setUserForm({ user: null }))}
        />
      ) : null}

      <ActionMenu
        visible={!!roleMenu}
        onClose={() => setRoleMenu(null)}
        title={roleMenu?.name}
        subtitle={roleMenu?.description || undefined}
        actions={[
          { key: "view", label: "View CRUD Grid", icon: "eye", onPress: () => roleMenu && setDetailRole(roleMenu) },
          { key: "edit", label: "Edit Role & Permissions", icon: "edit-2", hidden: !canUpdate, onPress: () => roleMenu && setRoleForm({ role: roleMenu }) },
          { key: "delete", label: "Delete Role", icon: "trash-2", destructive: true, hidden: !canDelete, onPress: () => roleMenu && void deleteRole(roleMenu) },
        ]}
      />

      <ActionMenu
        visible={!!userMenu}
        onClose={() => setUserMenu(null)}
        title={userMenu?.fullName}
        subtitle={userMenu ? `${userMenu.email} · ${userMenu.role}` : undefined}
        actions={[
          { key: "reset", label: "Reset Password", icon: "key", hidden: !canUpdate, onPress: () => userMenu && setResetFor(userMenu) },
          { key: "edit", label: "Edit User", description: "Name, email, phone, role and status", icon: "edit-2", hidden: !canUpdate, onPress: () => userMenu && setUserForm({ user: userMenu }) },
          {
            key: "status",
            label: userMenu?.isActive === false ? "Activate" : "Deactivate",
            icon: userMenu?.isActive === false ? "user-check" : "user-x",
            hidden: !canUpdate,
            onPress: () => userMenu && void setActive(userMenu, userMenu.isActive === false),
          },
          { key: "call", label: "Call", description: userMenu?.phone, icon: "phone", hidden: !userMenu?.phone, onPress: () => userMenu?.phone && void callPhone(userMenu.phone) },
          { key: "whatsapp", label: "WhatsApp", icon: "message-circle", hidden: !userMenu?.phone, onPress: () => userMenu?.phone && void openWhatsApp(whatsappNumber(userMenu.phone)) },
          { key: "copy", label: "Copy email", icon: "copy", onPress: () => userMenu && void copyText(userMenu.email, "Email copied") },
          { key: "delete", label: "Delete User", icon: "trash-2", destructive: true, hidden: !canDelete, onPress: () => userMenu && void deleteUser(userMenu) },
        ]}
      />

      <RoleDetailSheet role={detailRole} onClose={() => setDetailRole(null)} />
      <RoleFormSheet visible={!!roleForm} role={roleForm?.role ?? null} onClose={() => setRoleForm(null)} onSaved={() => void rolesFetch.reload()} />
      <UserFormSheet visible={!!userForm} user={userForm?.user ?? null} roles={roles} onClose={() => setUserForm(null)} onSaved={reloadAll} />
      <ResetPasswordSheet user={resetFor} onClose={() => setResetFor(null)} />
    </>
  );
}

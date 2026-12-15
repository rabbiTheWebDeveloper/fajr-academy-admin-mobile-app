import React, { useCallback, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api, errorMessage } from "@/api/client";
import { ReadOnlyNotice, usePermissions } from "@/auth/PermissionContext";
import { callPhone, openWhatsApp } from "@/lib/device";
import { useDebounced, useFetch } from "@/lib/hooks";
import { useNav } from "@/navigation/nav";
import { ActionMenu, Chip, EmptyState, ErrorState, Fab, FilterRow, Pagination, Screen, SearchBar, Select, SkeletonList, SkeletonTiles, StatTile, TileGrid, confirmAsync, toast, useInTabs } from "@/ui";

import { StaffCard } from "@/screens/staff/list/StaffCard";
import { StaffFormSheet } from "@/screens/staff/list/StaffFormSheet";
import { ResetPasswordSheet, StaffDetailSheet } from "@/screens/staff/list/StaffSheets";
import { DEPARTMENTS, EMPTY_FORM, STATUS_OPTIONS, formFromStaff, isUserAccount, type StaffForm, type StaffListReply, type StaffMember } from "@/screens/staff/list/types";
import { ListHeading, pageCount } from "@/screens/staff/shared";

const LIMIT = 15;
const MODULE = "staff-management";

/**
 * Every row /api/staff returns today is a User account (staff-queries.js getAllStaff), while edit, reset password
 * and delete look the id up in the Staff collection and always answer 404 "Staff not found". The menu says so
 * up front instead of letting the admin fill a whole form first.
 */
const USER_ACCOUNT_NOTE = "User account: this page cannot change it. Accounts are edited in Role & Permission (Users).";

/** Bangladeshi mobile numbers are stored as 01XXXXXXXXX; WhatsApp needs the country code */
function whatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return /^01[3-9]\d{8}$/.test(digits) ? `88${digits}` : digits;
}

/** Staff Management (the website's /staff-management): the staff directory with add / edit / reset password / delete */
export default function StaffListScreen() {
  const { can } = usePermissions();
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const inTabs = useInTabs();
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [dept, setDept] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  // A new search starts again at page 1. The reset follows the debounced search and happens while rendering, so the
  // search and page 1 reach useFetch together as one request. Resetting on each keystroke reached useFetch a render
  // before the search did and sent an extra page 1 with the old search.
  const [pageSearch, setPageSearch] = useState(q);
  if (pageSearch !== q) {
    setPageSearch(q);
    setPage(1);
  }

  const { data, loading, error, refreshing, refresh, reload, retry } = useFetch<StaffListReply>("/api/staff", { page, limit: LIMIT, search: q, department: dept, status });

  const [menuFor, setMenuFor] = useState<StaffMember | null>(null);
  const [viewing, setViewing] = useState<StaffMember | null>(null);
  const [resetFor, setResetFor] = useState<StaffMember | null>(null);
  const [resetSeq, setResetSeq] = useState(0);
  const [form, setForm] = useState<{ mode: "add" | "edit"; initial: StaffForm; staff: StaffMember | null } | null>(null);
  const [formSeq, setFormSeq] = useState(0);

  const staff = data?.staff ?? [];
  const total = data?.total ?? 0;
  const totalPages = pageCount(data?.totalPages);
  // Like the website, "Active" and "On Leave" count the members on this page
  const activeCount = staff.filter((s) => s.status === "active").length;
  const onLeaveCount = staff.filter((s) => s.status === "on-leave").length;

  const changeDept = (value: string) => {
    setDept(value);
    setPage(1);
  };
  const changeStatus = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const openAdd = () => {
    setForm({ mode: "add", initial: { ...EMPTY_FORM }, staff: null });
    setFormSeq((n) => n + 1);
  };
  const openEdit = (s: StaffMember) => {
    setForm({ mode: "edit", initial: formFromStaff(s), staff: s });
    setFormSeq((n) => n + 1);
  };

  const remove = async (s: StaffMember) => {
    const ok = await confirmAsync({ title: "Delete Staff Member?", message: `Are you sure you want to delete ${s.fullName}? This action cannot be undone.`, confirmText: "Yes, Delete", destructive: true });
    if (!ok) return;
    try {
      await api.delete(`/api/staff/${s._id}`);
      toast.success("Staff member deleted.");
      void reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const onCardPress = useCallback((s: StaffMember) => setMenuFor(s), []);

  const canCreate = can(MODULE, "create");
  const userAccount = isUserAccount(menuFor);
  // The Fab (54 tall, 16 above the bottom inset) would otherwise sit on the Pagination "Next" button
  const listBottom = canCreate ? { paddingBottom: 96 + (inTabs ? 0 : insets.bottom) } : undefined;

  if (loading && !data) {
    return (
      <Screen>
        <SkeletonTiles />
        <SkeletonList count={5} />
      </Screen>
    );
  }
  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={retry} />
      </Screen>
    );
  }

  return (
    <>
      <Screen onRefresh={refresh} refreshing={refreshing} contentStyle={listBottom}>
        <ReadOnlyNotice module={MODULE} featureName="Staff Management" />

        <TileGrid>
          <StatTile label="Total Staff" value={total} icon="users" gradient="navy" />
          <StatTile label="Active" value={activeCount} icon="user-check" gradient="emerald" />
          <StatTile label="Departments" value={DEPARTMENTS.length} icon="briefcase" gradient="violet" />
          <StatTile label="On Leave" value={onLeaveCount} icon="user-x" gradient="amber" />
        </TileGrid>

        <FilterRow>
          <Chip label={`All Roles (${total})`} selected={dept === ""} onPress={() => changeDept("")} />
          {DEPARTMENTS.map((d) => (
            <Chip key={d.value} label={d.label} selected={dept === d.value} onPress={() => changeDept(d.value)} />
          ))}
        </FilterRow>

        <SearchBar value={search} onChangeText={setSearch} placeholder="Search by name, email, ID, designation..." />
        <FilterRow>
          <Select compact value={dept} options={[{ value: "", label: "All Departments" }, ...DEPARTMENTS]} onChange={changeDept} title="Department" containerStyle={{ minWidth: 170 }} />
          <Select compact value={status} options={[{ value: "", label: "All Status" }, ...STATUS_OPTIONS]} onChange={changeStatus} title="Status" containerStyle={{ minWidth: 140 }} />
        </FilterRow>

        <ListHeading title="Staff Members" count={total} page={page} totalPages={totalPages} />

        {error ? <ErrorState compact message={error} onRetry={() => void reload()} /> : null}

        {loading ? (
          <SkeletonList count={4} />
        ) : staff.length === 0 ? (
          <EmptyState
            icon="users"
            title="No staff members found."
            message={q || dept || status ? "Try another search or filter." : undefined}
            actionLabel={canCreate ? "Add First Staff Member" : undefined}
            onAction={canCreate ? openAdd : undefined}
          />
        ) : (
          staff.map((s) => <StaffCard key={s._id} staff={s} onPress={onCardPress} />)
        )}

        <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />
      </Screen>

      {canCreate ? <Fab label="Add New Staff" onPress={openAdd} /> : null}

      <ActionMenu
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.fullName}
        subtitle={menuFor?.staffId}
        actions={[
          { key: "view", label: "View details", icon: "eye", onPress: () => setViewing(menuFor) },
          { key: "call", label: "Call", icon: "phone", hidden: !menuFor?.phone, onPress: () => void callPhone(menuFor?.phone ?? "") },
          { key: "wa", label: "WhatsApp", icon: "message-circle", hidden: !menuFor?.phone, onPress: () => void openWhatsApp(whatsAppNumber(menuFor?.phone ?? "")) },
          {
            key: "edit",
            label: "Edit",
            icon: "edit-2",
            hidden: !can(MODULE, "update"),
            disabled: userAccount,
            description: userAccount ? USER_ACCOUNT_NOTE : undefined,
            onPress: () => menuFor && openEdit(menuFor),
          },
          {
            key: "password",
            label: "Reset Password",
            icon: "key",
            hidden: !can(MODULE, "update"),
            disabled: userAccount,
            description: userAccount ? USER_ACCOUNT_NOTE : undefined,
            onPress: () => {
              setResetFor(menuFor);
              setResetSeq((n) => n + 1);
            },
          },
          {
            key: "delete",
            label: "Delete",
            icon: "trash-2",
            destructive: true,
            hidden: !can(MODULE, "delete"),
            disabled: userAccount,
            description: userAccount ? USER_ACCOUNT_NOTE : undefined,
            onPress: () => menuFor && void remove(menuFor),
          },
          // Shown only when the account really is a user and the role may open the HR employee list; it opens that
          // list on this person (EmployeesScreen reads { search })
          {
            key: "hr",
            label: "Open in HR Employees",
            icon: "users",
            hidden: !userAccount || !can("hr-employees"),
            onPress: () => menuFor && nav.go("HrEmployees", { search: menuFor.email || menuFor.fullName }),
          },
        ]}
      />

      <StaffDetailSheet staff={viewing} visible={!!viewing} onClose={() => setViewing(null)} />
      <ResetPasswordSheet key={`reset-${resetSeq}`} staff={resetFor} visible={!!resetFor} onClose={() => setResetFor(null)} />
      {form ? (
        <StaffFormSheet
          key={`form-${formSeq}`}
          visible
          mode={form.mode}
          initial={form.initial}
          staffId={form.staff?._id}
          title={form.mode === "add" ? "Add New Staff Member" : `Edit — ${form.staff?.fullName ?? ""}`}
          onClose={() => setForm(null)}
          onSaved={() => void reload()}
        />
      ) : null}
    </>
  );
}

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigationState, useRoute } from "@react-navigation/native";

import { errorMessage } from "@/api/client";
import { usePermissions } from "@/auth/PermissionContext";
import { AccountsLockGate, useAccountsCall } from "@/screens/accounts/AccountsLock";
import { ACCOUNTS_AREAS, formatBDT, formatDay, isDay, type CategoryView, type Direction, type LedgerRow, type Period, type SettingsView } from "@/screens/accounts/lib/shared";
import { CategoryManagerSheet } from "@/screens/accounts/parts/CategoryManager";
import { TransactionSheet, draftFromRow, newDraft, type EntryDraft } from "@/screens/accounts/parts/EntryForm";
import { SettingsSheet } from "@/screens/accounts/parts/SettingsSheet";
import { enterAccounts, getSharedPeriod, setSharedPeriod, useSharedPeriod } from "@/screens/accounts/store";
import { useAccountsData } from "@/screens/accounts/useAccountsData";
import { confirmAsync, toast, useInTabs } from "@/ui";

/** Mirrors the website's AccountsContext.tsx: the state every Accounts page shares, behind the PIN lock. */

/** What the signed-in user may do, from the Accounts modules on the Roles page. */
export interface AccountsPermissions {
  /** Cash book entries */
  create: boolean;
  update: boolean;
  delete: boolean;
  categories: { create: boolean; update: boolean; delete: boolean };
  /** Change the books start date */
  settings: boolean;
  pages: { dashboard: boolean; cashbook: boolean; reports: boolean };
}

interface AccountsContextValue {
  period: Period;
  setPeriod: (period: Period) => void;
  /** Bumped after every change so all cash book data reloads. */
  version: number;
  refresh: () => void;
  /** Quietly reloads the categories and settings (pull-to-refresh) */
  reloadShared: () => Promise<void>;
  categories: CategoryView[] | null;
  settings: SettingsView | null;
  can: AccountsPermissions;
  openEntry: (opts?: { direction?: Direction; row?: LedgerRow }) => void;
  openCategories: () => void;
  openSettings: () => void;
  requestDelete: (row: LedgerRow) => void;
}

const AccountsContext = createContext<AccountsContextValue | null>(null);

export function useAccounts(): AccountsContextValue {
  const ctx = useContext(AccountsContext);
  if (!ctx) throw new Error("useAccounts must be used inside <AccountsProvider>");
  return ctx;
}

/** The period a link names (/accounts/payment-list?from=…&to=…, or the page switcher), if any */
export function linkPeriod(params: object | undefined): Period | null {
  const { from, to } = (params ?? {}) as { from?: unknown; to?: unknown };
  return isDay(from) && isDay(to) && from <= to ? { from, to } : null;
}

/** Every Accounts screen: the PIN lock first, then the shared cash book state. */
export function AccountsProvider({ children }: { children: React.ReactNode }) {
  const route = useRoute();
  const params = route.params;

  // For some roles Accounts is a bottom tab, which stays mounted after the person moves to another tab. It counts as
  // an open Accounts screen only while its tab is the one on show (an Accounts page pushed from it included);
  // otherwise opening Accounts afresh from the Menu would never start on this month again.
  const inTabs = useInTabs();
  const tabOnShow = useNavigationState((state) => inTabs && state.routes[state.index]?.key === route.key);
  const open = !inTabs || tabOnShow;

  // The params and the period this screen had when it was last hidden (or given new params)
  const left = useRef<{ params: object | undefined; period: Period } | null>(null);
  useEffect(() => {
    if (!open) return undefined;
    const last = left.current;
    // A link that names a period opens on it, as on the website. A tab tap brings the tab back with the same params.
    const fromLink = !last || params !== last.params ? linkPeriod(params) : null;
    // Back on show as it was left (a tab tap, and no other Accounts page changed the period meanwhile): keep the
    // period. Otherwise it is a fresh open, which starts on this month when no other Accounts screen is open.
    const now = getSharedPeriod();
    const resume = !!last && !fromLink && last.period.from === now.from && last.period.to === now.to;
    const leave = enterAccounts(fromLink, resume);
    return () => {
      left.current = { params, period: getSharedPeriod() };
      leave();
    };
  }, [open, params]);

  return (
    <AccountsLockGate>
      <AccountsState>{children}</AccountsState>
    </AccountsLockGate>
  );
}

function AccountsState({ children }: { children: React.ReactNode }) {
  const { can } = usePermissions();
  const call = useAccountsCall();
  const period = useSharedPeriod();
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const categories = useAccountsData<CategoryView[]>("/categories", undefined, version);
  const settings = useAccountsData<SettingsView>("/settings", undefined, version);

  const [entrySheet, setEntrySheet] = useState<{ key: number; draft: EntryDraft; entryId?: string; reference?: string } | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const permissions = useMemo<AccountsPermissions>(
    () => ({
      create: can(ACCOUNTS_AREAS.cashbook, "create"),
      update: can(ACCOUNTS_AREAS.cashbook, "update"),
      delete: can(ACCOUNTS_AREAS.cashbook, "delete"),
      categories: {
        create: can(ACCOUNTS_AREAS.categories, "create"),
        update: can(ACCOUNTS_AREAS.categories, "update"),
        delete: can(ACCOUNTS_AREAS.categories, "delete"),
      },
      settings: can(ACCOUNTS_AREAS.settings, "update"),
      pages: {
        dashboard: can(ACCOUNTS_AREAS.dashboard, "read"),
        cashbook: can(ACCOUNTS_AREAS.cashbook, "read"),
        reports: can(ACCOUNTS_AREAS.reports, "read"),
      },
    }),
    [can]
  );

  const categoryData = categories.data;
  const settingsData = settings.data;
  const settingsError = settings.error;
  const reloadCategories = categories.reload;
  const reloadSettings = settings.reload;

  const requestDelete = useCallback(
    async (row: LedgerRow) => {
      const ok = await confirmAsync({
        title: `Delete ${row.reference}?`,
        message: `${row.description} · ${formatBDT(row.amount)} on ${formatDay(row.date)}. It will be removed from the cash book and every balance after it.`,
        confirmText: "Delete",
        destructive: true,
      });
      if (!ok) return;
      try {
        const res = await call(`/entries/${row.entryId}`, { method: "DELETE" });
        toast.success(res.message || "Deleted.");
        refresh();
      } catch (e) {
        toast.error(errorMessage(e));
      }
    },
    [call, refresh]
  );

  const value = useMemo<AccountsContextValue>(
    () => ({
      period,
      setPeriod: setSharedPeriod,
      version,
      refresh,
      reloadShared: async () => {
        await Promise.all([reloadCategories(), reloadSettings()]);
      },
      categories: categoryData,
      settings: settingsData,
      can: permissions,
      openEntry: ({ direction = "in", row } = {}) =>
        setEntrySheet({ key: Date.now(), draft: row ? draftFromRow(row) : newDraft(direction, categoryData), entryId: row?.entryId, reference: row?.reference }),
      openCategories: () => setCategoriesOpen(true),
      openSettings: () => {
        if (settingsData) setSettingsOpen(true);
        else toast.error(settingsError || "Cash book settings are still loading.");
      },
      requestDelete: (row: LedgerRow) => void requestDelete(row),
    }),
    [period, version, refresh, reloadCategories, reloadSettings, categoryData, settingsData, settingsError, permissions, requestDelete]
  );

  return (
    <AccountsContext.Provider value={value}>
      {children}

      {entrySheet ? (
        <TransactionSheet
          key={entrySheet.key}
          initial={entrySheet.draft}
          entryId={entrySheet.entryId}
          reference={entrySheet.reference}
          categories={categoryData}
          minDay={settingsData?.startDay}
          onClose={() => setEntrySheet(null)}
          onSaved={(message) => {
            setEntrySheet(null);
            toast.success(message);
            refresh();
          }}
          onManageCategories={() => setCategoriesOpen(true)}
        />
      ) : null}

      {categoriesOpen ? (
        <CategoryManagerSheet
          categories={categoryData}
          error={categories.error}
          onRetry={categories.retry}
          can={permissions.categories}
          onChanged={(message) => {
            toast.success(message);
            refresh();
          }}
          onClose={() => setCategoriesOpen(false)}
        />
      ) : null}

      {settingsOpen && settingsData ? (
        <SettingsSheet
          settings={settingsData}
          canUpdate={permissions.settings}
          onClose={() => setSettingsOpen(false)}
          onSaved={(message) => {
            setSettingsOpen(false);
            toast.success(message);
            refresh();
          }}
        />
      ) : null}
    </AccountsContext.Provider>
  );
}

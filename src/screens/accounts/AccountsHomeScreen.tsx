import React from "react";

import { AccessDenied, usePermissions } from "@/auth/PermissionContext";
import AccountsCashBookScreen from "@/screens/accounts/AccountsCashBookScreen";
import AccountsDashboardScreen from "@/screens/accounts/AccountsDashboardScreen";
import AccountsReportsScreen from "@/screens/accounts/AccountsReportsScreen";
import { ACCOUNTS_AREAS } from "@/screens/accounts/lib/shared";
import { Screen } from "@/ui";

const LANDING = [
  { module: ACCOUNTS_AREAS.dashboard, Component: AccountsDashboardScreen },
  { module: ACCOUNTS_AREAS.cashbook, Component: AccountsCashBookScreen },
  { module: ACCOUNTS_AREAS.reports, Component: AccountsReportsScreen },
];

/** The website's /accounts: opens the first Accounts page this role is allowed to see. */
export default function AccountsHomeScreen() {
  const { can } = usePermissions();
  const target = LANDING.find((page) => can(page.module, "read"));
  if (!target) {
    return (
      <Screen>
        <AccessDenied featureName="Accounts" style={{ marginTop: 40 }} />
      </Screen>
    );
  }
  const { Component } = target;
  return <Component />;
}

import type { RouteDef } from "@/navigation/route-table";
import AccountsCashBookScreen from "@/screens/accounts/AccountsCashBookScreen";
import AccountsDashboardScreen from "@/screens/accounts/AccountsDashboardScreen";
import AccountsHomeScreen from "@/screens/accounts/AccountsHomeScreen";
import AccountsPaymentListScreen from "@/screens/accounts/AccountsPaymentListScreen";
import AccountsReportsScreen from "@/screens/accounts/AccountsReportsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "AccountsDashboard", title: "Accounts Dashboard", path: "/accounts/dashboard", permission: "accounts-dashboard", component: AccountsDashboardScreen },
  { name: "AccountsCashBook", title: "Cash Book", path: "/accounts/payment-dashboard", permission: "accounts-cashbook", component: AccountsCashBookScreen },
  { name: "AccountsPaymentList", title: "Payment List", path: "/accounts/payment-list", permission: "accounts-cashbook", component: AccountsPaymentListScreen },
  { name: "AccountsReports", title: "Accounts Reports", path: "/accounts/reports", permission: "accounts-reports", component: AccountsReportsScreen },
  // The website's /accounts: opens the first Accounts page the role may see (the screen checks the permissions itself)
  { name: "AccountsHome", title: "Accounts", path: "/accounts", component: AccountsHomeScreen },
];

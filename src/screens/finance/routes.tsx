import type { RouteDef } from "@/navigation/route-table";
import FinanceScreen from "@/screens/finance/FinanceScreen";
import ManualInvoiceScreen from "@/screens/finance/ManualInvoiceScreen";
import SalaryReportsScreen, { MONTHLY_ROUTE } from "@/screens/finance/SalaryReportsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Finance", title: "Finance & Billing", path: "/finance", permission: "finance-billing", component: FinanceScreen },
  { name: "ManualInvoice", title: "Manual Invoice", path: "/finance/manual-invoice", permission: "finance-billing", component: ManualInvoiceScreen },
  // Opens on "All months"; nav.go("SalaryReports", { view: "month" }) opens on "Single month"
  { name: "SalaryReports", title: "Salary Reports", path: "/salary-reports", permission: "salary-report", component: SalaryReportsScreen },
  // The website's /salary-reports/monthly page: the same screen, opening on "Single month". Not in the menu; it only
  // catches website-style links (notifications, shortcuts) to that address.
  { name: MONTHLY_ROUTE, title: "Salary Reports", path: "/salary-reports/monthly", permission: "salary-report", component: SalaryReportsScreen },
];

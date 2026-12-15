import type { RouteDef } from "@/navigation/route-table";
import AfterSalesReportScreen from "@/screens/sales/AfterSalesReportScreen";
import SalesScreen from "@/screens/sales/SalesScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Sales", title: "Sales Hub", path: "/sales", permission: "student-crm", component: SalesScreen },
  { name: "AfterSalesReport", title: "After Sales Report", path: "/students/after-sales-report", permission: "student-crm", component: AfterSalesReportScreen },
];

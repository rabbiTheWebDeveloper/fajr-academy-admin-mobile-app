import type { RouteDef } from "@/navigation/route-table";
import OnlinePaymentsScreen from "@/screens/payments/OnlinePaymentsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "OnlinePayments", title: "Online Payments", path: "/online-payment", permission: "online-payment", component: OnlinePaymentsScreen },
];

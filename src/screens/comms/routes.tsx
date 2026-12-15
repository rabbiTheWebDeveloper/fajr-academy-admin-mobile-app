import type { RouteDef } from "@/navigation/route-table";
import EmailsScreen from "@/screens/comms/EmailsScreen";
import SmsScreen from "@/screens/comms/SmsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Emails", title: "Email Management", path: "/emails", permission: "email-management", component: EmailsScreen },
  { name: "Sms", title: "Bulk SMS", path: "/sms", permission: "bulk-sms", component: SmsScreen },
];

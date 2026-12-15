import type { RouteDef } from "@/navigation/route-table";
import EmailsScreen from "@/screens/comms/EmailsScreen";
import SmsScreen from "@/screens/comms/SmsScreen";
import EmailMarketingScreen from "@/screens/comms/EmailMarketingScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Emails", title: "Email Management", path: "/emails", permission: "email-management", component: EmailsScreen },
  { name: "EmailMarketing", title: "Email Marketing", path: "/email-markating", permission: "email-marketing", component: EmailMarketingScreen },
  { name: "Sms", title: "Bulk SMS", path: "/sms", permission: "bulk-sms", component: SmsScreen },
];

import type { RouteDef } from "@/navigation/route-table";
import LeadsScreen from "@/screens/leads/LeadsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Leads", title: "Lead Management", path: "/lead", permission: "student-crm", component: LeadsScreen },
];

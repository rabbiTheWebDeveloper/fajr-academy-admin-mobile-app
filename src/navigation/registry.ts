import type { RouteDef } from "@/navigation/route-table";
import { routes as students } from "@/screens/students/routes";
import { routes as crmExtras } from "@/screens/crm-extras/routes";
import { routes as leads } from "@/screens/leads/routes";
import { routes as teachers } from "@/screens/teachers/routes";
import { routes as teacherOps } from "@/screens/teacher-ops/routes";
import { routes as teacherPay } from "@/screens/teacher-pay/routes";
import { routes as classes } from "@/screens/classes/routes";
import { routes as academics } from "@/screens/academics/routes";
import { routes as finance } from "@/screens/finance/routes";
import { routes as accounts } from "@/screens/accounts/routes";
import { routes as staff } from "@/screens/staff/routes";
import { routes as hr } from "@/screens/hr/routes";
import { routes as ops } from "@/screens/ops/routes";
import { routes as comms } from "@/screens/comms/routes";
import { routes as system } from "@/screens/system/routes";
import { routes as sales } from "@/screens/sales/routes";
import { routes as payments } from "@/screens/payments/routes";
import { routes as teacherClasses } from "@/screens/teacher-classes/routes";
import { routes as core } from "@/screens/core/routes";

/**
 * Every screen in the app. Each area of the dashboard keeps its own list in src/screens/<area>/routes.tsx;
 * to add a page, add it there (and to src/navigation/menu.ts if it belongs in the menu).
 */
export const ROUTES: RouteDef[] = [
  ...core,
  ...sales,
  ...payments,
  ...teacherClasses,
  ...students,
  ...crmExtras,
  ...leads,
  ...teachers,
  ...teacherOps,
  ...teacherPay,
  ...classes,
  ...academics,
  ...finance,
  ...accounts,
  ...staff,
  ...hr,
  ...ops,
  ...comms,
  ...system,
];

if (__DEV__) {
  const seen = new Set<string>();
  for (const route of ROUTES) {
    if (seen.has(route.name)) console.warn(`Duplicate route name: ${route.name}`);
    seen.add(route.name);
  }
}

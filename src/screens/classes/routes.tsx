import type { RouteDef } from "@/navigation/route-table";
import ClassReportsScreen from "@/screens/classes/ClassReportsScreen";
import ClassesScreen from "@/screens/classes/ClassesScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Classes", title: "Classes Overview", path: "/classes", permission: "classrooms", component: ClassesScreen },
  { name: "ClassReports", title: "Class Reports", path: "/classes/reports", permission: "classrooms", component: ClassReportsScreen },
];

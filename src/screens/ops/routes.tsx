import type { RouteDef } from "@/navigation/route-table";
import CeoRequestsScreen from "@/screens/ops/CeoRequestsScreen";
import NoticesScreen from "@/screens/ops/NoticesScreen";
import SupportScreen from "@/screens/ops/SupportScreen";
import TaskDetailScreen from "@/screens/ops/TaskDetailScreen";
import TasksScreen from "@/screens/ops/TasksScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Tasks", title: "Task Management", path: "/tasks", component: TasksScreen },
  { name: "Support", title: "Support Tickets", path: "/support", permission: "support-tickets", component: SupportScreen },
  { name: "CeoRequests", title: "CEO Requests", path: "/ceo-requests", permission: "ceo-requests", component: CeoRequestsScreen },
  { name: "Notices", title: "Global Notices", path: "/notices", permission: "notice-board", component: NoticesScreen },
  // Sub-page: one task with its checklist and discussion, opened with nav.go("OpsTaskDetail", { id })
  { name: "OpsTaskDetail", title: "Task", component: TaskDetailScreen },
];

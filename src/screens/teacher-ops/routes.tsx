import type { RouteDef } from "@/navigation/route-table";
import TeacherAddScreen from "@/screens/teacher-ops/TeacherAddScreen";
import TeacherCategoryScreen from "@/screens/teacher-ops/TeacherCategoryScreen";
import TeacherGemsScreen from "@/screens/teacher-ops/TeacherGemsScreen";
import TeacherScheduleScreen from "@/screens/teacher-ops/TeacherScheduleScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "TeacherAdd", title: "Add Teacher", path: "/teachers/add", permission: "teacher-management", component: TeacherAddScreen },
  { name: "TeacherSchedule", title: "Teacher Schedule", path: "/teachers/schedule", permission: "teacher-schedule", component: TeacherScheduleScreen },
  { name: "TeacherCategory", title: "Teacher Category", path: "/teachers/category", permission: "teacher-category", component: TeacherCategoryScreen },
  { name: "TeacherGems", title: "Gems Management", path: "/teachers/gems", permission: "teacher-gems", component: TeacherGemsScreen },
];

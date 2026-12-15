import type { RouteDef } from "@/navigation/route-table";
import TeacherBoardScreen from "@/screens/teacher-classes/TeacherBoardScreen";
import TeacherClassesScreen from "@/screens/teacher-classes/TeacherClassesScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "TeacherClasses", title: "Class List", path: "/teachers/classes", permission: "teacher-classes", component: TeacherClassesScreen },
  { name: "TeacherBoard", title: "Teacher Board", path: "/teachers/board", permission: "teacher-management", component: TeacherBoardScreen },
];

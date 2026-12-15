import type { RouteDef } from "@/navigation/route-table";
import TeacherDetailScreen from "@/screens/teachers/TeacherDetailScreen";
import TeacherIdCardScreen from "@/screens/teachers/TeacherIdCardScreen";
import TeacherNotesScreen from "@/screens/teachers/TeacherNotesScreen";
import TeacherSalaryHistoryScreen from "@/screens/teachers/TeacherSalaryHistoryScreen";
import TeachersScreen from "@/screens/teachers/TeachersScreen";
import TeacherStudentsScreen from "@/screens/teachers/TeacherStudentsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Teachers", title: "Teacher List", path: "/teachers", permission: "teacher-management", component: TeachersScreen },
  // Pages opened from the teacher list (the website shows these as dialogs on /teachers)
  { name: "TeachersDetail", title: "Teacher Dossier", permission: "teacher-management", component: TeacherDetailScreen },
  { name: "TeachersStudents", title: "Assigned Students & History", permission: "teacher-management", component: TeacherStudentsScreen },
  { name: "TeachersSalaryHistory", title: "Salary History", permission: "teacher-management", component: TeacherSalaryHistoryScreen },
  { name: "TeachersNotes", title: "Notes & Timeline", permission: "teacher-management", component: TeacherNotesScreen },
  { name: "TeachersIdCard", title: "Teacher ID Card", permission: "teacher-management", component: TeacherIdCardScreen },
];

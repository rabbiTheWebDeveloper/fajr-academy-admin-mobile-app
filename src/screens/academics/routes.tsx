import type { RouteDef } from "@/navigation/route-table";
import CoursesScreen from "@/screens/academics/CoursesScreen";
import CurriculumScreen from "@/screens/academics/CurriculumScreen";
import TotManagementScreen from "@/screens/academics/TotManagementScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Courses", title: "Course Management", path: "/courses", permission: "course-management", component: CoursesScreen },
  { name: "TotManagement", title: "TOT Quiz Management", path: "/tot-mangment", permission: "tot-management", component: TotManagementScreen },
  // One course's curriculum builder (a full-screen modal on the website): nav.go("AcademicsCurriculum", { id, title })
  { name: "AcademicsCurriculum", title: "Course Curriculum", permission: "course-management", component: CurriculumScreen },
];

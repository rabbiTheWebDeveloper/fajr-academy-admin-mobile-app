import type { RouteDef } from "@/navigation/route-table";
import StudentAddScreen from "@/screens/students/StudentAddScreen";
import StudentsDetailScreen from "@/screens/students/StudentsDetailScreen";
import StudentsScreen from "@/screens/students/StudentsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "Students", title: "Student List", path: "/students", permission: "student-crm", component: StudentsScreen },
  { name: "StudentAdd", title: "Add Student", path: "/students/add", permission: "student-crm", component: StudentAddScreen },
  // The website's "View Details" dialog, as its own page: opened with nav.go("StudentsDetail", { id })
  { name: "StudentsDetail", title: "Student Details", permission: "student-crm", component: StudentsDetailScreen },
];

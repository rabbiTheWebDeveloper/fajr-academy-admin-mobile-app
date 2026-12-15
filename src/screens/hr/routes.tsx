import type { RouteDef } from "@/navigation/route-table";
import AttendanceScreen from "@/screens/hr/AttendanceScreen";
import EmployeesScreen from "@/screens/hr/EmployeesScreen";
import HrApplicationsScreen from "@/screens/hr/HrApplicationsScreen";
import MyApplicationsScreen from "@/screens/hr/MyApplicationsScreen";
import EmployeeMonthScreen from "@/screens/hr/attendance/EmployeeMonthScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "HrEmployees", title: "Employee List", path: "/hr/employee-list", permission: "hr-employees", component: EmployeesScreen },
  { name: "HrAttendance", title: "Attendance List", path: "/hr/attendence-list", permission: "hr-attendance", component: AttendanceScreen },
  { name: "HrApplications", title: "Application List", path: "/hr/e-application", permission: "e-application", component: HrApplicationsScreen },
  { name: "MyApplications", title: "E-Application", path: "/application/e-application", component: MyApplicationsScreen },
  // One person's month, opened from the attendance list (the website shows it in a window over the list)
  { name: "HrAttendanceEmployee", title: "Employee Attendance", permission: "hr-attendance", component: EmployeeMonthScreen },
];

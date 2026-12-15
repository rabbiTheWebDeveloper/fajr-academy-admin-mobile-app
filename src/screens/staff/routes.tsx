import type { RouteDef } from "@/navigation/route-table";
import StaffActivitiesScreen from "@/screens/staff/StaffActivitiesScreen";
import StaffAttendanceScreen from "@/screens/staff/StaffAttendanceScreen";
import StaffDailyReportsScreen from "@/screens/staff/StaffDailyReportsScreen";
import StaffLeaveScreen from "@/screens/staff/StaffLeaveScreen";
import StaffListScreen from "@/screens/staff/StaffListScreen";
import StaffPayrollScreen from "@/screens/staff/StaffPayrollScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "StaffList", title: "Staff List", path: "/staff-management", permission: "staff-management", component: StaffListScreen },
  { name: "StaffAttendance", title: "Staff Attendance", path: "/staff-management/attendance", permission: "staff-attendance", component: StaffAttendanceScreen },
  { name: "StaffLeave", title: "Leave Requests", path: "/staff-management/leave", permission: "staff-leave", component: StaffLeaveScreen },
  { name: "StaffPayroll", title: "Staff Payroll", path: "/staff-management/payroll", permission: "staff-payroll", component: StaffPayrollScreen },
  { name: "StaffDailyReports", title: "Daily Reports", path: "/staff-management/daily-reports", permission: "daily-reports", component: StaffDailyReportsScreen },
  { name: "StaffActivities", title: "Activity Logs", path: "/staff-management/activities", permission: "activity-logs", component: StaffActivitiesScreen },
];

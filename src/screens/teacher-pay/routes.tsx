import type { RouteDef } from "@/navigation/route-table";
import SalaryProcessingScreen from "@/screens/teacher-pay/SalaryProcessingScreen";
import TeacherPaymentInfoScreen from "@/screens/teacher-pay/TeacherPaymentInfoScreen";
import TeacherSalariesScreen from "@/screens/teacher-pay/TeacherSalariesScreen";
import TeacherSalaryReportsScreen from "@/screens/teacher-pay/TeacherSalaryReportsScreen";

/** The screens of this area. Route names are referenced by the menu (src/navigation/menu.ts): do not rename them. */
export const routes: RouteDef[] = [
  { name: "TeacherSalaries", title: "Teacher Salaries", path: "/teachers/salary", permission: "teacher-salaries", component: TeacherSalariesScreen },
  { name: "TeacherSalaryReports", title: "Teacher Salary Reports", path: "/teachers/salary/reports", permission: "teacher-salaries", component: TeacherSalaryReportsScreen },
  { name: "TeacherPaymentInfo", title: "Teacher Payment Info", path: "/teachers/payment-info", permission: "teacher-payment-info", component: TeacherPaymentInfoScreen },
  { name: "SalaryProcessing", title: "Salary Processing", path: "/salary", permission: "salary-management", component: SalaryProcessingScreen },
];

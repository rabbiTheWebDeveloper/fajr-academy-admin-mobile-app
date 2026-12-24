import type { IconName, MIconName } from "@/ui";

/**
 * The module menu: the same pages and the same permissions as the website's sidebar
 * (src/app/(dashboard)/layout.tsx there), regrouped a little for a phone. Keep the two in step.
 */

export interface MenuItem {
  /** Screen name (see each area's routes.tsx under src/screens) */
  route: string;
  label: string;
  icon?: IconName;
  mIcon?: MIconName;
  /** Module id; the item shows when the role can read it */
  permission: string;
  /** Shown to every dashboard user whatever their permissions (own tasks, own applications) */
  openToAll?: boolean;
  /** Extra words the menu search should match */
  keywords?: string;
}

export interface MenuGroup {
  group: string;
  icon: IconName;
  items: MenuItem[];
}

export const MENU_GROUPS: MenuGroup[] = [
  {
    group: "Student CRM",
    icon: "users",
    items: [
      { route: "Sales", label: "Sales Hub", icon: "trending-up", permission: "student-crm", keywords: "sales targets pipeline conversion revenue" },
      { route: "Leads", label: "Lead Management", icon: "target", permission: "student-crm", keywords: "leads follow up booking" },
      { route: "Students", label: "Student List", icon: "users", permission: "student-crm", keywords: "students admission enrollment" },
      { route: "AfterSalesReport", label: "After Sales Report", icon: "pie-chart", permission: "student-crm", keywords: "after sales follow up due user wise" },
      { route: "Feedback", label: "Student Feedback", icon: "star", permission: "student-feedback", keywords: "reviews rating" },
      { route: "Affiliation", label: "Affiliation Links", icon: "link-2", permission: "affiliation-links", keywords: "referral affiliate" },
    ],
  },
  {
    group: "Teacher Management",
    icon: "book-open",
    items: [
      { route: "Teachers", label: "Teacher List", icon: "users", permission: "teacher-management", keywords: "teachers instructors" },
      { route: "TeacherSchedule", label: "Teacher Schedule", icon: "calendar", permission: "teacher-schedule", keywords: "free teacher slots timetable" },
      { route: "TeacherCategory", label: "Teacher Category", icon: "shield", permission: "teacher-category", keywords: "grades categories" },
      { route: "TeacherSalaries", label: "Teacher Salaries", mIcon: "cash-multiple", permission: "teacher-salaries", keywords: "salary rates" },
      { route: "TeacherPaymentInfo", label: "Teacher Payment Info", icon: "credit-card", permission: "teacher-payment-info", keywords: "bank bkash nagad" },
      { route: "TeacherClasses", label: "Class List", icon: "book-open", permission: "teacher-classes", keywords: "classes sessions attendance" },
      { route: "TeacherBoard", label: "Teacher Board", icon: "award", permission: "teacher-management", keywords: "leaderboard performance ranking complaints" },
      { route: "TeacherGems", label: "Gems Management", mIcon: "diamond-stone", permission: "teacher-gems", keywords: "gems rewards points" },
      { route: "TotManagement", label: "TOT Final Quiz", icon: "check-square", permission: "tot-management", keywords: "tot quiz merit" },
    ],
  },
  {
    group: "Courses & Classes",
    icon: "book",
    items: [
      { route: "Courses", label: "Course Management", icon: "book-open", permission: "course-management", keywords: "courses curriculum" },
      { route: "Classes", label: "Classes Overview", icon: "calendar", permission: "classrooms", keywords: "class sessions live" },
    ],
  },
  {
    group: "Finance",
    icon: "dollar-sign",
    items: [
      { route: "Finance", label: "Finance & Billing", icon: "dollar-sign", permission: "finance-billing", keywords: "payments invoices transactions" },
      { route: "ManualInvoice", label: "Manual Invoice", icon: "edit-3", permission: "finance-billing", keywords: "receipt money receipt pdf custom invoice" },
      { route: "OnlinePayments", label: "Online Payments", icon: "credit-card", permission: "online-payment", keywords: "sslcommerz bkash gateway" },
      { route: "SalaryReports", label: "Salary Reports", mIcon: "cash-multiple", permission: "salary-report", keywords: "monthly salary report" },
      { route: "SalaryProcessing", label: "Salary Processing", icon: "dollar-sign", permission: "salary-management", keywords: "disburse payout" },
    ],
  },
  {
    group: "Accounts",
    icon: "briefcase",
    items: [
      { route: "AccountsDashboard", label: "Accounts Dashboard", icon: "bar-chart-2", permission: "accounts-dashboard", keywords: "cash flow analytics" },
      { route: "AccountsCashBook", label: "Cash Book", icon: "book-open", permission: "accounts-cashbook", keywords: "ledger cash in out" },
      { route: "AccountsPaymentList", label: "Payment List", icon: "list", permission: "accounts-cashbook", keywords: "entries" },
      { route: "AccountsReports", label: "Accounts Reports", icon: "file-text", permission: "accounts-reports", keywords: "income expense" },
    ],
  },
  {
    group: "Staff Management",
    icon: "user-check",
    items: [
      { route: "StaffList", label: "Staff List", icon: "users", permission: "staff-management", keywords: "staff office" },
      { route: "StaffAttendance", label: "Staff Attendance", icon: "user-check", permission: "staff-attendance" },
      { route: "StaffLeave", label: "Leave Requests", icon: "file-text", permission: "staff-leave" },
      { route: "StaffPayroll", label: "Staff Payroll", mIcon: "cash-multiple", permission: "staff-payroll" },
      { route: "StaffDailyReports", label: "Daily Reports", icon: "clipboard", permission: "daily-reports" },
      { route: "StaffActivities", label: "Activity Logs", icon: "activity", permission: "activity-logs" },
    ],
  },
  {
    group: "HR",
    icon: "briefcase",
    items: [
      { route: "HrEmployees", label: "Employee List", icon: "users", permission: "hr-employees" },
      { route: "HrAttendance", label: "Attendance List", icon: "user-check", permission: "hr-attendance" },
      { route: "HrApplications", label: "Application List", icon: "inbox", permission: "e-application", keywords: "e-application leave approve" },
      { route: "MyApplications", label: "E-Application", icon: "edit-3", permission: "dashboard", openToAll: true, keywords: "my applications apply" },
    ],
  },
  {
    group: "Operations",
    icon: "clipboard",
    items: [
      { route: "Tasks", label: "Task Management", icon: "check-circle", permission: "task-management", openToAll: true, keywords: "tasks todo" },
      { route: "Support", label: "Support Tickets", icon: "message-square", permission: "support-tickets", keywords: "helpdesk tickets" },
      { route: "CeoRequests", label: "CEO Requests", mIcon: "crown", permission: "ceo-requests" },
      { route: "Notices", label: "Global Notices", icon: "bell", permission: "notice-board", keywords: "announcements" },
      { route: "Emails", label: "Email Management", icon: "mail", permission: "email-management", keywords: "broadcast" },
      { route: "EmailMarketing", label: "Email Marketing", icon: "send", permission: "email-marketing", keywords: "outreach b2b companies campaign replies inbox contacts" },
      { route: "Sms", label: "Bulk SMS", icon: "message-circle", permission: "bulk-sms", keywords: "sms gateway campaign" },
    ],
  },
  {
    group: "System",
    icon: "server",
    items: [
      { route: "Roles", label: "Role & Permission", icon: "shield", permission: "roles-permissions", keywords: "roles users admins" },
      { route: "Settings", label: "Settings", icon: "settings", permission: "settings" },
      { route: "SystemHealth", label: "System Health", icon: "activity", permission: "system-health" },
      { route: "AuditLogs", label: "Audit Logs", icon: "file-text", permission: "audit-logs", keywords: "security" },
      { route: "VisitorStats", label: "Visitor Stats", icon: "trending-up", permission: "visitor-stats", keywords: "analytics traffic" },
      { route: "AdminAppUpdate", label: "Admin Mobile App", icon: "smartphone", permission: "dashboard", openToAll: true, keywords: "apk android download update version install" },
    ],
  },
];

export const ALL_MENU_ITEMS: MenuItem[] = MENU_GROUPS.flatMap((group) => group.items);

/**
 * Which modules sit in the bottom tab bar next to Home and Menu: the first three of these the role may open.
 * Tasks is open to everyone, so there is always at least one.
 */
export const TAB_CANDIDATES: { route: string; label: string; icon: IconName }[] = [
  { route: "Students", label: "Students", icon: "users" },
  { route: "Teachers", label: "Teachers", icon: "book-open" },
  { route: "Finance", label: "Finance", icon: "dollar-sign" },
  { route: "Classes", label: "Classes", icon: "calendar" },
  { route: "Leads", label: "Leads", icon: "target" },
  { route: "Tasks", label: "Tasks", icon: "check-circle" },
  { route: "Support", label: "Support", icon: "message-square" },
  { route: "AccountsDashboard", label: "Accounts", icon: "briefcase" },
  { route: "HrEmployees", label: "HR", icon: "briefcase" },
  { route: "MyApplications", label: "Apply", icon: "edit-3" },
];

type Can = (moduleId: string) => boolean;

export function canOpenMenuItem(item: MenuItem, can: Can): boolean {
  return item.openToAll === true || can(item.permission);
}

/** The menu groups this role may see, without the items it may not open */
export function visibleMenu(can: Can): MenuGroup[] {
  return MENU_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => canOpenMenuItem(item, can)) })).filter((group) => group.items.length > 0);
}

/** The route names in this role's tab bar, between Home and Menu */
export function tabRoutesFor(can: Can): { route: string; label: string; icon: IconName }[] {
  const allowed = TAB_CANDIDATES.filter((tab) => {
    const item = ALL_MENU_ITEMS.find((menuItem) => menuItem.route === tab.route);
    return item ? canOpenMenuItem(item, can) : false;
  });
  return allowed.slice(0, 3);
}

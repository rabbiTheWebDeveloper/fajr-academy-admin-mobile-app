/**
 * Universal Permissions & Granular CRUD Management for Fajr Academy App
 */

export type CrudAction = "read" | "create" | "update" | "delete";

export const CRUD_ACTIONS: { id: CrudAction; label: string; short: string; color: string; bg: string }[] = [
  { id: "read",   label: "Read / View", short: "R", color: "text-blue-700 dark:text-blue-400",   bg: "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800" },
  { id: "create", label: "Create",      short: "C", color: "text-emerald-700 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800" },
  { id: "update", label: "Update",      short: "U", color: "text-amber-700 dark:text-amber-400", bg: "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800" },
  { id: "delete", label: "Delete",      short: "D", color: "text-rose-700 dark:text-rose-400",   bg: "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800" },
];

export interface PermissionModule {
  id: string;
  label: string;
  group: string;
  description?: string;
  superAdminOnlyActions?: CrudAction[];
}

export const PERMISSION_MODULES: PermissionModule[] = [
  // General & Dashboard
  { id: "dashboard",            label: "Main Dashboard",           group: "General & Overview", description: "Overview stats, revenue, activity summary" },
  { id: "notifications",        label: "System Notifications",     group: "General & Overview", description: "Admin broadcast alerts and reminders" },
  { id: "notice-board",         label: "Global Notices",           group: "General & Overview", description: "Public and internal notice management" },

  // Student CRM
  { id: "student-crm",          label: "Student List & Directory", group: "Student CRM",        description: "Student profiles, enrollments, admissions" },
  { id: "student-feedback",     label: "Student Feedback",         group: "Student CRM",        description: "Course reviews and student ratings" },
  { id: "student-attendance",   label: "Student Attendance",       group: "Student CRM",        description: "Classroom attendance records and reports" },
  { id: "onboarding-crm",       label: "Onboarding CRM",           group: "Student CRM",        description: "New student conversion and onboarding" },

  // Teacher Management
  { id: "teacher-management",   label: "Teacher List & Directory", group: "Teacher Management", description: "Teacher profiles, verification, credentials" },
  { id: "teacher-classes",      label: "Teacher Class List",       group: "Teacher Management", description: "Read: view & filter teacher class sessions. Create: add class sessions. Update: edit status, attendance & schedule. Delete: Super Admin only", superAdminOnlyActions: ["delete"] },
  { id: "teacher-schedule",     label: "Teacher Schedule",         group: "Teacher Management", description: "Class schedules, shift planning, timetables" },
  { id: "teacher-category",     label: "Teacher Categories",       group: "Teacher Management", description: "Departments, specialties, salary grades" },
  { id: "teacher-salaries",     label: "Teacher Salaries",         group: "Teacher Management", description: "Base salary rates, deductions, bonuses" },
  { id: "teacher-payment-info", label: "Teacher Payment Info",     group: "Teacher Management", description: "Bank and mobile banking disbursement details" },
  { id: "teacher-gems",         label: "Gems & Badges",            group: "Teacher Management", description: "Reward points, star ratings, recognition" },

  // Staff Management
  { id: "staff-management",     label: "Staff Directory",          group: "Staff Management",   description: "Office staff profiles and account management" },
  { id: "staff-attendance",     label: "Staff Attendance",         group: "Staff Management",   description: "Daily office clock-in, clock-out logs" },
  { id: "staff-leave",          label: "Leave Requests",           group: "Staff Management",   description: "Leave application approvals and balances" },
  { id: "staff-payroll",        label: "Staff Payroll",            group: "Staff Management",   description: "Monthly payroll processing and pay slips" },
  { id: "daily-reports",        label: "Daily Reports",            group: "Staff Management",   description: "End-of-day staff performance and tasks" },
  { id: "activity-logs",        label: "Staff Activity Logs",      group: "Staff Management",   description: "Audit trail of staff interactions" },

  // HR
  { id: "hr-employees",         label: "HR Employee List",         group: "HR",                 description: "Read: directory of every user account across all roles, and the ID card on the attendance page. Update: edit a person's Employee ID, blood group and designation" },
  { id: "hr-attendance",        label: "HR Attendance List",       group: "HR",                 description: "Read: every account's month (attended, missed, leave) and check-ins with places and notes. Create: add a missing day or leave. Update: correct a day's times, edit leave. Delete: remove a day or leave. Nobody changes their own" },
  { id: "e-application",        label: "HR E-Application",         group: "HR",                 description: "Read: see everyone's applications. Update: approve or reject them. Sending one needs no permission" },

  // Privacy
  { id: "female-photos",        label: "Female Teacher & Student Photos", group: "Privacy", description: "Read: see the photos of female teachers and students in lists, profiles and HR pages. Without it their photos are hidden and initials are shown instead" },

  // TOT Quiz
  { id: "tot-management",       label: "TOT Quiz Management",      group: "TOT Quiz",           description: "Read: see candidates, merit list and question bank. Create: add batches and question sets. Update: edit batches, exam time and questions, publish or hide results. Delete: remove an attempt, batch or question set" },

  // Academic & Courses
  { id: "course-management",    label: "Course Management",        group: "Courses & Classes",  description: "Courses, curriculums, pricing, syllabi" },
  { id: "classrooms",           label: "Classes Overview",         group: "Courses & Classes",  description: "Active class batches, zoom meetings, schedules" },
  { id: "exams-assignments",    label: "Exams & Assignments",      group: "Courses & Classes",  description: "Student tests, quiz submissions, scoring" },

  // Finance & Payroll
  { id: "finance-billing",      label: "Finance & Invoicing",      group: "Finance & Billing",  description: "Revenue records, tuition fee invoices" },
  { id: "online-payment",       label: "Online Payment Gateway",   group: "Finance & Billing",  description: "Read: inspect SSLCommerz collections, gateway audit logs, and print vouchers. Delete: remove test transactions" },
  { id: "salary-report",        label: "Monthly Salary Report",    group: "Finance & Billing",  description: "Monthly payroll breakdown and export sheets" },
  { id: "salary-management",    label: "Salary Processing",        group: "Finance & Billing",  description: "Direct salary disbursement approvals" },

  // Accounts (the PIN lock itself is managed by super admins only)
  { id: "accounts-dashboard",   label: "Accounts Dashboard",       group: "Accounts",           description: "Cash flow charts, KPIs and comparisons" },
  { id: "accounts-cashbook",    label: "Cash Book & Payment List", group: "Accounts",           description: "View the ledger; create, update and delete cash in and cash out" },
  { id: "accounts-reports",     label: "Accounts Reports",         group: "Accounts",           description: "Income & expense, cash flow and sales reports; PDF and Excel export" },
  { id: "accounts-categories",  label: "Payment Categories",       group: "Accounts",           description: "Create, rename and delete cash in and cash out categories" },
  { id: "accounts-settings",    label: "Cash Book Settings",       group: "Accounts",           description: "Books start date and opening cash (update)" },

  // Support & Operations
  { id: "support-tickets",      label: "Support Tickets",          group: "Support & Operations", description: "Student and teacher support queries" },
  { id: "ceo-requests",         label: "CEO Requests & Approvals", group: "Support & Operations", description: "High-priority administrative approvals" },
  { id: "task-management",      label: "Task Management",          group: "Support & Operations", description: "Assign, track, and monitor operational & sales tasks" },

  // System & Administration
  { id: "roles-permissions",    label: "Role & Permission Admin",  group: "System & Administration", description: "Manage roles, CRUD access rights, admin users" },
  { id: "email-management",     label: "Email & Broadcasts",       group: "System & Administration", description: "Bulk announcements, system email templates" },
  { id: "email-marketing",      label: "Email Marketing & Outreach", group: "System & Administration", description: "Read: view sent emails, replies & contacts. Create: send emails, reply to threads & add/import contacts. Update: edit contacts. Delete: delete contacts & threads (/email-markating)" },
  { id: "bulk-sms",             label: "Bulk SMS / SMS Gateway",   group: "System & Administration", description: "Send SMS campaigns to teachers or any number through paired gateway phones (/sms)" },
  { id: "settings",             label: "System Settings",          group: "System & Administration", description: "Platform configuration and ID card settings" },
  { id: "system-health",        label: "System Health & Status",   group: "System & Administration", description: "Server telemetry, database connection status" },
  { id: "audit-logs",           label: "Security Audit Logs",      group: "System & Administration", description: "Security events, modifications audit trail" },
  { id: "visitor-stats",        label: "Visitor Analytics",        group: "System & Administration", description: "Website traffic and conversion analytics" },
  { id: "system-logs",          label: "Server Logs",              group: "System & Administration", description: "Error logs and performance metrics" },
  { id: "ai-assistant",         label: "AI Assistant",             group: "System & Administration", description: "Automated support and operational AI" },
];

export const PERMISSION_MODULE_GROUPS: Record<string, PermissionModule[]> = PERMISSION_MODULES.reduce((acc: any, p) => {
  if (!acc[p.group]) acc[p.group] = [];
  acc[p.group].push(p);
  return acc;
}, {});

/**
 * Normalizes module IDs to check known aliases (e.g. 'sms' <-> 'bulk-sms')
 */
export function getModuleAliases(moduleId: string): string[] {
  if (moduleId === "sms" || moduleId === "bulk-sms") {
    return ["bulk-sms", "sms"];
  }
  if (moduleId === "email-marketing" || moduleId === "email-markating") {
    return ["email-marketing", "email-markating"];
  }
  if (moduleId === "online-payment" || moduleId === "online-payments") {
    return ["online-payment", "online-payments", "finance-billing", "finance"];
  }
  return [moduleId];
}

/**
 * Check if a user or permission array has a specific CRUD action on a module
 */
export function hasModuleAction(
  permissions: string[] | null | undefined,
  moduleId: string,
  action: CrudAction = "read"
): boolean {
  if (!permissions) return false;
  if (permissions.includes("*")) return true;

  const modDef = PERMISSION_MODULES.find((m) => m.id === moduleId);
  if (modDef?.superAdminOnlyActions?.includes(action)) {
    return false;
  }

  const candidateModules = getModuleAliases(moduleId);

  for (const mid of candidateModules) {
    if (action === "read") {
      // Read is allowed if user has mid, mid:read, or any action on mid
      if (
        permissions.includes(mid) ||
        permissions.includes(`${mid}:read`) ||
        permissions.includes(`${mid}:create`) ||
        permissions.includes(`${mid}:update`) ||
        permissions.includes(`${mid}:delete`)
      ) {
        return true;
      }
    } else {
      if (permissions.includes(`${mid}:${action}`)) {
        return true;
      }
    }
  }

  return false;
}

export interface ModulePermissionSummary {
  hasRead: boolean;
  hasCreate: boolean;
  hasUpdate: boolean;
  hasDelete: boolean;
  isFull: boolean;
  isReadOnly: boolean;
  hasAny: boolean;
  actionCount: number;
}

/**
 * Summarize CRUD status for a single module within a permissions list
 */
export function getModulePermissionSummary(
  permissions: string[] | null | undefined,
  moduleId: string
): ModulePermissionSummary {
  const perms = permissions || [];
  const modDef = PERMISSION_MODULES.find((m) => m.id === moduleId);
  const superOnly = modDef?.superAdminOnlyActions || [];

  if (perms.includes("*")) {
    const hasCreate = !superOnly.includes("create");
    const hasUpdate = !superOnly.includes("update");
    const hasDelete = !superOnly.includes("delete");
    return {
      hasRead: true,
      hasCreate,
      hasUpdate,
      hasDelete,
      isFull: true,
      isReadOnly: false,
      hasAny: true,
      actionCount: [true, hasCreate, hasUpdate, hasDelete].filter(Boolean).length,
    };
  }

  const candidateModules = getModuleAliases(moduleId);

  const hasCreate = !superOnly.includes("create") && candidateModules.some((mid) => perms.includes(`${mid}:create`));
  const hasUpdate = !superOnly.includes("update") && candidateModules.some((mid) => perms.includes(`${mid}:update`));
  const hasDelete = !superOnly.includes("delete") && candidateModules.some((mid) => perms.includes(`${mid}:delete`));
  const hasRead =
    candidateModules.some(
      (mid) =>
        perms.includes(`${mid}:read`) ||
        perms.includes(mid)
    ) ||
    hasCreate ||
    hasUpdate ||
    hasDelete;

  const count = [hasRead, hasCreate, hasUpdate, hasDelete].filter(Boolean).length;
  const isFull =
    hasRead &&
    (superOnly.includes("create") || hasCreate) &&
    (superOnly.includes("update") || hasUpdate) &&
    (superOnly.includes("delete") || hasDelete);
  const isReadOnly = hasRead && !hasCreate && !hasUpdate && !hasDelete;

  return {
    hasRead,
    hasCreate,
    hasUpdate,
    hasDelete,
    isFull,
    isReadOnly,
    hasAny: count > 0,
    actionCount: count,
  };
}

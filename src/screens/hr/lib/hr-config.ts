// Mirrors the website's src/lib/hr-config.ts, unchanged: shared by the HR employee list page and its API.

/** Permission module (see PERMISSION_MODULES) that lets a role open the employee list. */
export const HR_EMPLOYEES_MODULE = "hr-employees";

export const EMPLOYEE_STATUS_FILTERS = ["all", "active", "inactive"] as const;
export type EmployeeStatusFilter = (typeof EMPLOYEE_STATUS_FILTERS)[number];

export const EMPLOYEE_SORTS = ["name", "newest"] as const;
export type EmployeeSort = (typeof EMPLOYEE_SORTS)[number];

export const EMPLOYEE_PAGE_SIZE = 20;
export const EMPLOYEE_MAX_PAGE_SIZE = 100;
export const EMPLOYEE_SEARCH_MAX = 80;
export const EMPLOYEE_ROLE_MAX = 60;

/** One person with a login in the User collection, whatever their role. Never carries the password or permissions. */
export interface EmployeeRow {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  emergencyContactNumber: string;
  designation: string;
  employeeId: string;
  bloodGroup: string;
  department: string;
  role: string;
  avatar: string;
  isActive: boolean;
  lastLogin: string | null;
  createdAt: string | null;
}

export interface RoleCount {
  role: string;
  count: number;
}

/** Counts over every user, whatever filter is applied to the list. */
export interface EmployeeOverview {
  total: number;
  active: number;
  inactive: number;
  roles: RoleCount[];
}

export interface EmployeeListData {
  items: EmployeeRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  overview: EmployeeOverview;
}

const ADMIN_ROLES = new Set(["admin", "super-admin"]);

export const isAdminRole = (role: string) => ADMIN_ROLES.has(role.trim().toLowerCase().replace(/[\s_]+/g, "-"));

/** "super-admin" becomes "Super Admin"; roles already written with capitals ("New Sales") are kept as they are. */
export function roleLabel(role: string): string {
  const text = role.replace(/[-_]+/g, " ").trim();
  if (!text) return "No role";
  return text === text.toLowerCase() ? text.replace(/\b\w/g, (letter) => letter.toUpperCase()) : text;
}

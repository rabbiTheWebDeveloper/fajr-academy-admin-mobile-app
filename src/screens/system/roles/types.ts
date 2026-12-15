import type { CrudAction } from "@/lib/permissions";
import type { Tone } from "@/theme/palette";

/** A Role document as GET /api/roles returns it (with the live user count added by the route) */
export interface Role {
  _id: string;
  name: string;
  description?: string;
  permissions?: string[];
  status?: "active" | "inactive";
  usersCount?: number;
  /** The role it reports to on the Workflow chart; null/absent = the CEO */
  reportsTo?: string | null;
}

export interface RolesReply {
  success?: boolean;
  roles?: Role[];
  message?: string;
}

/** A dashboard account (the User collection) as GET /api/users returns it, without the password */
export interface UserAccount {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  role: string;
  isActive?: boolean;
  avatar?: string;
  employeeId?: string;
  designation?: string;
  department?: string;
  emergencyContactNumber?: string;
  bloodGroup?: string;
}

export interface UsersReply {
  success?: boolean;
  users?: UserAccount[];
  total?: number;
  page?: number;
  totalPages?: number;
  message?: string;
}

/** The roles the website marks with a "System" badge */
export const SYSTEM_ROLE_NAMES = ["admin", "super-admin"];

/** The four action chips, in the website's order, with the app's tone for each (blue / green / amber / rose) */
export const ACTION_CHIPS: { id: CrudAction; short: string; label: string; tone: Tone }[] = [
  { id: "read", short: "R", label: "Read", tone: "primary" },
  { id: "create", short: "C", label: "Create", tone: "success" },
  { id: "update", short: "U", label: "Update", tone: "warning" },
  { id: "delete", short: "D", label: "Delete", tone: "danger" },
];

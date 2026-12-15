import type { PagedReply } from "@/screens/staff/shared";

/** The website's department list (staff-management/page.tsx) */
export const DEPARTMENTS = [
  { value: "after-sales", label: "After Sales" },
  { value: "sales", label: "Sales" },
  { value: "business-development", label: "Business Development" },
  { value: "marketing", label: "Marketing" },
  { value: "cam", label: "CAM" },
  { value: "customer-executive", label: "Customer Executive" },
  { value: "admin", label: "Admin" },
  { value: "hr", label: "HR" },
  { value: "finance", label: "Finance" },
  { value: "it", label: "IT" },
  { value: "other", label: "Other" },
];

export const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "on-leave", label: "On Leave" },
  { value: "terminated", label: "Terminated" },
];

export const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
];

export const EMPLOYMENT_OPTIONS = [
  { value: "full-time", label: "Full-time" },
  { value: "part-time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "intern", label: "Intern" },
];

export const STATUS_TONE: Record<string, "success" | "neutral" | "warning" | "danger"> = {
  active: "success",
  inactive: "neutral",
  "on-leave": "warning",
  terminated: "danger",
  suspended: "warning",
};

export function deptLabel(value?: string): string {
  return DEPARTMENTS.find((d) => d.value === value)?.label || value || "";
}

/** One row of GET /api/staff (today the route returns user accounts mapped to this shape, source "user_account") */
export interface StaffMember {
  _id: string;
  staffId?: string;
  fullName: string;
  email?: string;
  phone?: string;
  gender?: string;
  department?: string;
  designation?: string;
  employmentType?: string;
  basicSalary?: number;
  status?: string;
  avatar?: string;
  source?: string;
  joiningDate?: string;
  presentAddress?: string;
  permanentAddress?: string;
  bio?: string;
  createdAt?: string;
}

/** A row mapped from the User collection: the /api/staff/{id} routes only look in the Staff collection */
export function isUserAccount(staff: StaffMember | null | undefined): boolean {
  return staff?.source === "user_account";
}

export interface StaffListReply extends PagedReply {
  staff: StaffMember[];
}

export interface StaffForm {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  gender: string;
  department: string;
  designation: string;
  employmentType: string;
  basicSalary: string;
  presentAddress: string;
  permanentAddress: string;
  bio: string;
  useDefaultPassword: boolean;
}

export const EMPTY_FORM: StaffForm = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  gender: "",
  department: "",
  designation: "",
  employmentType: "full-time",
  basicSalary: "",
  presentAddress: "",
  permanentAddress: "",
  bio: "",
  useDefaultPassword: false,
};

/** The edit form filled from a record, as the website's openEdit does */
export function formFromStaff(s: StaffMember): StaffForm {
  return {
    fullName: s.fullName || "",
    email: s.email || "",
    phone: s.phone || "",
    password: "",
    gender: s.gender || "",
    department: s.department || "",
    designation: s.designation || "",
    employmentType: s.employmentType || "full-time",
    basicSalary: String(s.basicSalary || ""),
    presentAddress: s.presentAddress || "",
    permanentAddress: s.permanentAddress || "",
    bio: s.bio || "",
    useDefaultPassword: false,
  };
}

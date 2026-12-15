/** The signed-in account as GET /api/auth/me returns it (a User document without the password) */
export interface MeUser {
  _id: string;
  fullName?: string;
  email?: string;
  phone?: string;
  role?: string;
  avatar?: string;
  designation?: string;
  employeeId?: string;
  bloodGroup?: string;
  department?: string;
  emergencyContactNumber?: string;
}

export interface MeReply {
  success?: boolean;
  user?: MeUser;
  message?: string;
}

/** The editable profile, with the website's defaults filled in */
export interface ProfileForm {
  fullName: string;
  phone: string;
  emergencyContactNumber: string;
  designation: string;
  employeeId: string;
  bloodGroup: string;
  department: string;
  avatar: string;
}

/** One login or logout of this account (GET /api/auth/sessions, built from the audit log) */
export interface SessionItem {
  _id?: string;
  action: "LOGIN" | "LOGOUT" | string;
  ip?: string;
  userAgent?: string;
  browser?: string;
  os?: string;
  deviceType?: "mobile" | "tablet" | "desktop" | string;
  deviceLabel?: string;
  status?: string;
  createdAt?: string;
  isCurrent?: boolean;
}

export interface SessionsReply {
  success?: boolean;
  currentSession?: SessionItem | null;
  sessions?: SessionItem[];
  total?: number;
  message?: string;
}

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

/** The fields the ID card prints */
export interface CardProfile {
  _id?: string;
  fullName?: string;
  designation?: string;
  employeeId?: string;
  bloodGroup?: string;
  avatar?: string;
  role?: string;
}

/**
 * What the card shows, worked out exactly as the website's OfficialIDCard (src/components/TeacherOfficialIDCard.tsx):
 * upper-case name and designation, the employee ID or "FJRA-" + the last four characters of the account id,
 * and "A+" when no blood group is set.
 */
export function cardText(profile: CardProfile) {
  const fullName = (profile.fullName || "OFFICIAL NAME").toUpperCase();
  const designation = (profile.designation || (profile.role ? profile.role.replace("-", " ") : "ADMINISTRATOR")).toUpperCase();
  const id = profile.employeeId || (profile._id ? `FJRA-${profile._id.slice(-4).toUpperCase()}` : "FJRA-0001");
  const bloodGroup = profile.bloodGroup || "A+";
  // The website shrinks long names so they stay on one line
  const nameSize = fullName.length > 25 ? 19 : fullName.length > 17 ? 14 : 21;
  return { fullName, designation, id, bloodGroup, nameSize };
}

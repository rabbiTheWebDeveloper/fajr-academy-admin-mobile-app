import { formatNumber } from "@/lib/format";

/** GET /api/admin/affiliation (src/app/api/admin/affiliation/route.js on the website) */

export interface AffiliatedStudent {
  _id: string;
  studentId: string;
  fullName: string;
  email: string;
  phone: string;
  status: string;
  monthlyFee: number;
  admissionFee: number;
  courseTitle: string;
  registeredAt: string;
  totalPaid: number;
}

export interface AffiliateUser {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  avatar: string;
  /** "user", "staff" or "campaign" */
  type: string;
  affiliateLink: string;
  totalStudents: number;
  activeStudents: number;
  inactiveStudents: number;
  totalRevenue: number;
  students: AffiliatedStudent[];
}

export interface AffiliationStats {
  totalAffiliatedStudents: number;
  totalActiveAffiliated: number;
  totalInactiveAffiliated: number;
  totalRevenue: number;
  activeAffiliatesCount: number;
  totalAffiliatesCount: number;
}

export interface AffiliationReply {
  success: boolean;
  stats?: AffiliationStats;
  affiliates?: AffiliateUser[];
}

/** The registration page the links point at (the same fixed address the server and the website build) */
export const REGISTRATION_BASE = "https://app.fajracademy.io/student-registration?crm=";

export function customLink(tag: string): string {
  return `${REGISTRATION_BASE}${encodeURIComponent(tag.trim())}`;
}

/** The website's WhatsApp share text */
export function shareMessage(link: string): string {
  return `Assalamu Alaikum! Register as a student at FAJR Academy using this official link: ${link}`;
}

/** The website's QR image: the same public QR service and size it uses */
export function qrImageUrl(link: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(link)}`;
}

/** `৳${n.toLocaleString()}` */
export function taka(n: number | null | undefined): string {
  return `৳${formatNumber(n || 0, 3)}`;
}

export const ROLE_FILTERS = [
  { value: "all", label: "All Roles" },
  { value: "admin", label: "Admins & Super-Admins" },
  { value: "staff", label: "Staff & Managers" },
  { value: "campaign", label: "Custom Campaigns" },
];

export const CONVERSION_FILTERS = [
  { value: "all", label: "All Conversion States" },
  { value: "has-students", label: "Has Registered Students (≥ 1)" },
  { value: "no-students", label: "Zero Registrations (0)" },
];

/** The website's filteredAffiliates rule */
export function filterAffiliates(affiliates: AffiliateUser[], search: string, role: string, conversion: string): AffiliateUser[] {
  const q = search.toLowerCase().trim();
  return affiliates.filter((aff) => {
    const matchSearch = !q || aff.fullName.toLowerCase().includes(q) || aff.email.toLowerCase().includes(q) || aff.phone.toLowerCase().includes(q) || aff._id.toLowerCase().includes(q) || aff.role.toLowerCase().includes(q);
    const matchRole =
      role === "all" ||
      (role === "admin" && ["admin", "super-admin"].includes(aff.role)) ||
      (role === "staff" && !["admin", "super-admin", "custom-campaign"].includes(aff.role)) ||
      (role === "campaign" && aff.role === "custom-campaign");
    const matchStatus = conversion === "all" || (conversion === "has-students" && aff.totalStudents > 0) || (conversion === "no-students" && aff.totalStudents === 0);
    return matchSearch && matchRole && matchStatus;
  });
}

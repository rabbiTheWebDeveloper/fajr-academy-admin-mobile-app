/**
 * Small helpers shared by the teacher-ops screens.
 *
 * isIdCardAuthorized is a copy of the function of the same name in the website's
 * src/app/(dashboard)/teachers/page.tsx (who may change a teacher's ID card status). Keep the two in step.
 */

/**
 * A phone number as WhatsApp wants it (country code, digits only).
 * Local Bangladeshi numbers ("017…") get the 88 prefix; anything else is passed through as digits.
 */
export function whatsappNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("01")) return `88${digits}`;
  return digits;
}

interface IdCardUser {
  role?: unknown;
  department?: unknown;
  designation?: unknown;
  permissions?: unknown;
}

export function isIdCardAuthorized(user: IdCardUser | null | undefined): boolean {
  if (!user) return false;
  const role = String(user.role || "").toLowerCase().trim();
  const dept = String(user.department || "").toLowerCase().trim();
  const designation = String(user.designation || "").toLowerCase().trim();
  const permissions: string[] = Array.isArray(user.permissions) ? user.permissions.filter((p): p is string => typeof p === "string") : [];

  if (role === "super-admin" || role === "superadmin" || permissions.includes("*")) return true;
  if (role === "admin" || role.includes("admin")) return true;
  if (role === "hr" || dept === "hr" || role.includes("hr") || dept.includes("hr")) return true;

  // Normalize string helper (removes spaces, hyphens, underscores)
  const normalize = (str: unknown) =>
    String(str || "")
      .toLowerCase()
      .replace(/[\s\-_]+/g, "")
      .trim();

  const normRole = normalize(user.role);
  const normDept = normalize(user.department);
  const normDesig = normalize(user.designation);

  const isOpsMatch = (val: string) =>
    val === "operationslead" || val === "operationlead" || val.includes("operationslead") || val.includes("operationlead") || val === "operations" || val === "operation";

  if (isOpsMatch(normRole) || isOpsMatch(normDept) || isOpsMatch(normDesig)) return true;

  if (
    role.includes("operations lead") ||
    role.includes("operation lead") ||
    dept.includes("operations lead") ||
    dept.includes("operation lead") ||
    designation.includes("operations lead") ||
    designation.includes("operation lead")
  ) {
    return true;
  }

  if (
    permissions.some((p) => {
      const normP = normalize(p);
      return normP === "operationslead" || normP.includes("operationslead") || normP.includes("operationlead") || normP.includes("idcard") || p === "teacher-management" || p === "teacher-management:update";
    })
  ) {
    return true;
  }

  return false;
}

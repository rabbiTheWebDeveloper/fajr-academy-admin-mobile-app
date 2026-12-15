/**
 * The permission-matrix rules of the Roles page, copied from the website's src/app/(dashboard)/roles/page.tsx
 * (toggleAction, toggleModuleFull, toggleModuleReadOnly, setGroupFull, setGroupReadOnly, clearGroup,
 * selectAllFullAccess, selectAllReadOnly). They are pure functions here: each takes the role's permission list
 * and returns the new one, so the app saves exactly the same "module", "module:action" and "*" strings.
 */
import { PERMISSION_MODULES, PERMISSION_MODULE_GROUPS, getModuleAliases, getModulePermissionSummary, hasModuleAction, type CrudAction, type PermissionModule } from "@/lib/permissions";

/** True for every string that belongs to one of the given module ids (the bare id or any "id:action") */
function belongsTo(permission: string, ids: string[]): boolean {
  return ids.some((id) => permission === id || permission === `${id}:read` || permission === `${id}:create` || permission === `${id}:update` || permission === `${id}:delete`);
}

const fullStrings = (id: string) => [id, `${id}:read`, `${id}:create`, `${id}:update`, `${id}:delete`];

/** One R / C / U / D chip. Turning Read off removes the whole module; turning C, U or D on also grants Read. */
export function toggleAction(permissions: string[], moduleId: string, action: CrudAction): string[] {
  let current = [...permissions];
  const checked = hasModuleAction(current, moduleId, action);
  const aliases = getModuleAliases(moduleId);

  if (action === "read") {
    if (checked) {
      current = current.filter((p) => !belongsTo(p, aliases));
    } else {
      for (const id of aliases) {
        if (!current.includes(id)) current.push(id);
        if (!current.includes(`${id}:read`)) current.push(`${id}:read`);
      }
    }
  } else if (checked) {
    current = current.filter((p) => !aliases.some((id) => p === `${id}:${action}`));
  } else {
    for (const id of aliases) {
      if (!current.includes(id)) current.push(id);
      if (!current.includes(`${id}:read`)) current.push(`${id}:read`);
      if (!current.includes(`${id}:${action}`)) current.push(`${id}:${action}`);
    }
  }
  return current;
}

/** The row's "Full" button: grants all four actions, or removes the module when it already has all four */
export function toggleModuleFull(permissions: string[], moduleId: string): string[] {
  const summary = getModulePermissionSummary(permissions, moduleId);
  const aliases = getModuleAliases(moduleId);
  const current = permissions.filter((p) => !belongsTo(p, aliases));
  if (!summary.isFull) {
    for (const id of aliases) current.push(...fullStrings(id));
  }
  return current;
}

/** The row's "Read" button: leaves the module with Read only */
export function setModuleReadOnly(permissions: string[], moduleId: string): string[] {
  const aliases = getModuleAliases(moduleId);
  const current = permissions.filter((p) => !belongsTo(p, aliases));
  for (const id of aliases) current.push(id, `${id}:read`);
  return current;
}

/** "Full Group": every module of the group gets all four actions */
export function setGroupFull(permissions: string[], group: string): string[] {
  let current = [...permissions];
  for (const m of PERMISSION_MODULE_GROUPS[group] || []) {
    const aliases = getModuleAliases(m.id);
    current = current.filter((p) => !belongsTo(p, aliases));
    for (const id of aliases) current.push(...fullStrings(id));
  }
  return Array.from(new Set(current));
}

/** "Read-Only Group": every module of the group gets Read only */
export function setGroupReadOnly(permissions: string[], group: string): string[] {
  let current = [...permissions];
  for (const m of PERMISSION_MODULE_GROUPS[group] || []) {
    const aliases = getModuleAliases(m.id);
    current = current.filter((p) => !belongsTo(p, aliases));
    for (const id of aliases) current.push(id, `${id}:read`);
  }
  return Array.from(new Set(current));
}

/** "Clear": removes every permission of the group's modules */
export function clearGroup(permissions: string[], group: string): string[] {
  const groupIds = new Set((PERMISSION_MODULE_GROUPS[group] || []).flatMap((m) => getModuleAliases(m.id)));
  return permissions.filter((p) => {
    const baseId = p.split(":")[0];
    return !groupIds.has(baseId) && !groupIds.has(p);
  });
}

/** "Full Access All": the explicit list of every module with all four actions (not the "*" wildcard) */
export function allFullAccess(): string[] {
  return Array.from(new Set(PERMISSION_MODULES.flatMap((m) => getModuleAliases(m.id).flatMap(fullStrings))));
}

/** "Read-Only All" */
export function allReadOnly(): string[] {
  return Array.from(new Set(PERMISSION_MODULES.flatMap((m) => getModuleAliases(m.id).flatMap((id) => [id, `${id}:read`]))));
}

/** The website's module search: label, id, description or group name */
export function filterGroups(query: string): [string, PermissionModule[]][] {
  const entries = Object.entries(PERMISSION_MODULE_GROUPS) as [string, PermissionModule[]][];
  const q = query.trim().toLowerCase();
  if (!q) return entries;
  const result: [string, PermissionModule[]][] = [];
  for (const [group, modules] of entries) {
    const matched = modules.filter((m) => m.label.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) || (!!m.description && m.description.toLowerCase().includes(q)) || group.toLowerCase().includes(q));
    if (matched.length > 0) result.push([group, matched]);
  }
  return result;
}

/** How many of the module actions a list grants (each module counts up to four) */
export function grantedActionCount(permissions: string[], modules: PermissionModule[] = PERMISSION_MODULES): number {
  return modules.reduce((sum, m) => sum + getModulePermissionSummary(permissions, m.id).actionCount, 0);
}

export interface RoleOverview {
  isWildcard: boolean;
  /** Modules with at least one action */
  activeModules: PermissionModule[];
  fullCount: number;
  readOnlyCount: number;
}

/** The "CRUD Permissions Overview" column of the roles table */
export function roleOverview(permissions: string[] | undefined): RoleOverview {
  const perms = permissions || [];
  const isWildcard = perms.includes("*");
  if (isWildcard) return { isWildcard, activeModules: PERMISSION_MODULES, fullCount: PERMISSION_MODULES.length, readOnlyCount: 0 };
  let fullCount = 0;
  let readOnlyCount = 0;
  const activeModules: PermissionModule[] = [];
  for (const m of PERMISSION_MODULES) {
    const s = getModulePermissionSummary(perms, m.id);
    if (s.hasAny) activeModules.push(m);
    if (s.isFull) fullCount += 1;
    if (s.isReadOnly) readOnlyCount += 1;
  }
  return { isWildcard, activeModules, fullCount, readOnlyCount };
}

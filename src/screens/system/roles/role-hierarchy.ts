// The Workflow chart on the Roles page: the CEO at the top, then each role under the role it reports to, with the
// people who hold it. Safe in the browser and on the server (the hierarchy route uses wouldLoop).
// The CEO is the super admin account(s); a Role document named "super-admin" or "CEO" is shown as the CEO box rather
// than as a role of its own. A role that reports to nobody, or to a role that no longer exists, reports to the CEO.

export interface HierarchyRole {
  _id: string;
  name: string;
  description?: string;
  reportsTo?: string | null;
  status?: string;
}

export interface HierarchyUser {
  _id: string;
  fullName?: string;
  role?: string;
  designation?: string;
  employeeId?: string;
  avatar?: string;
  isActive?: boolean;
}

export interface RoleNode {
  role: HierarchyRole;
  members: HierarchyUser[];
  children: RoleNode[];
  /** Everyone in this role and every role under it */
  teamSize: number;
}

export interface Hierarchy {
  ceo: HierarchyUser[];
  /** Roles that report straight to the CEO */
  top: RoleNode[];
  /** Active users whose role has no Role document (and is not the CEO), so they have no place on the chart */
  unplaced: HierarchyUser[];
  roleCount: number;
}

const normal = (value?: string) => String(value ?? "").trim().toLowerCase().replace(/[\s_]+/g, "-");

/** True for the role names that mean the CEO box */
export const isCeoRoleName = (name?: string) => ["super-admin", "superadmin", "ceo"].includes(normal(name));

const byName = (a: { name?: string; fullName?: string }, b: { name?: string; fullName?: string }) =>
  String(a.name ?? a.fullName ?? "").localeCompare(String(b.name ?? b.fullName ?? ""), undefined, { sensitivity: "base" });

/**
 * True when making `roleId` report to `newParentId` would make a loop (a role reporting to itself or to someone in
 * its own team). `parents` maps each role id to the id it reports to now.
 */
export function wouldLoop(roleId: string, newParentId: string | null, parents: Map<string, string | null>): boolean {
  const seen = new Set<string>();
  let at = newParentId;
  while (at) {
    if (at === roleId) return true;
    if (seen.has(at)) return true; // already a loop in the data
    seen.add(at);
    at = parents.get(at) ?? null;
  }
  return false;
}

/** Ids of the roles in `roleId`'s team (everyone under it), which it may not report to */
export function teamOf(roleId: string, roles: HierarchyRole[]): Set<string> {
  const childrenOf = new Map<string, string[]>();
  for (const r of roles) {
    const parent = r.reportsTo ? String(r.reportsTo) : "";
    if (!childrenOf.has(parent)) childrenOf.set(parent, []);
    childrenOf.get(parent)!.push(String(r._id));
  }
  const team = new Set<string>();
  const queue = [...(childrenOf.get(roleId) ?? [])];
  while (queue.length) {
    const id = queue.shift()!;
    if (team.has(id)) continue;
    team.add(id);
    queue.push(...(childrenOf.get(id) ?? []));
  }
  return team;
}

/** Builds the chart. Only active users are placed; a loop in the data is broken by hanging that role under the CEO. */
export function buildHierarchy(roles: HierarchyRole[], users: HierarchyUser[]): Hierarchy {
  const active = users.filter((u) => u.isActive !== false);
  const chartRoles = roles.filter((r) => !isCeoRoleName(r.name));
  const ids = new Set(chartRoles.map((r) => String(r._id)));
  const parents = new Map(chartRoles.map((r) => [String(r._id), r.reportsTo && ids.has(String(r.reportsTo)) ? String(r.reportsTo) : null]));
  // A role caught in a loop reports to the CEO, so every role appears exactly once
  for (const [id, parent] of parents) if (parent && wouldLoop(id, parent, parents)) parents.set(id, null);

  const membersOf = new Map<string, HierarchyUser[]>();
  const roleNames = new Set(chartRoles.map((r) => r.name));
  const ceo: HierarchyUser[] = [];
  const unplaced: HierarchyUser[] = [];
  for (const u of active) {
    if (isCeoRoleName(u.role)) ceo.push(u);
    else if (u.role && roleNames.has(u.role)) {
      if (!membersOf.has(u.role)) membersOf.set(u.role, []);
      membersOf.get(u.role)!.push(u);
    } else unplaced.push(u);
  }

  const nodes = new Map<string, RoleNode>(
    chartRoles.map((r) => [String(r._id), { role: r, members: (membersOf.get(r.name) ?? []).sort(byName), children: [], teamSize: 0 }])
  );
  const top: RoleNode[] = [];
  for (const [id, node] of nodes) {
    const parent = parents.get(id);
    if (parent) nodes.get(parent)!.children.push(node);
    else top.push(node);
  }
  const finish = (node: RoleNode): number => {
    node.children.sort((a, b) => byName(a.role, b.role));
    node.teamSize = node.members.length + node.children.reduce((sum, child) => sum + finish(child), 0);
    return node.teamSize;
  };
  top.sort((a, b) => byName(a.role, b.role)).forEach(finish);

  return { ceo: ceo.sort(byName), top, unplaced: unplaced.sort(byName), roleCount: chartRoles.length };
}

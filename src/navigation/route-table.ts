import type React from "react";

/**
 * The list of screens, kept apart from the screens themselves so that navigation helpers (useNav) can look
 * routes up without importing every screen (which would be a circular import).
 * AdminNavigator fills the table once at start-up from src/navigation/registry.ts.
 */

export interface RouteDef {
  /** Unique screen name: nav.go("Students") */
  name: string;
  /** Shown in the app bar */
  title: string;
  /** The website page this screen stands for ("/students"); used to open website-style links */
  path?: string;
  /** Module id from src/lib/permissions.ts; the screen needs "read" on it. Leave out for screens open to every dashboard user. */
  permission?: string;
  component: React.ComponentType;
}

export const TABS_HOST = "AdminTabs";

let table: RouteDef[] = [];
let byName = new Map<string, RouteDef>();
let byPathLongestFirst: RouteDef[] = [];

export function setRouteTable(routes: RouteDef[]): void {
  table = routes;
  byName = new Map(routes.map((route) => [route.name, route]));
  byPathLongestFirst = routes.filter((route) => !!route.path).sort((a, b) => (b.path as string).length - (a.path as string).length);
}

export function allRoutes(): RouteDef[] {
  return table;
}

export function routeByName(name: string): RouteDef | undefined {
  return byName.get(name);
}

/**
 * Finds the screen for a website path. Query parameters become route params
 * ("/salary-reports?view=month" -> SalaryReports { view: "month" }).
 * Returns null for anything that is not a dashboard page.
 */
export function routeForPath(url: string | null | undefined): { name: string; params: Record<string, unknown> | undefined } | null {
  if (!url) return null;
  let path = String(url).trim();
  const absolute = path.match(/^https?:\/\/[^/]+(\/.*)?$/i);
  if (absolute) {
    if (!/^https?:\/\/(app\.)?fajracademy\.io(\/|$)/i.test(path)) return null;
    path = absolute[1] || "/";
  }
  if (!path.startsWith("/")) return null;
  const [bare, query = ""] = path.split("#")[0].split("?");
  const clean = bare.length > 1 ? bare.replace(/\/+$/, "") : bare;
  const match = byPathLongestFirst.find((route) => (route.path === "/" ? clean === "/" : clean === route.path || clean.startsWith(`${route.path}/`)));
  if (!match) return null;
  const params: Record<string, unknown> = {};
  for (const pair of query.split("&")) {
    if (!pair) continue;
    const [key, value = ""] = pair.split("=");
    try {
      params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, " "));
    } catch {
      params[key] = value;
    }
  }
  return { name: match.name, params: Object.keys(params).length ? params : undefined };
}

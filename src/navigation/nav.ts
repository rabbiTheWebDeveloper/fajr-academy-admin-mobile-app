import { createContext, useCallback, useContext, useMemo } from "react";
import { StackActions, useNavigation, useRoute } from "@react-navigation/native";

import { openExternal } from "@/lib/device";
import { TABS_HOST, routeByName, routeForPath } from "@/navigation/route-table";

/** The screens that sit in the bottom tab bar for the signed-in role (set by AdminNavigator) */
export const TabNamesContext = createContext<readonly string[]>([]);

type Params = Record<string, unknown> | undefined;

interface Nav {
  /** Open a screen by name: go("Students") or go("SalaryReports", { view: "month" }) */
  go: (name: string, params?: Params) => void;
  /** Go back one screen (does nothing on a tab's first screen) */
  back: () => void;
  /**
   * Open a website-style address: "/students" opens that screen, an https link opens outside the app.
   * Returns false when the address leads nowhere.
   */
  openPath: (url: string | null | undefined) => boolean;
}

/** The app's root stack navigator, seen from any screen (tab screens sit one level below it) */
function stackOf(navigation: any): any | null {
  let current = navigation;
  while (current) {
    if (current.getState?.()?.type === "stack") return current;
    current = current.getParent?.();
  }
  return null;
}

/** Whether two sets of route params point at the same record: same `id`, or neither names one */
function sameRecord(a: Params, b: Params): boolean {
  const idA = a?.id;
  const idB = b?.id;
  if (idA === undefined && idB === undefined) return true;
  return idA !== undefined && idB !== undefined && String(idA) === String(idB);
}

/** Navigation for screens: by route name, or by the website path a notification or shortcut carries */
export function useNav(): Nav {
  const navigation = useNavigation<any>();
  const tabNames = useContext(TabNamesContext);

  const go = useCallback(
    (name: string, params?: Params) => {
      // A tab lives inside the tabs host at the bottom of the stack. popTo returns to that host (closing any
      // pushed pages above it) instead of stacking a second copy of the tabs.
      if (tabNames.includes(name)) {
        navigation.dispatch(StackActions.popTo(TABS_HOST, { screen: name, params }));
        return;
      }
      if (!routeByName(name)) return;
      // React Navigation 7 pushes a new copy on navigate(). Going "to the Classes page" from a page above it
      // should go back to the copy already in the stack instead, unless it shows a different record (another id).
      const stack = stackOf(navigation);
      const existing = stack ? [...stack.getState().routes].reverse().find((route) => route.name === name) : undefined;
      if (stack && existing && sameRecord(existing.params as Params, params)) {
        // The params replace the old ones, like opening the page's web address again (a fresh object even when
        // there are none, so the page can tell it was opened anew)
        stack.dispatch(StackActions.popTo(name, params ?? {}));
      } else {
        (stack ?? navigation).dispatch(StackActions.push(name, params));
      }
    },
    [navigation, tabNames]
  );

  const back = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
  }, [navigation]);

  const openPath = useCallback(
    (url: string | null | undefined) => {
      const target = routeForPath(url);
      if (target) {
        go(target.name, target.params);
        return true;
      }
      if (url && /^(https?:|tel:|mailto:)/i.test(url)) {
        void openExternal(url);
        return true;
      }
      return false;
    },
    [go]
  );

  return useMemo(() => ({ go, back, openPath }), [go, back, openPath]);
}

/** The params the current screen was opened with (e.g. { id: "…" }) */
export function useRouteParams<T extends Record<string, unknown> = Record<string, unknown>>(): Partial<T> {
  const route = useRoute();
  return ((route.params as Partial<T> | undefined) ?? {}) as Partial<T>;
}

/**
 * Changes the title in the app bar from inside a screen (e.g. to the student's name on a detail screen).
 * Call it in an effect: useEffect(() => setTitle(student.fullName), [student]).
 */
export function useSetTitle(): (title: string) => void {
  const navigation = useNavigation<any>();
  return useCallback((title: string) => navigation.setParams({ __title: title }), [navigation]);
}

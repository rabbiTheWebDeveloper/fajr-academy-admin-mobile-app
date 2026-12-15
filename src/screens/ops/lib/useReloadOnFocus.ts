import { useCallback, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";

/**
 * Reloads quietly each time the screen comes back into view (not on the first focus, which the initial load
 * covers). For loaders other than useFetch, which has this built in (useKeepSessionFetch uses it).
 *
 * React Navigation runs a focus effect again whenever its callback changes while the screen is on show, so the
 * callback never changes and reads the latest `reload` from a ref: it only fires on a real return to the screen,
 * not on every change of the loader's parameters.
 */
export function useReloadOnFocus(reload: () => unknown): void {
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void reloadRef.current();
    }, [])
  );
}

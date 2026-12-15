import { useCallback, useRef } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

/**
 * Calls `reload` every `ms` milliseconds while the screen is on show and the app is in front; `undefined` stops it.
 *
 * The SMS lists poll faster while messages are going out, so their interval changes with the queue. useFetch's own
 * `pollMs` treats every interval change as a return to the screen and sends one extra reload each time, so these
 * intervals are timed here instead: a new interval only restarts the timer.
 */
export function usePoll(reload: () => void | Promise<void>, ms: number | undefined): void {
  const saved = useRef(reload);
  saved.current = reload;
  useFocusEffect(
    useCallback(() => {
      if (!ms) return undefined;
      const timer = setInterval(() => {
        if (AppState.currentState === "active") void saved.current();
      }, ms);
      return () => clearInterval(timer);
    }, [ms])
  );
}

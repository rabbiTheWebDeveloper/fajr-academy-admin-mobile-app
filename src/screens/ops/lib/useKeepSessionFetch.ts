import { useCallback, useEffect, useRef, useState } from "react";

import { ApiError, api, errorMessage } from "@/api/client";
import { useReloadOnFocus } from "@/screens/ops/lib/useReloadOnFocus";

type Params = Record<string, string | number | boolean | null | undefined>;

/**
 * useFetch for routes that answer 401 to a signed-in person who merely lacks the role: /api/admin/ceo-requests
 * lets only admin, super-admin and manager in and says 401 to everyone else. The app treats a normal 401 as
 * "session over" and signs out, so these calls keep the session and show `deniedMessage` instead.
 */
export function useKeepSessionFetch<T>(path: string, params: Params, deniedMessage: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const paramsKey = JSON.stringify(params);
  const requestId = useRef(0);
  const mounted = useRef(true);
  const hasData = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(
    async (mode: "initial" | "refresh" | "silent") => {
      const id = ++requestId.current;
      if (mode === "initial") {
        setLoading(true);
        // A fresh load (Retry, or new parameters) replaces the old outcome: the last error must not stay on
        // screen, with a live Retry button, while the new request is out (as in the shared useFetch)
        setError("");
      }
      if (mode === "refresh") setRefreshing(true);
      try {
        const reply = await api.get<T>(path, JSON.parse(paramsKey) as Params, { keepSessionOn401: true });
        if (!mounted.current || id !== requestId.current) return;
        hasData.current = true;
        setData(reply);
        setError("");
      } catch (e) {
        if (!mounted.current || id !== requestId.current) return;
        if (mode !== "silent" || !hasData.current) setError(deniedText(e, deniedMessage));
      } finally {
        if (mounted.current && id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [path, paramsKey, deniedMessage]
  );

  useEffect(() => {
    hasData.current = false;
    void run("initial");
  }, [run]);

  const refresh = useCallback(() => run("refresh"), [run]);
  const reload = useCallback(() => run("silent"), [run]);
  const retry = useCallback(() => {
    void run("initial");
  }, [run]);

  // A focus callback built on `run` would fire again on every params change, next to the initial load above
  useReloadOnFocus(reload);

  return { data, setData, loading, refreshing, error, refresh, reload, retry };
}

/** The message for a failed call: `deniedMessage` for the role refusal, the server's own words otherwise */
export function deniedText(e: unknown, deniedMessage: string): string {
  if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return deniedMessage;
  return errorMessage(e);
}

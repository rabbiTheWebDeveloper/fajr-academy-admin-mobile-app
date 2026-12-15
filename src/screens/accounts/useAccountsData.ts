import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";

import { errorMessage } from "@/api/client";
import type { Pagination, Params } from "@/screens/accounts/api";
import { useAccountsCall } from "@/screens/accounts/AccountsLock";

export interface AccountsData<T> {
  data: T | null;
  pagination: Pagination | null;
  /** A request for the current path / params / version is running (the previous data stays on screen meanwhile) */
  loading: boolean;
  /** Pull-to-refresh is running */
  refreshing: boolean;
  error: string;
  refresh: () => Promise<void>;
  reload: () => Promise<void>;
  retry: () => void;
}

/**
 * The website's useAccountsData: loads an Accounts endpoint (with the unlock token) and loads again whenever the
 * path, the params or `version` change. While it reloads, the previous data stays on screen so the page does not
 * jump; it also reloads quietly when the screen comes back into view, like the app's useFetch.
 */
export function useAccountsData<T>(path: string | null, params: Params | undefined, version = 0): AccountsData<T> {
  const call = useAccountsCall();
  const paramsKey = JSON.stringify(params ?? {});
  const [data, setData] = useState<T | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!path);
  const [refreshing, setRefreshing] = useState(false);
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
    async (mode: "load" | "refresh" | "silent") => {
      if (!path) return;
      const id = ++requestId.current;
      if (mode === "load") {
        // Drop the old error at once so Retry (or a new filter) shows the skeleton instead of the stale message
        setLoading(true);
        setError("");
      }
      if (mode === "refresh") setRefreshing(true);
      try {
        const res = await call<T>(path, { params: JSON.parse(paramsKey) as Params });
        if (!mounted.current || id !== requestId.current) return;
        hasData.current = true;
        setData(res.data ?? null);
        setPagination(res.pagination ?? null);
        setError("");
      } catch (e) {
        if (!mounted.current || id !== requestId.current) return;
        // A quiet reload that fails keeps what is on screen
        if (mode !== "silent" || !hasData.current) setError(errorMessage(e));
      } finally {
        if (mounted.current && id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [call, path, paramsKey]
  );

  // The data on screen belongs to this path and these params; a new key starts without it, so a failed
  // load for the new key shows its error instead of being taken for a quiet reload
  const dataKey = `${path ?? ""}|${paramsKey}`;
  const loadedKey = useRef(dataKey);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    if (loadedKey.current !== dataKey) {
      loadedKey.current = dataKey;
      hasData.current = false;
    }
    void run("load");
  }, [path, dataKey, run, version]);

  // The focus reload reads the latest `run` through a ref: if it depended on `run`, React Navigation would
  // re-run it on every params change while the screen is focused, sending a second, competing request
  const runRef = useRef(run);
  runRef.current = run;
  // It also runs one render after the focus, not in it. A link that pops back to this screen with another period (or
  // the Accounts tab coming back on show) has AccountsProvider move the shared period in the same step, but the focus
  // comes before that period has rendered, so reloading at once asked for the old period first, a reply only thrown
  // away. One render later the reload is skipped when the key changed since the focus (the effect above loads the
  // new key by itself). A period changed while the screen was hidden still gets its quiet reload on return.
  const loadKey = `${dataKey}|${version}`;
  const keyRef = useRef(loadKey);
  keyRef.current = loadKey;
  const keyAtFocus = useRef(loadKey);
  const [returns, setReturns] = useState(0);
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      keyAtFocus.current = keyRef.current;
      setReturns((n) => n + 1);
    }, [])
  );
  useEffect(() => {
    if (returns > 0 && keyRef.current === keyAtFocus.current) void runRef.current("silent");
  }, [returns]);

  const refresh = useCallback(() => run("refresh"), [run]);
  const reload = useCallback(() => run("silent"), [run]);
  const retry = useCallback(() => {
    void run("load");
  }, [run]);

  return { data, pagination, loading, refreshing, error, refresh, reload, retry };
}

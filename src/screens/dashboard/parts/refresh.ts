import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";

type Reload = () => Promise<void>;
type Register = (reload: Reload) => () => void;

/**
 * Each block of the dashboard loads its own data. Pulling the page down has to reload all of them, so every
 * block hands its reload function to this registry and the screen calls them together.
 */
const RefreshContext = createContext<Register | null>(null);

export const RefreshProvider = RefreshContext.Provider;

/** For the screen: `register` goes into <RefreshProvider>, `refreshAll` into pull-to-refresh */
export function useRefreshRegistry(): { register: Register; refreshAll: () => Promise<void> } {
  const reloads = useRef(new Set<Reload>()).current;

  const register = useCallback<Register>(
    (reload) => {
      reloads.add(reload);
      return () => {
        reloads.delete(reload);
      };
    },
    [reloads]
  );

  const refreshAll = useCallback(async () => {
    // One block failing to reload must not stop the others (each shows its own error)
    await Promise.all([...reloads].map((reload) => reload().catch(() => undefined)));
  }, [reloads]);

  return useMemo(() => ({ register, refreshAll }), [register, refreshAll]);
}

/** For a block: reload me when the page is pulled down */
export function useOnPullRefresh(reload: Reload): void {
  const register = useContext(RefreshContext);
  const latest = useRef(reload);
  latest.current = reload;
  useEffect(() => (register ? register(() => latest.current()) : undefined), [register]);
}

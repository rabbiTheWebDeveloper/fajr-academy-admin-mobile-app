import { useCallback, useEffect, useState } from "react";

/** How long the search box waits after the last keystroke (useDebounced's delay) */
const SEARCH_DELAY_MS = 350;

/**
 * A search box and the trimmed text sent to the server (`q`), which follows the box once the person stops typing,
 * like useDebounced. `setSearchNow` changes both at once: a "Clear filters" button or a link that also resets other
 * filters must not load the list twice (the new filters with the old text, then again with the new text once the
 * delay runs out).
 */
export function useSearchQuery(initial = "") {
  const [search, setSearch] = useState(initial);
  const [q, setQ] = useState(() => initial.trim());
  const term = search.trim();
  useEffect(() => {
    const timer = setTimeout(() => setQ(term), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [term]);
  const setSearchNow = useCallback((text: string) => {
    setSearch(text);
    setQ(text.trim());
  }, []);
  return { search, setSearch, q, setSearchNow };
}

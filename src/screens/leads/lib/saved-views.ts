// Saved filter sets, kept on the phone. The website keeps the same list in the browser's localStorage under
// the same key, so the stored shape is identical (parseSavedViews reads both).
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { parseSavedViews, type SavedView } from "@/screens/leads/lib/lead-filter-state";

const STORE_KEY = "lead-saved-filters-v1";

// Read once, then shared by every part of the screen that shows the list
let cache: SavedView[] | null = null;
const listeners = new Set<() => void>();

const announce = () => listeners.forEach((listener) => listener());

async function load(): Promise<void> {
  try {
    cache = parseSavedViews((await AsyncStorage.getItem(STORE_KEY)) ?? "[]");
  } catch {
    cache = [];
  }
  announce();
}

export function writeSavedViews(views: SavedView[]): void {
  cache = views;
  announce();
  // If the phone's storage is full the views just are not remembered
  AsyncStorage.setItem(STORE_KEY, JSON.stringify(views)).catch(() => {});
}

export function useSavedViews(): SavedView[] {
  const [views, setViews] = useState<SavedView[]>(cache ?? []);
  useEffect(() => {
    const listener = () => setViews(cache ?? []);
    listeners.add(listener);
    if (cache === null) void load();
    else listener();
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return views;
}

import { useSyncExternalStore } from "react";

import { currentMonth, type Period } from "@/screens/accounts/lib/shared";

/**
 * State the four Accounts screens share while the app is open.
 *
 * Period: the website keeps it in the address (?from=&to=), and its page switcher carries it from page to page,
 * while the menu link opens on this month. Here the open Accounts screens share it, and opening Accounts afresh
 * (no Accounts screen open yet) starts on this month again. The Accounts bottom tab stays mounted once visited, so
 * it counts as open only while its tab is on show (see AccountsProvider).
 *
 * Timed unlock: the website keeps an unlock that lasts N minutes in the browser tab (sessionStorage), so every
 * Accounts page in that tab is open until it runs out. The app keeps it in memory for the same purpose; it is
 * forgotten when the app is closed. An "every time" unlock is never stored: it belongs to one screen.
 */

let period: Period = currentMonth();
let openScreens = 0;
const periodListeners = new Set<() => void>();

export const getSharedPeriod = (): Period => period;

function subscribePeriod(listener: () => void): () => void {
  periodListeners.add(listener);
  return () => {
    periodListeners.delete(listener);
  };
}

export function setSharedPeriod(next: Period): void {
  if (next.from === period.from && next.to === period.to) return;
  period = next;
  periodListeners.forEach((listener) => listener());
}

export function useSharedPeriod(): Period {
  return useSyncExternalStore(subscribePeriod, getSharedPeriod, getSharedPeriod);
}

/**
 * Called when an Accounts screen opens, with the period from its link (if any). Returns the cleanup for when it
 * closes. The first screen to open starts on this month unless its link names a period.
 *
 * `resume` is for a screen that comes back as it was left (the Accounts tab after a tab switch, or a screen given
 * new params by a link without a period): it was never closed, so it counts as open again but keeps the period in
 * force, as a tab keeps its state.
 */
export function enterAccounts(fromLink: Period | null, resume = false): () => void {
  if (!resume) {
    if (fromLink) setSharedPeriod(fromLink);
    else if (openScreens === 0) setSharedPeriod(currentMonth());
  }
  openScreens += 1;
  return () => {
    openScreens = Math.max(0, openScreens - 1);
  };
}

export interface UnlockSession {
  token: string;
  expiresAt: string;
  /** True for an unlock that lasts N minutes (shared by every Accounts screen); false for "every time" */
  timed: boolean;
}

let savedUnlock: UnlockSession | null = null;
const unlockListeners = new Set<() => void>();

/** The timed unlock still in force, if any */
export function getSavedUnlock(): UnlockSession | null {
  if (savedUnlock && Date.parse(savedUnlock.expiresAt) <= Date.now()) savedUnlock = null;
  return savedUnlock;
}

export function setSavedUnlock(next: UnlockSession | null): void {
  if (savedUnlock === next) return;
  savedUnlock = next;
  unlockListeners.forEach((listener) => listener());
}

export function subscribeSavedUnlock(listener: () => void): () => void {
  unlockListeners.add(listener);
  return () => {
    unlockListeners.delete(listener);
  };
}

/**
 * "Lock Accounts now": every open Accounts screen drops its unlock, "every time" ones included. On the website
 * only one Accounts page is open per tab and the next one asks for the PIN; in the app the screens lower in the
 * stack are still open, so they must be told.
 */
const lockAllListeners = new Set<() => void>();

export function lockAllAccounts(): void {
  setSavedUnlock(null);
  lockAllListeners.forEach((listener) => listener());
}

export function subscribeLockAll(listener: () => void): () => void {
  lockAllListeners.add(listener);
  return () => {
    lockAllListeners.delete(listener);
  };
}

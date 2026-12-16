"use client";

import { useCallback, useSyncExternalStore } from "react";

const listenersByKey = new Map<string, Set<() => void>>();

function subscribeKey(key: string, listener: () => void): () => void {
  let set = listenersByKey.get(key);
  if (!set) {
    set = new Set();
    listenersByKey.set(key, set);
  }
  set.add(listener);

  return () => {
    const existing = listenersByKey.get(key);
    if (!existing) return;
    existing.delete(listener);
    if (existing.size === 0) {
      listenersByKey.delete(key);
    }
  };
}

function emitKeyChange(key: string): void {
  const listeners = listenersByKey.get(key);
  if (!listeners) return;
  for (const listener of listeners) {
    listener();
  }
}

function readLocalStorage(key: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function writeLocalStorage(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private browsing write failures
  }
  emitKeyChange(key);
}

/**
 * SSR-safe hook backed by localStorage using useSyncExternalStore.
 * Hydrates cleanly with fallback on the server and switches to persisted
 * client values without triggering hydration mismatches.
 */
export function useLocalStorageString(
  key: string,
  fallback: string,
): [string, (nextValue: string) => void] {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const unsubscribeLocal = subscribeKey(key, onStoreChange);
      const handleStorageEvent = (event: StorageEvent) => {
        if (event.key === null || event.key === key) {
          onStoreChange();
        }
      };

      if (typeof window !== "undefined") {
        window.addEventListener("storage", handleStorageEvent);
      }

      return () => {
        unsubscribeLocal();
        if (typeof window !== "undefined") {
          window.removeEventListener("storage", handleStorageEvent);
        }
      };
    },
    [key],
  );

  const getSnapshot = useCallback(
    () => readLocalStorage(key, fallback),
    [key, fallback],
  );

  const getServerSnapshot = useCallback(() => fallback, [fallback]);

  const value = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const setValue = useCallback(
    (nextValue: string) => {
      writeLocalStorage(key, nextValue);
    },
    [key],
  );

  return [value, setValue];
}

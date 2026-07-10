import { useSyncExternalStore } from "react";

// Selected place ids for the host bookings calendar filter. Kept in a tiny
// module store so the full-screen filter modal can hand its result back to the
// Bookings screen without route-param plumbing. Empty = all places.
let selected: string[] = [];
const listeners = new Set<() => void>();

export function getPlaceFilter(): string[] {
  return selected;
}

export function setPlaceFilter(ids: string[]): void {
  selected = ids;
  listeners.forEach((l) => l());
}

export function usePlaceFilter(): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getPlaceFilter,
    getPlaceFilter,
  );
}

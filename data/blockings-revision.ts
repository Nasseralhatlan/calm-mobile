import { useSyncExternalStore } from "react";

// Bumped whenever a manual block is created or deleted, so the host calendar
// can refetch its markers (the API doc's "refetch the affected window" tip).
let rev = 0;
const listeners = new Set<() => void>();

export function bumpBlockingsRevision(): void {
  rev++;
  listeners.forEach((l) => l());
}

export function useBlockingsRevision(): number {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => rev,
    () => rev,
  );
}

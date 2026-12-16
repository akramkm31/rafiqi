"use client";

import { useSyncExternalStore } from "react";

/** false on the server and during hydration, true afterwards: lets components read browser storage safely. */
export function useHydrated() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

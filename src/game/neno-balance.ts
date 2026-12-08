import { useSyncExternalStore } from "react";

// Demo Neno balance kept in thousandths so repeated +0.01 never drifts.
let milli = 345234;
const subs = new Set<() => void>();
export const MINE_STEP_MILLI = 10;
export function addNeno(m: number) { milli += m; subs.forEach((f) => f()); }
export function useNenoBalance() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => milli, () => milli) / 1000;
}

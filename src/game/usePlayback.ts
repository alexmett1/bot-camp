"use client";
import { useEffect, useState, useSyncExternalStore } from "react";

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/**
 * Steps an index from -1 up to count-1, one step per stepMs. Changing `runKey`
 * restarts it. With reduced motion it jumps straight to the end.
 */
export function usePlayback(count: number, runKey: string | number | null, maxStepMs = 950) {
  const stepMs = Math.max(120, Math.min(maxStepMs, 9000 / Math.max(1, count)));
  const reduced = useReducedMotion();
  const [tick, setTick] = useState<{ key: string | number | null; n: number }>({ key: null, n: -1 });

  useEffect(() => {
    if (runKey === null || reduced) return;
    let i = -1;
    const t = setInterval(() => {
      i += 1;
      setTick({ key: runKey, n: i });
      if (i >= count) clearInterval(t);
    }, stepMs);
    return () => clearInterval(t);
  }, [runKey, count, reduced, stepMs]);

  if (runKey === null) return { index: -1, done: false };
  if (reduced) return { index: count - 1, done: true };
  const n = tick.key === runKey ? tick.n : -1;
  return { index: Math.min(n, count - 1), done: n >= count };
}

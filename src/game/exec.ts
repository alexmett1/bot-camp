"use client";
import { useEffect, useState } from "react";
import type { Executor } from "@/engine/grading/sqlTask";
import { pyRunner } from "@/engine/python/runner";
import type { PyExecutor } from "@/engine/python/runner";
import { sqlRunner } from "@/engine/sql/runner";

export const browserExec: Executor = (jobs) => sqlRunner().run(jobs);

export function stopQuery() {
  sqlRunner().stop();
}

export const pyExec: PyExecutor = (code) => pyRunner().run(code);

export function stopPython() {
  pyRunner().stop();
}

/** Starts loading Python on mount and reports whether it's ready. */
export function usePythonReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const r = pyRunner();
    const off = r.onReadyChange(setReady);
    r.warm();
    if (r.ready) queueMicrotask(() => setReady(true));
    return () => { off(); };
  }, []);
  return ready;
}

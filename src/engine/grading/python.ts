import type { PyCase, PyFixTask, PyTestTask } from "@/content/types";
import { casesHarness, testsHarness } from "../python/harness";
import type { PyExecutor } from "../python/runner";

/* ---------------- predict ---------------- */

export function normalizeOutput(s: string): string[] {
  const lines = s.replace(/\r\n/g, "\n").split("\n").map((l) => l.replace(/\s+$/, ""));
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  while (lines.length && lines[0] === "") lines.shift();
  return lines;
}

export interface PredictResult {
  match: boolean;
  expected: string[];
  predicted: string[];
  /** Index of the first line that differs, or -1. */
  firstDiff: number;
  error?: string;
}

export function comparePrediction(predicted: string, actualStdout: string): PredictResult {
  const p = normalizeOutput(predicted);
  const a = normalizeOutput(actualStdout);
  let firstDiff = -1;
  for (let i = 0; i < Math.max(p.length, a.length); i++) {
    if (p[i] !== a[i]) { firstDiff = i; break; }
  }
  return { match: firstDiff === -1, expected: a, predicted: p, firstDiff };
}

/* ---------------- fix a function ---------------- */

type CaseResult = { ok: true; value: unknown } | { ok: false; error: string };

export interface PyCaseRun {
  case: PyCase;
  role: "visible" | "hidden" | "fresh";
  expected: CaseResult;
  actual: CaseResult;
  pass: boolean;
}

export interface PyFixVerdict {
  pass: boolean;
  setupError: string | null;
  runs: PyCaseRun[];
  /** The smallest failing case: the counterexample to show first. */
  counterexample: PyCaseRun | null;
}

async function runCases(exec: PyExecutor, code: string, fn: string, cases: PyCase[]) {
  const out = await exec(casesHarness(code, fn, cases));
  if (!out.ok || !out.result) return { setup: out.error ?? "Your code didn't finish.", results: [] as CaseResult[], stdout: out.stdout };
  const parsed = JSON.parse(out.result) as { setup: string | null; results: CaseResult[] };
  return { ...parsed, stdout: out.stdout };
}

/** "Smallest" counterexample: shortest input first, then smallest numbers. */
const size = (args: unknown[]) => JSON.stringify(args).length;
const magnitude = (args: unknown[]) =>
  (JSON.stringify(args).match(/-?\d+(\.\d+)?/g) ?? []).reduce((t, n) => t + Math.abs(Number(n)), 0);

const same = (a: CaseResult, b: CaseResult) =>
  a.ok && b.ok ? JSON.stringify(a.value) === JSON.stringify(b.value) : !a.ok && !b.ok;

export async function gradePyFix(exec: PyExecutor, task: PyFixTask, code: string, seed: number): Promise<PyFixVerdict> {
  const all: { case: PyCase; role: PyCaseRun["role"] }[] = [
    ...task.visibleCases.map((c) => ({ case: c, role: "visible" as const })),
    ...task.hidden.map((c) => ({ case: c, role: "hidden" as const })),
    ...task.fresh(seed).map((c) => ({ case: c, role: "fresh" as const })),
  ];
  const cases = all.map((x) => x.case);
  const ref = await runCases(exec, task.referenceCode, task.functionName, cases);
  if (ref.setup) throw new Error(`Answer key failed: ${ref.setup}`);
  const mine = await runCases(exec, code, task.functionName, cases);
  if (mine.setup) return { pass: false, setupError: mine.setup, runs: [], counterexample: null };
  const runs: PyCaseRun[] = all.map((x, i) => ({
    ...x,
    expected: ref.results[i],
    actual: mine.results[i],
    pass: same(ref.results[i], mine.results[i]),
  }));
  const failing = runs.filter((r) => !r.pass);
  failing.sort((a, b) => size(a.case.args) - size(b.case.args) || magnitude(a.case.args) - magnitude(b.case.args));
  return { pass: failing.length === 0, setupError: null, runs, counterexample: failing[0] ?? null };
}

/** Run only the visible cases, for the Run button. */
export async function previewPyFix(exec: PyExecutor, task: PyFixTask, code: string) {
  const mine = await runCases(exec, code, task.functionName, task.visibleCases);
  const ref = await runCases(exec, task.referenceCode, task.functionName, task.visibleCases);
  return {
    setupError: mine.setup,
    stdout: mine.stdout,
    rows: task.visibleCases.map((c, i) => ({
      case: c,
      actual: mine.results[i],
      expected: ref.results[i],
      pass: !!mine.results[i] && same(ref.results[i], mine.results[i]),
    })),
  };
}

/* ---------------- write a regression test ---------------- */

interface TestRun { test: string; status: "pass" | "fail" | "error"; message?: string }
interface VariantRun { name: string; setup: string | null; results: TestRun[] }

export interface PyTestVerdict {
  pass: boolean;
  problem: string | null;
  tests: string[];
  variants: (VariantRun & { label: string; role: "correct" | "buggy"; caught: boolean; allPass: boolean })[];
}

export async function gradePyTest(exec: PyExecutor, task: PyTestTask, tests: string): Promise<PyTestVerdict> {
  const out = await exec(testsHarness(tests, task.variants.map((v) => ({ name: v.name, code: v.code }))));
  if (!out.ok || !out.result) return { pass: false, problem: out.error ?? "Your tests didn't finish.", tests: [], variants: [] };
  const r = JSON.parse(out.result) as { syntax: string | null; tests: string[]; asserts: number; variants: VariantRun[] };
  if (r.syntax) return { pass: false, problem: r.syntax, tests: [], variants: [] };
  const variants = r.variants.map((v) => {
    const meta = task.variants.find((x) => x.name === v.name)!;
    const allPass = !v.setup && v.results.length > 0 && v.results.every((t) => t.status === "pass");
    const caught = !!v.setup || v.results.some((t) => t.status !== "pass");
    return { ...v, label: meta.label, role: meta.role, caught, allPass };
  });
  let problem: string | null = null;
  if (r.tests.length === 0) problem = "No tests found. Test functions must be defined with def and start with test_.";
  else if (r.asserts === 0) problem = "Your tests don't assert anything, so they can never fail. Add an assert that checks a result.";
  else {
    const correct = variants.find((v) => v.role === "correct")!;
    const missed = variants.find((v) => v.role === "buggy" && !v.caught);
    if (!correct.allPass) {
      const bad = correct.setup ?? correct.results.find((t) => t.status !== "pass");
      problem = `Your tests fail on the fixed version too, so they'd raise a false alarm. ${typeof bad === "string" ? bad : `${bad?.test}: ${bad?.message || "assertion failed"}`}`;
    } else if (missed) {
      problem = `Your tests pass on ${missed.label}. They don't catch that bug yet.`;
    }
  }
  return { pass: problem === null, problem, tests: r.tests, variants };
}

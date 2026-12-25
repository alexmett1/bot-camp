import type { Dataset, QueryOutcome, Row } from "../sql/types";
import { planDeliveries, type DeliveryPlan, type PlanSpec } from "./delivery";
import { describeRow, diffRows, hasColumn, type RowsDiff } from "./rows";

export type SqlCheck =
  | ({ kind: "delivery"; requiredColumns: readonly string[] } & PlanSpec)
  | {
      kind: "rows";
      /** Only these columns are compared. */
      columns: string[];
      /** Optional count view: one bar per label. */
      counts?: { label: string; value: string; unit: string };
    };

export interface DatasetRun {
  dataset: Dataset;
  /** "visible" = the sheet the player can see; "hidden"/"fresh" are only revealed on failure. */
  role: "visible" | "hidden" | "fresh";
  player: QueryOutcome;
  expected: Row[];
  sourceRows: Row[];
}

export type Problem =
  | { kind: "error"; datasetIndex: number; message: string }
  | { kind: "columns"; datasetIndex: number; message: string }
  | { kind: "missed"; datasetIndex: number; row: Row; message: string }
  | { kind: "wrong" | "duplicate"; datasetIndex: number; row: Row; message: string };

export type GradedRun = DatasetRun & { plan: DeliveryPlan | null; diff: RowsDiff | null };

export interface SqlVerdict {
  pass: boolean;
  runs: GradedRun[];
  /** The single smallest piece of evidence to show first. */
  problem: Problem | null;
}

export function requiredColumns(check: SqlCheck): readonly string[] {
  return check.kind === "delivery" ? check.requiredColumns : check.columns;
}

export function missingColumns(outcome: QueryOutcome, required: readonly string[]): string[] {
  if (!outcome.ok) return [];
  return required.filter((c) => !hasColumn(outcome.columns, c));
}

function columnsMessage(missing: string[], check: SqlCheck) {
  const list = missing.map((m) => `"${m}"`).join(" and ");
  const s = missing.length > 1;
  return check.kind === "delivery"
    ? `Dot needs the ${list} column${s ? "s" : ""} to know which order to carry and where. Include ${s ? "them" : "it"} in your SELECT.`
    : `The bot reads the ${list} column${s ? "s" : ""}. Name ${s ? "them" : "it"} exactly that in your SELECT (use AS to rename).`;
}

/** Compute what the bot does with one result: a delivery plan or a row diff. */
export function evaluate(check: SqlCheck, player: Row[], expected: Row[], source: Row[]) {
  if (check.kind === "delivery") {
    const plan = planDeliveries(player, expected, source, check);
    return { plan, diff: null, clean: plan.clean };
  }
  const diff = diffRows(player, expected, check.columns);
  return { plan: null, diff, clean: diff.clean };
}

/**
 * Pass only if, on every dataset, the bot's outcome is clean. Order of rows
 * and extra columns don't matter, so any equivalent SQL passes.
 */
export function gradeSql(runs: DatasetRun[], check: SqlCheck): SqlVerdict {
  let problem: Problem | null = null;
  const graded: GradedRun[] = runs.map((run, datasetIndex) => {
    const p = run.player;
    if (!p.ok) {
      problem ??= { kind: "error", datasetIndex, message: p.error };
      return { ...run, plan: null, diff: null };
    }
    const missing = missingColumns(p, requiredColumns(check));
    if (missing.length) {
      problem ??= { kind: "columns", datasetIndex, message: columnsMessage(missing, check) };
      return { ...run, plan: null, diff: null };
    }
    if (p.truncated) {
      problem ??= { kind: "error", datasetIndex, message: "That query returned more than 500 rows — far more than this camp has." };
      return { ...run, plan: null, diff: null };
    }
    const { plan, diff, clean } = evaluate(check, p.rows, run.expected, run.sourceRows);
    if (!clean && !problem) problem = firstProblem(check, datasetIndex, plan, diff, p.rows);
    return { ...run, plan, diff };
  });
  return { pass: problem === null, runs: graded, problem };
}

function firstProblem(check: SqlCheck, datasetIndex: number, plan: DeliveryPlan | null, diff: RowsDiff | null, rows: Row[]): Problem {
  if (check.kind === "delivery" && plan) {
    // Missed rows first: they're the clearest sign of a hardcoded answer.
    if (plan.missed.length) {
      const row = plan.missed[0];
      return {
        kind: "missed", datasetIndex, row,
        message: `Order #${row[check.keyColumn]} at ${row[check.destinationColumn]} needed delivering, but your query didn't return it.`,
      };
    }
    const stop = plan.stops.find((s) => s.outcome !== "correct")!;
    return { kind: stop.outcome as "wrong" | "duplicate", datasetIndex, row: stop.row, message: stop.reason };
  }
  const d = diff!;
  const cols = (check as Extract<SqlCheck, { kind: "rows" }>).columns;
  const wrongIndex = d.marks.findIndex((m) => m !== "correct");
  if (wrongIndex >= 0) {
    const row = rows[wrongIndex];
    const kind = d.marks[wrongIndex] === "duplicate" ? "duplicate" : "wrong";
    return {
      kind, datasetIndex, row,
      message: kind === "duplicate"
        ? `Your result lists (${describeRow(row, cols)}) more than once.`
        : `Your row (${describeRow(row, cols)}) isn't right for this sheet.`,
    };
  }
  const row = d.missing[0];
  return { kind: "missed", datasetIndex, row, message: `The right answer includes (${describeRow(row, cols)}), but your query didn't return it.` };
}

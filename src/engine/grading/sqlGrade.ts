import type { Dataset, QueryOutcome, Row } from "../sql/types";
import { planDeliveries, type DeliveryPlan, type PlanSpec } from "./delivery";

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

export interface SqlVerdict {
  pass: boolean;
  runs: (DatasetRun & { plan: DeliveryPlan | null })[];
  /** The single smallest piece of evidence to show first. */
  problem: Problem | null;
}

export interface GradeSpec extends PlanSpec {
  requiredColumns: readonly string[];
}

export function missingColumns(outcome: QueryOutcome, required: readonly string[]): string[] {
  if (!outcome.ok) return [];
  return required.filter((c) => !outcome.columns.includes(c));
}

/**
 * Pass only if, on every dataset, the robot's plan is clean: every returned
 * row is a correct delivery and nothing expected was missed. Order of rows and
 * choice of extra columns don't matter, so any equivalent SQL passes.
 */
export function gradeSql(runs: DatasetRun[], spec: GradeSpec): SqlVerdict {
  let problem: Problem | null = null;
  const planned = runs.map((run, datasetIndex) => {
    const p = run.player;
    if (!p.ok) {
      problem ??= { kind: "error", datasetIndex, message: p.error };
      return { ...run, plan: null };
    }
    const missing = missingColumns(p, spec.requiredColumns);
    if (missing.length) {
      problem ??= {
        kind: "columns", datasetIndex,
        message: `Dot needs the ${missing.map((m) => `"${m}"`).join(" and ")} column${missing.length > 1 ? "s" : ""} to know which order to carry and where. Include ${missing.length > 1 ? "them" : "it"} in your SELECT.`,
      };
      return { ...run, plan: null };
    }
    if (p.truncated) {
      problem ??= { kind: "error", datasetIndex, message: "That query returned more than 500 rows — far more trays than the camp has." };
      return { ...run, plan: null };
    }
    const plan = planDeliveries(p.rows, run.expected, run.sourceRows, spec);
    if (!plan.clean && !problem) {
      // Missed rows first: they're the clearest sign of a hardcoded answer.
      if (plan.missed.length) {
        const row = plan.missed[0];
        problem = {
          kind: "missed", datasetIndex, row,
          message: `Order #${row[spec.keyColumn]} at ${row[spec.destinationColumn]} needed delivering, but your query didn't return it.`,
        };
      } else {
        const stop = plan.stops.find((s) => s.outcome !== "correct")!;
        problem = { kind: stop.outcome as "wrong" | "duplicate", datasetIndex, row: stop.row, message: stop.reason };
      }
    }
    return { ...run, plan };
  });
  return { pass: problem === null, runs: planned, problem };
}

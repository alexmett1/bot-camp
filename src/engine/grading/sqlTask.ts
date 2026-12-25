import type { SqlTask } from "@/content/types";
import type { Dataset, QueryOutcome, Row } from "../sql/types";
import type { DeliveryPlan } from "./delivery";
import type { RowsDiff } from "./rows";
import { evaluate, gradeSql, missingColumns, requiredColumns, type DatasetRun, type SqlVerdict } from "./sqlGrade";

export type Executor = (jobs: { dataset: Dataset; query: string }[]) => Promise<QueryOutcome[]>;

function expectOk(o: QueryOutcome, label: string): Row[] {
  if (!o.ok) throw new Error(`Answer-key query failed on ${label}: ${o.error}`);
  return o.rows;
}

function sourceQuery(task: SqlTask) {
  return task.sourceQuery ?? `SELECT * FROM "${task.table}"`;
}

export interface Preview {
  outcome: QueryOutcome;
  plan: DeliveryPlan | null;
  diff: RowsDiff | null;
  missingColumns: string[];
}

/** Run on the visible sheet only, and compute what the bot would do with those rows. */
export async function previewSql(exec: Executor, task: SqlTask, query: string): Promise<Preview> {
  const [outcome, reference, source] = await exec([
    { dataset: task.visible, query },
    { dataset: task.visible, query: task.referenceQuery },
    { dataset: task.visible, query: sourceQuery(task) },
  ]);
  const expected = expectOk(reference, task.visible.label);
  const missing = missingColumns(outcome, requiredColumns(task.check));
  if (!outcome.ok || missing.length) return { outcome, plan: null, diff: null, missingColumns: missing };
  const { plan, diff } = evaluate(task.check, outcome.rows, expected, expectOk(source, task.visible.label));
  return { outcome, plan, diff, missingColumns: missing };
}

/** Grade on the visible sheet, every hidden sheet, and one freshly generated sheet. */
export async function dispatchSql(exec: Executor, task: SqlTask, query: string, seed: number): Promise<SqlVerdict> {
  const sheets: { dataset: Dataset; role: DatasetRun["role"] }[] = [
    { dataset: task.visible, role: "visible" },
    ...task.hidden.map((dataset) => ({ dataset, role: "hidden" as const })),
    { dataset: task.fresh(seed), role: "fresh" },
  ];
  const outcomes = await exec(
    sheets.flatMap((s) => [
      { dataset: s.dataset, query },
      { dataset: s.dataset, query: task.referenceQuery },
      { dataset: s.dataset, query: sourceQuery(task) },
    ]),
  );
  const runs: DatasetRun[] = sheets.map((s, i) => ({
    dataset: s.dataset,
    role: s.role,
    player: outcomes[i * 3],
    expected: expectOk(outcomes[i * 3 + 1], s.dataset.label),
    sourceRows: expectOk(outcomes[i * 3 + 2], s.dataset.label),
  }));
  return gradeSql(runs, task.check);
}

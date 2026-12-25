import type { SqlTask } from "@/content/types";
import type { Dataset, QueryOutcome, Row } from "../sql/types";
import type { DeliveryPlan } from "./delivery";
import { planDeliveries } from "./delivery";
import { gradeSql, missingColumns, type DatasetRun, type SqlVerdict } from "./sqlGrade";

export type Executor = (jobs: { dataset: Dataset; query: string }[]) => Promise<QueryOutcome[]>;

function sourceRows(task: SqlTask, d: Dataset): Row[] {
  return d.tables.find((t) => t.name === task.table)?.rows ?? [];
}

function expectOk(o: QueryOutcome, label: string): Row[] {
  if (!o.ok) throw new Error(`Reference query failed on ${label}: ${o.error}`);
  return o.rows;
}

export interface Preview {
  outcome: QueryOutcome;
  plan: DeliveryPlan | null;
  missingColumns: string[];
}

/** Run on the visible sheet only, and compute what Dot would do with those rows. */
export async function previewSql(exec: Executor, task: SqlTask, query: string): Promise<Preview> {
  const [outcome, reference] = await exec([
    { dataset: task.visible, query },
    { dataset: task.visible, query: task.referenceQuery },
  ]);
  const expected = expectOk(reference, task.visible.label);
  const missing = missingColumns(outcome, task.requiredColumns);
  const plan =
    outcome.ok && missing.length === 0
      ? planDeliveries(outcome.rows, expected, sourceRows(task, task.visible), task)
      : null;
  return { outcome, plan, missingColumns: missing };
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
    ]),
  );
  const runs: DatasetRun[] = sheets.map((s, i) => ({
    dataset: s.dataset,
    role: s.role,
    player: outcomes[i * 2],
    expected: expectOk(outcomes[i * 2 + 1], s.dataset.label),
    sourceRows: sourceRows(task, s.dataset),
  }));
  return gradeSql(runs, task);
}

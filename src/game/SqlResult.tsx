"use client";
import type { SqlCheck } from "@/engine/grading/sqlGrade";
import type { DeliveryPlan } from "@/engine/grading/delivery";
import type { RowsDiff } from "@/engine/grading/rows";
import type { QueryOutcome, Row } from "@/engine/sql/types";
import { DeliveryView } from "./DeliveryView";
import { CountsView } from "./Exhibits";
import { RowsTable } from "./RowsTable";

/**
 * What the bot does with one query result. Delivery checks animate Dot's
 * route; rows checks show the counts the bot would report. Both come from the
 * same plan/diff the grader uses.
 */
export function SqlResultVisual({
  outcome, plan, diff, check, runKey, sheetLabel, expected,
}: {
  outcome: QueryOutcome;
  plan: DeliveryPlan | null;
  diff: RowsDiff | null;
  check: SqlCheck;
  runKey: string | number;
  sheetLabel: string;
  /** Shown beside a wrong count, only once the player has dispatched. */
  expected?: Row[];
}) {
  if (!outcome.ok) return null;
  if (plan) return <DeliveryView plan={plan} columns={outcome.columns} rows={outcome.rows} runKey={runKey} sheetLabel={sheetLabel} />;
  if (check.kind !== "rows") return null;
  return (
    <div className="rows-result">
      {check.counts && (
        <CountsView
          rows={outcome.rows}
          label={check.counts.label}
          value={check.counts.value}
          unit={check.counts.unit}
          title={`What the bot reports from ${sheetLabel}`}
          compare={expected}
        />
      )}
      <RowsTable
        caption={`Your query returned ${outcome.rows.length} row${outcome.rows.length === 1 ? "" : "s"} from ${sheetLabel}`}
        columns={outcome.columns}
        rows={outcome.rows}
        marks={expected ? diff?.marks : undefined}
      />
      {expected && diff && diff.missing.length > 0 && (
        <RowsTable caption="Rows the right answer has that yours doesn't" columns={check.columns} rows={diff.missing} marks={diff.missing.map(() => "missed")} />
      )}
    </div>
  );
}

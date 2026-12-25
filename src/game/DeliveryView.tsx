"use client";
import type { DeliveryPlan } from "@/engine/grading/delivery";
import type { Row } from "@/engine/sql/types";
import { CampScene } from "./CampScene";
import { RowsTable, type RowMark } from "./RowsTable";
import { usePlayback } from "./usePlayback";

/**
 * Shows one query result and what Dot does with it, stop by stop, from the
 * same DeliveryPlan the grader uses.
 */
export function DeliveryView({
  plan,
  columns,
  rows,
  runKey,
  sheetLabel,
}: {
  plan: DeliveryPlan;
  columns: string[];
  rows: Row[];
  runKey: string | number;
  sheetLabel: string;
}) {
  const { index, done } = usePlayback(plan.stops.length, runKey);
  const marks: (RowMark | undefined)[] = plan.stops.map((s, i) => (i <= index ? s.outcome : undefined));
  const correct = plan.stops.filter((s) => s.outcome === "correct").length;
  const wrong = plan.stops.length - correct;

  return (
    <div className="delivery">
      <CampScene
        label={`Camp map. Dot makes ${plan.stops.length} stop${plan.stops.length === 1 ? "" : "s"} from ${sheetLabel}.`}
        state={{ stops: plan.stops, index, missed: plan.missed, showMissed: done }}
      />
      <RowsTable
        caption={`Your query returned ${rows.length} row${rows.length === 1 ? "" : "s"} from ${sheetLabel}, so Dot makes ${rows.length} stop${rows.length === 1 ? "" : "s"}`}
        columns={columns}
        rows={rows}
        marks={marks}
        activeIndex={done ? undefined : index}
        empty="No rows. Dot stays in the kitchen."
      />
      <ol className="stop-log" aria-live="polite">
        {plan.stops.slice(0, index + 1).map((s, i) => (
          <li key={i} className={`log-${s.outcome}`}>
            <span className="stop-n">Stop {i + 1}</span> → <strong>{s.destination}</strong>: {s.reason}
          </li>
        ))}
        {done && plan.missed.map((r, i) => (
          <li key={`m${i}`} className="log-missed">
            <span className="stop-n">Never visited</span> <strong>{String(r.cabin)}</strong>: {String(r.camper)}&apos;s order #{String(r.id)} is still waiting.
          </li>
        ))}
      </ol>
      {done && (
        <p className={`tally ${plan.clean ? "ok" : "bad"}`} role="status">
          {plan.clean
            ? `All ${correct} deliveries correct. Nobody left waiting.`
            : `${correct} right, ${wrong} wrong${plan.missed.length ? `, ${plan.missed.length} still waiting` : ""}.`}
        </p>
      )}
    </div>
  );
}

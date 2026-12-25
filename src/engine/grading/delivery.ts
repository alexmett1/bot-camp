import type { Row } from "../sql/types";

export type StopOutcome = "correct" | "wrong" | "duplicate";

export interface Stop {
  /** The row exactly as the player's query returned it. */
  row: Row;
  /** The matching row from the source table (looked up by key), for explanations. */
  source: Row | null;
  destination: string;
  outcome: StopOutcome;
  reason: string;
}

export interface DeliveryPlan {
  stops: Stop[];
  /** Rows that should have been delivered but weren't returned. */
  missed: Row[];
  clean: boolean;
}

export interface PlanSpec {
  keyColumn: string;
  destinationColumn: string;
  /** Explains, in camp terms, why a returned row should not have been delivered. */
  explainWrong: (source: Row) => string;
}

const k = (v: unknown) => JSON.stringify(v);

/**
 * The single source of truth for what the robot does: one stop per returned
 * row, in the order returned, going to that row's destination column.
 * Grading and animation both read this plan, so they cannot disagree.
 */
export function planDeliveries(
  returned: Row[],
  expected: Row[],
  sourceRows: Row[],
  spec: PlanSpec,
): DeliveryPlan {
  const { keyColumn: key, destinationColumn: dest } = spec;
  const remaining = new Map<string, number>();
  for (const r of expected) {
    const id = k([r[key], r[dest]]);
    remaining.set(id, (remaining.get(id) ?? 0) + 1);
  }
  const expectedKeys = new Set(expected.map((r) => k(r[key])));
  const delivered = new Set<string>();
  const sourceByKey = new Map(sourceRows.map((r) => [k(r[key]), r]));

  const stops: Stop[] = returned.map((row) => {
    const destination = String(row[dest] ?? "?");
    const source = sourceByKey.get(k(row[key])) ?? null;
    const pairKey = k([row[key], row[dest]]);
    const left = remaining.get(pairKey) ?? 0;
    if (left > 0) {
      remaining.set(pairKey, left - 1);
      delivered.add(k(row[key]));
      return { row, source, destination, outcome: "correct", reason: "Hot lunch, right on time!" };
    }
    if (delivered.has(k(row[key]))) {
      return { row, source, destination, outcome: "duplicate", reason: "Same order again — a second tray nobody asked for." };
    }
    if (expectedKeys.has(k(row[key])) && source) {
      return {
        row, source, destination, outcome: "wrong",
        reason: `This order belongs at ${String(source[dest])}, but the row sent Dot to ${destination}.`,
      };
    }
    return {
      row, source, destination, outcome: "wrong",
      reason: source ? spec.explainWrong(source) : "Dot couldn't find this order on the sheet.",
    };
  });

  const missed: Row[] = [];
  for (const r of expected) {
    const pairKey = k([r[key], r[dest]]);
    const left = remaining.get(pairKey) ?? 0;
    if (left > 0) {
      remaining.set(pairKey, left - 1);
      missed.push(r);
    }
  }
  return { stops, missed, clean: missed.length === 0 && stops.every((s) => s.outcome === "correct") };
}

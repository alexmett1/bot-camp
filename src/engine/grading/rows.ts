import type { Cell, Row } from "../sql/types";

export interface RowsDiff {
  /** One mark per player row, in the order returned. */
  marks: ("correct" | "wrong" | "duplicate")[];
  /** Expected rows the player's result didn't contain. */
  missing: Row[];
  clean: boolean;
}

/** Looks a column up case-insensitively, the way SQL treats identifiers. */
export function pick(row: Row, column: string): Cell | undefined {
  if (column in row) return row[column];
  const lower = column.toLowerCase();
  for (const k of Object.keys(row)) if (k.toLowerCase() === lower) return row[k];
  return undefined;
}

export function hasColumn(columns: string[], column: string): boolean {
  return columns.some((c) => c.toLowerCase() === column.toLowerCase());
}

function norm(v: Cell | undefined): string {
  if (typeof v === "number") return JSON.stringify(Math.round(v * 1e6) / 1e6);
  return JSON.stringify(v ?? null);
}

export function tupleKey(row: Row, columns: string[]): string {
  return columns.map((c) => norm(pick(row, c))).join("|");
}

/**
 * Compares results as unordered multisets over the checked columns only, so
 * extra columns, different row order and different SQL that yields the same
 * answer all pass.
 */
export function diffRows(player: Row[], expected: Row[], columns: string[]): RowsDiff {
  const remaining = new Map<string, number>();
  for (const r of expected) {
    const k = tupleKey(r, columns);
    remaining.set(k, (remaining.get(k) ?? 0) + 1);
  }
  const seen = new Set<string>();
  const marks = player.map((r) => {
    const k = tupleKey(r, columns);
    const left = remaining.get(k) ?? 0;
    if (left > 0) {
      remaining.set(k, left - 1);
      seen.add(k);
      return "correct" as const;
    }
    return seen.has(k) ? ("duplicate" as const) : ("wrong" as const);
  });
  const missing: Row[] = [];
  for (const r of expected) {
    const k = tupleKey(r, columns);
    const left = remaining.get(k) ?? 0;
    if (left > 0) {
      remaining.set(k, left - 1);
      missing.push(r);
    }
  }
  return { marks, missing, clean: missing.length === 0 && marks.every((m) => m === "correct") };
}

export function describeRow(row: Row, columns: string[]): string {
  return columns.map((c) => `${c} = ${String(pick(row, c) ?? "NULL")}`).join(", ");
}

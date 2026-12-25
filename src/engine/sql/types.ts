export type Cell = string | number | null;
export type Row = Record<string, Cell>;

export interface Column {
  name: string;
  type: "INTEGER" | "TEXT" | "REAL";
}

export interface TableFixture {
  name: string;
  columns: Column[];
  rows: Row[];
}

/** One set of tables a query can run against. */
export interface Dataset {
  id: string;
  label: string;
  tables: TableFixture[];
}

export type QueryOutcome =
  | { ok: true; columns: string[]; rows: Row[]; truncated: boolean }
  | { ok: false; error: string };

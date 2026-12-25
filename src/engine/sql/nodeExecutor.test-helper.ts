// Test-only executor: mirrors public/workers/sql-worker.js using sql.js in Node.
import initSqlJs from "sql.js";
import { datasetToSql, normalizeQuery } from "./seed";
import type { Executor } from "../grading/sqlTask";
import type { QueryOutcome, Row } from "./types";

const ready = initSqlJs();

export const nodeExecutor: Executor = async (jobs) => {
  const SQL = await ready;
  return jobs.map(({ dataset, query }): QueryOutcome => {
    const db = new SQL.Database();
    try {
      db.run(datasetToSql(dataset));
      db.run("PRAGMA query_only = ON;");
      const iter = db.iterateStatements(normalizeQuery(query));
      const first = iter.next();
      if (first.done) return { ok: false, error: "The query is empty." };
      const stmt = first.value;
      const columns = stmt.getColumnNames();
      if (!columns.length) return { ok: false, error: "Only SELECT queries can run here." };
      const rows: Row[] = [];
      while (stmt.step()) {
        const cells = stmt.get();
        const row: Row = {};
        columns.forEach((c, i) => { if (!(c in row)) row[c] = cells[i] as Row[string]; });
        rows.push(row);
      }
      stmt.free();
      if (!iter.next().done) return { ok: false, error: "Run one query at a time." };
      return { ok: true, columns, rows, truncated: false };
    } catch (e) {
      return { ok: false, error: String((e as Error).message) };
    } finally {
      db.close();
    }
  });
};

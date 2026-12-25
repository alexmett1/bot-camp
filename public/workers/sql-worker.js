/* Bot Camp SQL worker: runs player queries against real SQLite (sql.js) tables.
   Each job builds a fresh in-memory database from its seed, so nothing a query
   does can leak into the next run. The main thread terminates this worker on timeout. */
importScripts("/sql/sql-wasm.js");

const MAX_ROWS = 500;
const ready = initSqlJs({ locateFile: (f) => "/sql/" + f });

function runJob(SQL, job) {
  const db = new SQL.Database();
  try {
    db.run(job.seed);
    db.run("PRAGMA query_only = ON;");
    const iter = db.iterateStatements(job.query);
    const first = iter.next();
    if (first.done) {
      return { ok: false, error: "The query is empty. Write a SELECT statement." };
    }
    const stmt = first.value;
    const columns = stmt.getColumnNames();
    if (columns.length === 0) {
      stmt.free();
      return { ok: false, error: "Only SELECT queries can run here. This one doesn't return rows." };
    }
    const rows = [];
    let truncated = false;
    while (stmt.step()) {
      if (rows.length >= MAX_ROWS) { truncated = true; break; }
      rows.push(stmt.get());
    }
    stmt.free();
    // Reading the next statement only after collecting results: advancing frees the current one.
    if (!iter.next().done) {
      return { ok: false, error: "Run one query at a time (remove the extra statement after the ;)." };
    }
    return { ok: true, columns, rows, truncated };
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (/readonly|query_only|attempt to write/i.test(msg)) {
      return { ok: false, error: "This camp's order sheet is read-only. Use SELECT to look at rows." };
    }
    return { ok: false, error: msg };
  } finally {
    db.close();
  }
}

self.onmessage = async (event) => {
  const { id, jobs } = event.data;
  try {
    const SQL = await ready;
    const results = jobs.map((job) => runJob(SQL, job));
    self.postMessage({ id, results });
  } catch (e) {
    self.postMessage({ id, fatal: String((e && e.message) || e) });
  }
};

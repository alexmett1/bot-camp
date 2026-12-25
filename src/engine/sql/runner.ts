import { datasetToSql, normalizeQuery } from "./seed";
import type { Cell, Dataset, QueryOutcome, Row } from "./types";

export interface SqlJob {
  dataset: Dataset;
  query: string;
}

type RawResult =
  | { ok: true; columns: string[]; rows: Cell[][]; truncated: boolean }
  | { ok: false; error: string };

interface Pending {
  resolve: (r: QueryOutcome[]) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class QueryStoppedError extends Error {}

/**
 * Owns the SQL web worker. A query that runs too long (e.g. a recursive CTE
 * that never ends) gets the whole worker terminated and replaced.
 */
export class SqlRunner {
  private worker: Worker | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker("/workers/sql-worker.js");
    w.onmessage = (e: MessageEvent) => {
      const { id, results, fatal } = e.data as { id: number; results?: RawResult[]; fatal?: string };
      const p = this.pending.get(id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(id);
      if (fatal || !results) p.reject(new Error(fatal ?? "SQL engine failed to start"));
      else p.resolve(results.map(toOutcome));
    };
    w.onerror = (e) => {
      this.failAll(new Error(e.message || "SQL engine crashed"));
      this.reset();
    };
    this.worker = w;
    return w;
  }

  run(jobs: SqlJob[], timeoutMs = 3000): Promise<QueryOutcome[]> {
    const id = this.nextId++;
    const worker = this.ensureWorker();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new QueryStoppedError(`The query ran longer than ${timeoutMs / 1000}s and was stopped.`));
        this.failAll(new QueryStoppedError("Stopped because another query timed out."));
        this.reset();
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      worker.postMessage({
        id,
        jobs: jobs.map((j) => ({ seed: datasetToSql(j.dataset), query: normalizeQuery(j.query) })),
      });
    });
  }

  stop() {
    this.failAll(new QueryStoppedError("Stopped."));
    this.reset();
  }

  private failAll(err: Error) {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }

  private reset() {
    this.worker?.terminate();
    this.worker = null;
  }
}

function toOutcome(r: RawResult): QueryOutcome {
  if (!r.ok) return r;
  const rows: Row[] = r.rows.map((cells) => {
    const row: Row = {};
    r.columns.forEach((c, i) => {
      // First occurrence wins so `SELECT *, 'x' AS cabin` can't shadow the real column silently.
      if (!(c in row)) row[c] = cells[i];
    });
    return row;
  });
  return { ok: true, columns: r.columns, rows, truncated: r.truncated };
}

let shared: SqlRunner | null = null;
export function sqlRunner(): SqlRunner {
  shared ??= new SqlRunner();
  return shared;
}

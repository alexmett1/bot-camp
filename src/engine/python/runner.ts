export interface PyOutcome {
  ok: boolean;
  stdout: string;
  /** String form of the last expression's value (our harnesses return JSON). */
  result?: string | null;
  error?: string;
}

export type PyExecutor = (code: string) => Promise<PyOutcome>;

export class PyStoppedError extends Error {}

interface Pending {
  resolve: (o: PyOutcome) => void;
  reject: (e: Error) => void;
  timeoutMs: number;
  timer?: ReturnType<typeof setTimeout>;
}

/**
 * Owns the Python worker. The timeout clock starts only once Python has
 * loaded and the run actually begins, so a slow first load on a phone isn't
 * mistaken for an infinite loop. Stop or timeout terminates the worker.
 */
export class PyRunner {
  private worker: Worker | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;
  private readyListeners = new Set<(ready: boolean) => void>();
  ready = false;

  onReadyChange(fn: (ready: boolean) => void) {
    this.readyListeners.add(fn);
    return () => this.readyListeners.delete(fn);
  }

  private setReady(r: boolean) {
    this.ready = r;
    for (const l of this.readyListeners) l(r);
  }

  /** Start loading Python ahead of time (e.g. when a Python mission opens). */
  warm() {
    this.ensureWorker();
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker("/workers/py-worker.mjs", { type: "module" });
    w.onmessage = (e: MessageEvent) => {
      const msg = e.data as { type: string; id?: number } & PyOutcome;
      if (msg.type === "ready") return this.setReady(true);
      const p = msg.id !== undefined ? this.pending.get(msg.id) : undefined;
      if (!p) return;
      if (msg.type === "started") {
        p.timer = setTimeout(() => {
          this.pending.delete(msg.id!);
          p.reject(new PyStoppedError(`Your code ran longer than ${p.timeoutMs / 1000}s and was stopped. Is there a loop that never ends?`));
          this.failAll(new PyStoppedError("Stopped."));
          this.reset();
        }, p.timeoutMs);
        return;
      }
      if (msg.type === "result") {
        if (p.timer) clearTimeout(p.timer);
        this.pending.delete(msg.id!);
        p.resolve({ ok: msg.ok, stdout: msg.stdout, result: msg.result, error: msg.error });
      }
    };
    w.onerror = (e) => {
      this.failAll(new Error(e.message || "Python crashed"));
      this.reset();
    };
    this.worker = w;
    return w;
  }

  run(code: string, timeoutMs = 4000): Promise<PyOutcome> {
    const id = this.nextId++;
    const worker = this.ensureWorker();
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, timeoutMs });
      worker.postMessage({ id, code });
    });
  }

  stop() {
    this.failAll(new PyStoppedError("Stopped. Python will restart on your next run."));
    this.reset();
  }

  private failAll(err: Error) {
    for (const [, p] of this.pending) {
      if (p.timer) clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }

  private reset() {
    this.worker?.terminate();
    this.worker = null;
    this.setReady(false);
  }
}

let shared: PyRunner | null = null;
export function pyRunner(): PyRunner {
  shared ??= new PyRunner();
  return shared;
}

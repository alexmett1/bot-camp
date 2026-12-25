/* Bot Camp Python worker: runs player code in Pyodide (CPython compiled to WebAssembly).
   Each run gets a fresh globals dict. The main thread terminates this worker to stop
   runaway code, and a new worker reloads Pyodide on the next run. */
import { loadPyodide } from "/pyodide/pyodide.mjs";

const MAX_OUT = 20000;
/* Each job gets fresh globals, but builtins and imported modules live as long as the
   worker. Snapshot the ones graders depend on, and restore them after every job, so one
   run's code (say, patching builtins.round) can't change how the next run is graded. */
const SNAPSHOT = `
import sys, builtins, json, json.encoder, json.decoder, math, ast
__bc_mods = ("builtins", "json", "json.encoder", "json.decoder", "math", "ast")
__bc_snap = {m: dict(sys.modules[m].__dict__) for m in __bc_mods}
def __bc_restore():
    for m, saved in __bc_snap.items():
        mod = sys.modules.get(m)
        if mod is None:
            sys.modules[m] = mod = __import__(m)
        d = mod.__dict__
        for k in [k for k in d if k not in saved]:
            del d[k]
        d.update(saved)
`;

const ready = loadPyodide({ indexURL: "/pyodide/" }).then((py) => {
  py.runPython(SNAPSHOT);
  self.postMessage({ type: "ready" });
  return py;
});

self.onmessage = async (event) => {
  const { id, code } = event.data;
  let py;
  try {
    py = await ready;
  } catch (e) {
    self.postMessage({ type: "result", id, ok: false, stdout: "", error: "Python failed to load: " + String(e) });
    return;
  }
  self.postMessage({ type: "started", id });
  let out = "";
  const write = (s) => { if (out.length < MAX_OUT) out += s; };
  py.setStdout({ batched: (s) => write(s + "\n") });
  py.setStderr({ batched: (s) => write(s + "\n") });
  const globals = py.globals.get("dict")();
  try {
    const value = await py.runPythonAsync(code, { globals });
    const result = value === undefined || value === null ? null : String(value);
    self.postMessage({ type: "result", id, ok: true, stdout: out, result });
  } catch (e) {
    const msg = String((e && e.message) || e);
    self.postMessage({ type: "result", id, ok: false, stdout: out, error: cleanTraceback(msg) });
  } finally {
    globals.destroy();
    try { py.runPython("__bc_restore()"); } catch { /* worker is replaced on the next stop/timeout */ }
  }
};

/** Keep only the player's part of a traceback: drop Pyodide's internal frames. */
function cleanTraceback(msg) {
  const lines = msg.split("\n");
  const keep = [];
  let skipping = false;
  for (const line of lines) {
    if (/File "\/lib\/python|_pyodide|pyodide\/|<exec>/.test(line)) { skipping = true; continue; }
    if (skipping && /^\s{4}/.test(line)) continue;
    skipping = false;
    keep.push(line);
  }
  return keep.join("\n").trim();
}

// Test-only executor: runs harness code in Pyodide under Node, like the browser worker.
import { loadPyodide, type PyodideInterface } from "pyodide";
import type { PyExecutor } from "./runner";

let py: Promise<PyodideInterface> | null = null;

export const nodePy: PyExecutor = async (code) => {
  py ??= loadPyodide();
  const p = await py;
  let out = "";
  p.setStdout({ batched: (s) => { out += s + "\n"; } });
  const globals = p.globals.get("dict")();
  try {
    const v = await p.runPythonAsync(code, { globals });
    return { ok: true, stdout: out, result: v == null ? null : String(v) };
  } catch (e) {
    return { ok: false, stdout: out, error: String((e as Error).message) };
  } finally {
    globals.destroy();
  }
};

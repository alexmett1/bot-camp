"use client";
import { useEffect, useRef, useState } from "react";
import { BOTS } from "@/content/bots";
import type { PyCase, Stage } from "@/content/types";
import { gradePyFix, previewPyFix, type PyFixVerdict } from "@/engine/grading/python";
import { PyStoppedError } from "@/engine/python/runner";
import { DotPortrait } from "../Dot";
import { Hints } from "../Hints";
import { QueryEditor } from "../QueryEditor";
import { pyExec, stopPython, usePythonReady } from "../exec";
import { newSeed, useDraft, useTypingMode, type StageCtx } from "../stageCtx";

type Def = Extract<Stage, { kind: "py-fix" }>;
type CaseResult = { ok: true; value: unknown } | { ok: false; error: string };
type Preview = Awaited<ReturnType<typeof previewPyFix>>;

export const showValue = (r: CaseResult | undefined) =>
  !r ? "—" : r.ok ? pyRepr(r.value) : `raises ${r.error}`;

/** Render JSON values the way Python would print them. */
export function pyRepr(v: unknown): string {
  if (v === null || v === undefined) return "None";
  if (v === true) return "True";
  if (v === false) return "False";
  if (typeof v === "string") return `'${v}'`;
  if (Array.isArray(v)) return `[${v.map(pyRepr).join(", ")}]`;
  if (typeof v === "object") return `{${Object.entries(v as object).map(([k, x]) => `'${k}': ${pyRepr(x)}`).join(", ")}}`;
  return String(v);
}

export const callText = (fn: string, c: PyCase) => `${fn}(${c.args.map(pyRepr).join(", ")})`;

export function PyFixStage({ stage, ctx }: { stage: Def; ctx: StageCtx }) {
  const task = stage.task;
  const ready = usePythonReady();
  const [code, setCode] = useDraft(ctx, task.starterCode);
  const [busy, setBusy] = useState<null | "run" | "check">(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [verdict, setVerdict] = useState<{ v: PyFixVerdict; key: number } | null>(null);
  const [typing, setTyping] = useState(false);
  useTypingMode(typing);
  const keyRef = useRef(0);
  const solved = !!ctx.progress?.solved;
  const name = BOTS[ctx.bot].name;

  const guard = async (kind: "run" | "check", fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof PyStoppedError ? e.message : `Python failed: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const run = () => guard("run", async () => { setVerdict(null); setPreview(await previewPyFix(pyExec, task, code)); });
  const check = () =>
    guard("check", async () => {
      ctx.recordAttempt();
      const v = await gradePyFix(pyExec, task, code, newSeed());
      setVerdict({ v, key: ++keyRef.current });
      if (v.pass) ctx.markSolved();
    });

  return (
    <div className="stage stage-pyfix">
      <div className="col-visual">
        {verdict ? <VerdictView verdict={verdict.v} fn={task.functionName} runKey={verdict.key} ctx={ctx} /> : preview ? (
          <PreviewView preview={preview} fn={task.functionName} />
        ) : (
          <div className="placeholder-scene">
            <DotPortrait mood="worried" size={96} bot={ctx.bot} />
            <p>Press <strong>Run</strong> to try your code on the example{task.visibleCases.length > 1 ? "s" : ""} below. <strong>Check</strong> tests it on cases you haven&apos;t seen.</p>
            <ul className="case-list">
              {task.visibleCases.map((c, i) => <li key={i}><code>{callText(task.functionName, c)}</code>{c.note && <span className="muted"> ({c.note})</span>}</li>)}
            </ul>
          </div>
        )}
      </div>
      <div className="col-work">
        <div className="request">
          <DotPortrait mood={solved ? "happy" : "neutral"} size={56} bot={ctx.bot} />
          <div>
            <h2>{stage.title}</h2>
            <p className="request-text"><strong>Goal:</strong> {task.request}</p>
            <p className="muted">{stage.body}</p>
          </div>
        </div>
        <div className="actions" role="group" aria-label="Code actions">
          {busy ? (
            <button type="button" className="btn btn-stop" onClick={stopPython}>■ Stop</button>
          ) : (
            <>
              <button type="button" className="btn btn-run" onClick={run}>▶ Run</button>
              <button type="button" className="btn btn-primary" onClick={check}>✓ Check</button>
            </>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => setCode(task.starterCode)} disabled={!!busy}>Reset</button>
        </div>
        <p className="examples-inline" aria-hidden>
          Examples: {task.visibleCases.map((c, i) => <code key={i}>{callText(task.functionName, c)}</code>)}
        </p>
        <QueryEditor
          id={`py-${stage.id}`}
          value={code}
          onChange={setCode}
          fragments={[]}
          label={`${name}'s function (Python). Tab indents; Esc then Tab leaves the editor.`}
          onFocusChange={setTyping}
          onSubmitShortcut={run}
          rows={9}
          python
        />
        {!ready && <p className="muted" role="status">Loading Python in your browser (first time takes a few seconds)…</p>}
        {busy && <p className="muted" role="status">Running… code that runs longer than 4 seconds is stopped automatically.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {solved && !verdict?.v.pass && (
          <div className="feedback ok">
            <p><strong>Already solved{ctx.progress?.independent ? " on your own" : " with hints"}.</strong></p>
            <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
          </div>
        )}
        <Hints hints={task.hints} ctx={ctx} />
      </div>
    </div>
  );
}

function PreviewView({ preview, fn }: { preview: Preview; fn: string }) {
  if (preview.setupError) return <pre className="error-block" role="alert">{preview.setupError}</pre>;
  return (
    <div>
      <table className="rows compare">
        <caption>Your function on the examples</caption>
        <thead><tr><th scope="col">Call</th><th scope="col">Returned</th><th scope="col">Expected</th></tr></thead>
        <tbody>
          {preview.rows.map((r, i) => (
            <tr key={i} className={r.pass ? "mark-correct" : "mark-wrong"}>
              <td><code>{callText(fn, r.case)}</code></td>
              <td><code>{showValue(r.actual)}</code></td>
              <td><code>{showValue(r.expected)}</code></td>
            </tr>
          ))}
        </tbody>
      </table>
      {preview.stdout && <pre className="stdout" aria-label="Printed output">{preview.stdout}</pre>}
    </div>
  );
}

function VerdictView({ verdict, fn, runKey, ctx }: { verdict: PyFixVerdict; fn: string; runKey: number; ctx: StageCtx }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus(); }, [runKey]);
  if (verdict.setupError) {
    return (
      <div className="feedback bad" role="alert">
        <h3 ref={ref} tabIndex={-1}>Your code didn&apos;t load</h3>
        <pre className="error-block">{verdict.setupError}</pre>
      </div>
    );
  }
  const total = verdict.runs.length;
  const passed = verdict.runs.filter((r) => r.pass).length;
  if (verdict.pass) {
    return (
      <div className="feedback ok verdict" role="status">
        <h3 ref={ref} tabIndex={-1}>All {total} cases pass, including ones generated just now.</h3>
        <p>Your fix handles inputs you never saw, so it fixes the rule, not just the example.</p>
        <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
      </div>
    );
  }
  const c = verdict.counterexample!;
  return (
    <div className="feedback bad verdict" role="alert">
      <h3 ref={ref} tabIndex={-1}>{passed} of {total} cases pass. Here&apos;s the smallest one that fails:</h3>
      <dl className="counterexample">
        <dt>Call</dt><dd><code>{callText(fn, c.case)}</code>{c.case.note && <span className="muted"> ({c.case.note})</span>}</dd>
        <dt>Yours</dt><dd><code>{showValue(c.actual)}</code></dd>
        <dt>Expected</dt><dd><code>{showValue(c.expected)}</code></dd>
      </dl>
      <p className="muted">{c.role === "visible" ? "This is one of the examples." : c.role === "hidden" ? "A case you hadn't seen." : "A case generated just now."} Trace your code by hand on this input.</p>
    </div>
  );
}

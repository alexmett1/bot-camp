"use client";
import { useEffect, useRef, useState } from "react";
import { BOTS } from "@/content/bots";
import type { Stage } from "@/content/types";
import { comparePrediction, type PredictResult } from "@/engine/grading/python";
import { PyStoppedError } from "@/engine/python/runner";
import { DotPortrait } from "../Dot";
import { CodeBlock } from "../Exhibits";
import { Hints } from "../Hints";
import { pyExec, stopPython, usePythonReady } from "../exec";
import { useDraft, useTypingMode, type StageCtx } from "../stageCtx";

type Def = Extract<Stage, { kind: "py-predict" }>;

/**
 * Type the exact output, then run the program in real Python and compare.
 * Fresh stages: no running before you commit, and a miss brings a new program
 * (the seed is derived from the attempt count, so a refresh shows the same one).
 */
export function PyPredictStage({ stage, ctx }: { stage: Def; ctx: StageCtx }) {
  const ready = usePythonReady();
  const attempts = ctx.progress?.attempts ?? 0;
  const solved = !!ctx.progress?.solved;
  const seed = stage.fresh ? ctx.seedBase + attempts + 1 : ctx.seedBase;
  const program = stage.task.program(seed);
  const [prediction, setPrediction] = useDraft(ctx, "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<(PredictResult & { forSeed: number; stdout: string; code: string }) | null>(null);
  const [typing, setTyping] = useState(false);
  useTypingMode(typing);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (result) headingRef.current?.focus(); }, [result]);

  const check = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const out = await pyExec(program.code);
      const lastErr = (out.error ?? "").trim().split("\n").pop() ?? "";
      const printed = out.ok ? out.stdout : `${out.stdout}${out.stdout && !out.stdout.endsWith("\n") ? "\n" : ""}${lastErr}`;
      const r = comparePrediction(prediction, printed);
      setResult({ ...r, forSeed: seed, stdout: printed, code: program.code });
      if (r.match) ctx.markSolved();
      else ctx.recordAttempt();
    } catch (e) {
      setError(e instanceof PyStoppedError ? e.message : `Python failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  /** A fresh miss: keep showing the program they missed until they ask for the next one. */
  const reviewingMiss = !!result && !result.match && stage.fresh && result.forSeed !== seed;
  const nextProgram = () => { setResult(null); setPrediction(""); };
  const canContinue = solved || (!stage.fresh && !!result);
  const shownCode = reviewingMiss ? result!.code : program.code;

  return (
    <div className="stage stage-pypredict">
      <div className="col-visual">
        <CodeBlock code={shownCode} caption={reviewingMiss ? "The program you just traced" : program.note ?? "Python"} />
        {result && <OutputCompare r={result} />}
      </div>
      <div className="col-work">
        <div className="request">
          <DotPortrait mood={solved ? "happy" : "neutral"} size={56} bot={ctx.bot} />
          <div>
            <h2>{stage.title}</h2>
            <p className="muted">{stage.body}</p>
          </div>
        </div>
        <div className="editor">
          <label htmlFor="predict-output" className="editor-label">What will it print? One line per line of output.</label>
          <textarea
            id="predict-output"
            className="code-input"
            rows={5}
            value={prediction}
            onChange={(e) => setPrediction(e.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            disabled={(solved && stage.fresh) || reviewingMiss}
          />
        </div>
        <div className="actions">
          {busy ? (
            <button type="button" className="btn btn-stop" onClick={stopPython}>■ Stop</button>
          ) : (
            reviewingMiss ? (
              <button type="button" className="btn btn-primary" onClick={nextProgram}>Try a new program →</button>
            ) : (
            <button type="button" className="btn btn-primary" onClick={check} disabled={!prediction.trim() || (solved && stage.fresh)}>
              {ready ? "▶ Commit & run it" : "▶ Commit & run (Python loading…)"}
            </button>
            )
          )}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {result && (
          <div className={`feedback ${result.match ? "ok" : "bad"}`} role="status">
            <h3 ref={headingRef} tabIndex={-1}>{result.match ? "Exactly right." : `Not quite: line ${result.firstDiff + 1} differs.`}</h3>
            <p>{stage.task.insight}</p>
            {reviewingMiss && <p><strong>Compare the lines, then try a new program</strong> with different numbers.</p>}
          </div>
        )}
        {canContinue && (
          <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
        )}
        {!ready && <p className="muted" role="status">Loading Python in your browser (first time takes a few seconds)…</p>}
        <p className="muted small">{BOTS[ctx.bot].name}&apos;s code runs in real Python (Pyodide) inside this page. Nothing is sent anywhere.</p>
        <Hints hints={stage.task.hints} ctx={ctx} />
      </div>
    </div>
  );
}

function OutputCompare({ r }: { r: PredictResult }) {
  const n = Math.max(r.expected.length, r.predicted.length);
  return (
    <table className="rows compare">
      <caption>Your prediction vs. what Python printed</caption>
      <thead>
        <tr><th scope="col">#</th><th scope="col">You wrote</th><th scope="col">Python printed</th></tr>
      </thead>
      <tbody>
        {Array.from({ length: n }, (_, i) => {
          const ok = r.predicted[i] === r.expected[i];
          return (
            <tr key={i} className={ok ? "mark-correct" : "mark-wrong"}>
              <td>{i + 1}</td>
              <td><code>{r.predicted[i] ?? <span className="null">(nothing)</span>}</code></td>
              <td><code>{r.expected[i] ?? <span className="null">(nothing)</span>}</code></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

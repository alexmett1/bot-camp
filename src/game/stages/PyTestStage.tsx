"use client";
import { useEffect, useRef, useState } from "react";
import type { Stage } from "@/content/types";
import { gradePyTest, type PyTestVerdict } from "@/engine/grading/python";
import { PyStoppedError } from "@/engine/python/runner";
import { DotPortrait } from "../Dot";
import { CodeBlock } from "../Exhibits";
import { Hints } from "../Hints";
import { QueryEditor } from "../QueryEditor";
import { pyExec, stopPython, usePythonReady } from "../exec";
import { useDraft, useTypingMode, type StageCtx } from "../stageCtx";

type Def = Extract<Stage, { kind: "py-test" }>;

/** Write tests; Check runs them against the correct version and every broken one. */
export function PyTestStage({ stage, ctx }: { stage: Def; ctx: StageCtx }) {
  const task = stage.task;
  const ready = usePythonReady();
  const [tests, setTests] = useDraft(ctx, task.starterTest);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<{ v: PyTestVerdict; key: number } | null>(null);
  const [typing, setTyping] = useState(false);
  useTypingMode(typing);
  const keyRef = useRef(0);
  const solved = !!ctx.progress?.solved;

  const check = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      ctx.recordAttempt();
      const v = await gradePyTest(pyExec, task, tests);
      setVerdict({ v, key: ++keyRef.current });
      if (v.pass) ctx.markSolved();
    } catch (e) {
      setError(e instanceof PyStoppedError ? e.message : `Python failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stage stage-pytest">
      <div className="col-visual">
        <CodeBlock code={task.shownCode} caption="The function under test" />
        <p className="bug-report"><strong>Bug report:</strong> {task.bugReport}</p>
        {verdict && <VerdictView v={verdict.v} runKey={verdict.key} ctx={ctx} />}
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
        <div className="actions" role="group" aria-label="Test actions">
          {busy ? (
            <button type="button" className="btn btn-stop" onClick={stopPython}>■ Stop</button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={check}>✓ Check my tests</button>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => setTests(task.starterTest)} disabled={busy}>Reset</button>
        </div>
        <QueryEditor
          id={`pytest-${stage.id}`}
          value={tests}
          onChange={setTests}
          fragments={[]}
          label="Your tests (Python). Each test is a def test_…(): with an assert."
          onFocusChange={setTyping}
          onSubmitShortcut={check}
          rows={8}
          python
        />
        {!ready && <p className="muted" role="status">Loading Python in your browser…</p>}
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

function VerdictView({ v, runKey, ctx }: { v: PyTestVerdict; runKey: number; ctx: StageCtx }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus(); }, [runKey]);
  return (
    <div className={`feedback ${v.pass ? "ok" : "bad"} verdict`} role={v.pass ? "status" : "alert"}>
      <h3 ref={ref} tabIndex={-1}>{v.pass ? "Your tests guard every version correctly." : "Not yet"}</h3>
      {v.problem && <p className="evidence-line">{v.problem}</p>}
      {v.variants.length > 0 && (
        <table className="rows compare">
          <caption>Your {v.tests.length} test{v.tests.length === 1 ? "" : "s"} against each version</caption>
          <thead><tr><th scope="col">Version</th><th scope="col">Should</th><th scope="col">Your tests</th></tr></thead>
          <tbody>
            {v.variants.map((x) => {
              const good = x.role === "correct" ? x.allPass : x.caught;
              const firstFail = x.setup ?? x.results.find((t) => t.status !== "pass");
              return (
                <tr key={x.name} className={good ? "mark-correct" : "mark-wrong"}>
                  <td>{x.label}</td>
                  <td>{x.role === "correct" ? "pass" : "fail"}</td>
                  <td>
                    {x.role === "correct" ? (x.allPass ? "pass ✓" : "fail ✗") : x.caught ? "fail ✓ (caught)" : "pass ✗ (missed)"}
                    {x.role === "correct" && !x.allPass && firstFail && (
                      <div className="muted small">{typeof firstFail === "string" ? firstFail : `${firstFail.test}: ${firstFail.message || "assertion failed"}`}</div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {v.pass && <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>}
    </div>
  );
}

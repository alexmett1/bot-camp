"use client";
import { useEffect, useState } from "react";
import { BOTS } from "@/content/bots";
import type { Stage } from "@/content/types";
import { previewSql, type Preview } from "@/engine/grading/sqlTask";
import { DotPortrait } from "../Dot";
import { browserExec } from "../exec";
import { RowsTable, type RowMark } from "../RowsTable";
import { SqlResultVisual } from "../SqlResult";
import type { StageCtx } from "../stageCtx";

type PredictDef = Extract<Stage, { kind: "sql-predict" }>;

/** Commit to a prediction first, then run the real query and compare. */
export function PredictStage({ stage, ctx }: { stage: PredictDef; ctx: StageCtx }) {
  const sheet = stage.task.visible;
  const table = sheet.tables[0];
  const ids = table.rows.map((r) => Number(r.id));
  const locked = ctx.progress?.prediction;
  const q = stage.question;
  const name = BOTS[ctx.bot].name;
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [choice, setChoice] = useState<number | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    try {
      const p = await previewSql(browserExec, stage.task, stage.query);
      setPreview(p);
      setRunKey((k) => k + 1);
      ctx.recordBrokenRun();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // Resuming after a refresh: show the result again if they already ran it.
  const [resumeRun] = useState(() => !!ctx.progress?.ranBroken);
  useEffect(() => {
    if (!resumeRun) return;
    let live = true;
    previewSql(browserExec, stage.task, stage.query).then(
      (p) => { if (live) { setPreview(p); setRunKey((k) => k + 1); } },
      (e: Error) => { if (live) setError(e.message); },
    );
    return () => { live = false; };
  }, [resumeRun, stage.task, stage.query]);

  const ran = !!preview?.outcome.ok;
  let feedback: { exact: boolean; text: string } | null = null;
  let marks: (RowMark | undefined)[] | undefined;
  const lockedSet = new Set(locked ?? []);

  if (q) {
    if (ran && locked) {
      const exact = locked[0] === q.options.indexOf(q.answer);
      feedback = { exact, text: exact ? "" : `You predicted “${q.options[locked[0]]}”. The answer was “${q.answer}”. ` };
    }
  } else if (ran && preview?.outcome.ok) {
    const returned = new Set(preview.outcome.rows.map((r) => Number(r.id)));
    marks = ids.map((id) => {
      const p = lockedSet.has(id), r = returned.has(id);
      return p && r ? "predicted-hit" : r ? "predicted-miss" : p ? "predicted-extra" : undefined;
    });
    const hits = [...lockedSet].filter((id) => returned.has(id)).length;
    const exact = hits === returned.size && lockedSet.size === returned.size;
    feedback = { exact, text: exact ? "" : `You predicted ${lockedSet.size} row${lockedSet.size === 1 ? "" : "s"}; it returned ${returned.size}. ` };
  }

  return (
    <div className="stage stage-predict">
      <div className="col-visual">
        {preview?.outcome.ok ? (
          <SqlResultVisual outcome={preview.outcome} plan={preview.plan} diff={preview.diff} check={stage.task.check} runKey={runKey} sheetLabel={sheet.label} />
        ) : (
          <>
            <div className="placeholder-scene">
              <DotPortrait mood="neutral" size={96} bot={ctx.bot} />
              <p>{name} is waiting for your prediction.</p>
            </div>
            {q && sheet.tables.map((t) => (
              <RowsTable key={t.name} caption={`${sheet.label} (table: ${t.name})`} columns={t.columns.map((c) => c.name)} rows={t.rows} />
            ))}
          </>
        )}
      </div>
      <div className="col-work">
        <h2>{stage.title}</h2>
        <p>{stage.body}</p>
        <pre className="code-block" aria-label={`${name}'s current query`}><code>{stage.query}</code></pre>

        {q ? (
          <fieldset className="choices" disabled={!!locked}>
            <legend>{q.prompt}</legend>
            {q.options.map((o, i) => {
              const on = locked ? locked[0] === i : choice === i;
              return (
                <label key={o} className={`choice ${on ? "selected" : ""}`}>
                  <input type="radio" name={`${stage.id}-choice`} checked={on} onChange={() => setChoice(i)} />
                  {o}
                </label>
              );
            })}
          </fieldset>
        ) : !locked ? (
          <RowsTable
            caption={`${sheet.label}: tap the rows you think the query returns`}
            columns={table.columns.map((c) => c.name)}
            rows={table.rows}
            selectable
            selected={new Set([...picked].map((id) => ids.indexOf(id)))}
            onToggle={(i) => setPicked((s) => { const n = new Set(s); if (n.has(ids[i])) n.delete(ids[i]); else n.add(ids[i]); return n; })}
          />
        ) : (
          <RowsTable
            caption={ran ? "Your prediction vs. what the query returned" : `Your prediction (${lockedSet.size} rows)`}
            columns={table.columns.map((c) => c.name)}
            rows={table.rows}
            marks={marks ?? ids.map((id) => (lockedSet.has(id) ? "focus" : undefined))}
          />
        )}

        {!locked && (
          <button
            type="button"
            className="btn btn-primary btn-big"
            disabled={q ? choice === null : false}
            onClick={() => ctx.recordPrediction(q ? [choice!] : [...picked].sort((a, b) => a - b))}
          >
            {q ? "Lock in my prediction" : `Lock in my prediction (${picked.size} row${picked.size === 1 ? "" : "s"})`}
          </button>
        )}
        {locked && !preview && (
          <button type="button" className="btn btn-run btn-big" onClick={run}>▶ Run {name}&apos;s query</button>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {feedback && (
          <div className={`feedback ${feedback.exact ? "ok" : "bad"}`} role="status">
            <p>
              {feedback.exact ? <strong>Spot on. </strong> : <><strong>Not quite, and that&apos;s useful. </strong>{feedback.text}</>}
              {stage.insight}
            </p>
            <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
          </div>
        )}
      </div>
    </div>
  );
}

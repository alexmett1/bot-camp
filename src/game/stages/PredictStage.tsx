"use client";
import { useEffect, useState } from "react";
import type { Mission, Stage } from "@/content/types";
import { previewSql, type Preview } from "@/engine/grading/sqlTask";
import { recordBrokenRun, recordPrediction } from "@/engine/progress/actions";
import type { StageProgress } from "@/engine/progress/store";
import { DeliveryView } from "../DeliveryView";
import { browserExec } from "../exec";
import { RowsTable, type RowMark } from "../RowsTable";
import { DotPortrait } from "../Dot";

type PredictDef = Extract<Stage, { kind: "predict" }>;

export function PredictStage({
  mission, stage, progress, onDone,
}: { mission: Mission; stage: PredictDef; progress: StageProgress | undefined; onDone: () => void }) {
  const sheet = stage.task.visible;
  const table = sheet.tables[0];
  const ids = table.rows.map((r) => Number(r.id));
  const locked = progress?.prediction;
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [preview, setPreview] = useState<Preview | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setError(null);
    try {
      const p = await previewSql(browserExec, stage.task, stage.query);
      setPreview(p);
      setRunKey((k) => k + 1);
      recordBrokenRun(mission.id, stage.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // Resuming after a refresh: show the result again if they already ran it.
  useEffect(() => {
    if (!progress?.ranBroken) return;
    let live = true;
    previewSql(browserExec, stage.task, stage.query).then(
      (p) => { if (live) { setPreview(p); setRunKey((k) => k + 1); } },
      (e: Error) => { if (live) setError(e.message); },
    );
    return () => { live = false; };
    // Only on mount: re-show the result after a refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lockedSet = new Set(locked ?? []);
  const returnedIds = preview?.outcome.ok ? new Set(preview.outcome.rows.map((r) => Number(r.id))) : null;
  const marks: (RowMark | undefined)[] | undefined = returnedIds
    ? ids.map((id) => {
        const p = lockedSet.has(id), r = returnedIds.has(id);
        return p && r ? "predicted-hit" : r ? "predicted-miss" : p ? "predicted-extra" : undefined;
      })
    : undefined;
  const hits = returnedIds ? [...lockedSet].filter((id) => returnedIds.has(id)).length : 0;
  const exact = returnedIds && hits === returnedIds.size && lockedSet.size === returnedIds.size;

  return (
    <div className="stage stage-predict">
      <div className="col-visual">
        {preview?.plan && preview.outcome.ok ? (
          <DeliveryView plan={preview.plan} columns={preview.outcome.columns} rows={preview.outcome.rows} runKey={runKey} sheetLabel={sheet.label} />
        ) : (
          <div className="placeholder-scene">
            <DotPortrait mood="neutral" size={96} />
            <p>Dot is waiting at the kitchen for its route.</p>
          </div>
        )}
      </div>
      <div className="col-work">
        <h2>{stage.title}</h2>
        <p>{stage.body}</p>
        <pre className="code-block" aria-label="Dot's current query"><code>{stage.query}</code></pre>
        {!locked ? (
          <>
            <RowsTable
              caption={`${sheet.label}: tap the rows you think the query returns`}
              columns={table.columns.map((c) => c.name)}
              rows={table.rows}
              selectable
              selected={new Set([...picked].map((id) => ids.indexOf(id)))}
              onToggle={(i) => setPicked((s) => { const n = new Set(s); if (n.has(ids[i])) n.delete(ids[i]); else n.add(ids[i]); return n; })}
            />
            <button type="button" className="btn btn-primary btn-big" onClick={() => recordPrediction(mission.id, stage.id, [...picked].sort((a, b) => a - b))}>
              Lock in my prediction ({picked.size} row{picked.size === 1 ? "" : "s"})
            </button>
          </>
        ) : (
          <>
            <RowsTable
              caption={returnedIds ? "Your prediction vs. what the query returned" : `Your prediction (${lockedSet.size} rows)`}
              columns={table.columns.map((c) => c.name)}
              rows={table.rows}
              marks={marks ?? ids.map((id) => (lockedSet.has(id) ? "focus" : undefined))}
            />
            {!preview && (
              <button type="button" className="btn btn-run btn-big" onClick={run}>▶ Run Dot&apos;s query</button>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            {returnedIds && (
              <div className={`feedback ${exact ? "ok" : "bad"}`} role="status">
                <p>
                  {exact ? <strong>Spot on. </strong> : <><strong>Not quite, and that&apos;s useful. </strong>You predicted {lockedSet.size} row{lockedSet.size === 1 ? "" : "s"}; it returned {returnedIds.size}. </>}
                  {stage.insight}
                </p>
                <button type="button" className="btn btn-primary btn-big" onClick={onDone}>Fix the query →</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

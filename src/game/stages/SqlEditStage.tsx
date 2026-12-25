"use client";
import { useEffect, useRef, useState } from "react";
import type { Mission, Stage } from "@/content/types";
import { dispatchSql, previewSql, type Preview } from "@/engine/grading/sqlTask";
import type { SqlVerdict } from "@/engine/grading/sqlGrade";
import { QueryStoppedError } from "@/engine/sql/runner";
import { markSolved, openHint, recordAttempt, saveDraft } from "@/engine/progress/actions";
import type { StageProgress } from "@/engine/progress/store";
import { DeliveryView } from "../DeliveryView";
import { DotPortrait } from "../Dot";
import { browserExec, stopQuery } from "../exec";
import { Hints } from "../Hints";
import { QueryEditor } from "../QueryEditor";
import { RowsTable, type RowMark } from "../RowsTable";

type EditDef = Extract<Stage, { kind: "fix" | "transfer" }>;

type Shown =
  | { kind: "none" }
  | { kind: "preview"; preview: Preview; key: number }
  | { kind: "verdict"; verdict: SqlVerdict; key: number };

export function SqlEditStage({
  mission, stage, progress, onContinue,
}: { mission: Mission; stage: EditDef; progress: StageProgress | undefined; onContinue: () => void }) {
  const task = stage.task;
  const isTransfer = stage.kind === "transfer";
  const [query, setQuery] = useState(progress?.draft ?? task.starterQuery);
  const [busy, setBusy] = useState<null | "run" | "dispatch">(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<Shown>({ kind: "none" });
  const [evidenceTab, setEvidenceTab] = useState<"sheet" | "result">("sheet");
  const [typing, setTyping] = useState(false);
  const keyRef = useRef(0);
  const visualRef = useRef<HTMLDivElement>(null);
  // On phones the camp is above the editor: bring Dot into view when a run starts (unless typing).
  const revealVisual = () => {
    if (window.innerWidth >= 900 || document.body.classList.contains("typing")) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => visualRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
  };
  const solved = !!progress?.solved;

  // Persist the draft (debounced) so a refresh never loses work.
  const draft = useRef({ text: query, dirty: false });
  useEffect(() => {
    draft.current = { text: query, dirty: true };
    const t = setTimeout(() => {
      if (draft.current.dirty) { draft.current.dirty = false; saveDraft(mission.id, stage.id, draft.current.text); }
    }, 300);
    return () => clearTimeout(t);
  }, [query, mission.id, stage.id]);
  // ...and flush whatever is pending if the page closes or the stage unmounts before the debounce fires.
  useEffect(() => {
    const ref = draft;
    const flush = () => {
      if (ref.current.dirty) { ref.current.dirty = false; saveDraft(mission.id, stage.id, ref.current.text); }
    };
    window.addEventListener("pagehide", flush);
    return () => { window.removeEventListener("pagehide", flush); flush(); };
  }, [mission.id, stage.id]);

  useEffect(() => {
    document.body.classList.toggle("typing", typing);
    return () => document.body.classList.remove("typing");
  }, [typing]);

  const guard = async (kind: "run" | "dispatch", fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof QueryStoppedError ? e.message : `Something went wrong running SQL: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };

  const run = () =>
    guard("run", async () => {
      const preview = await previewSql(browserExec, task, query);
      setShown({ kind: "preview", preview, key: ++keyRef.current });
      setEvidenceTab("result");
      revealVisual();
    });

  const dispatch = () =>
    guard("dispatch", async () => {
      recordAttempt(mission.id, stage.id);
      const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
      const verdict = await dispatchSql(browserExec, task, query, seed);
      setShown({ kind: "verdict", verdict, key: ++keyRef.current });
      if (verdict.pass) markSolved(mission.id, stage.id, mission.skill, isTransfer);
    });

  const sheet = task.visible.tables[0];
  const columns = sheet.columns.map((c) => c.name);

  return (
    <div className="stage stage-edit">
      <div className="col-visual" ref={visualRef}>
        <Visual shown={shown} sheetLabel={task.visible.label} />
      </div>
      <div className="col-work">
        <div className="request">
          <DotPortrait mood={solved ? "happy" : "neutral"} size={56} />
          <div>
            <h2>{stage.title}</h2>
            <p className="request-text"><strong>Request:</strong> {task.request}</p>
            <p className="muted">{stage.body}</p>
          </div>
        </div>

        <div className="evidence">
          <div className="tabs" role="tablist" aria-label="Evidence">
            <button role="tab" aria-selected={evidenceTab === "sheet"} className="tab" onClick={() => setEvidenceTab("sheet")}>Order sheet</button>
            <button role="tab" aria-selected={evidenceTab === "result"} className="tab" onClick={() => setEvidenceTab("result")} disabled={shown.kind !== "preview"}>
              Last result{shown.kind === "preview" && shown.preview.outcome.ok ? ` (${shown.preview.outcome.rows.length})` : ""}
            </button>
          </div>
          {evidenceTab === "sheet" || shown.kind !== "preview" ? (
            <RowsTable caption={`${task.visible.label} (table: ${task.table})`} columns={columns} rows={sheet.rows} />
          ) : shown.preview.outcome.ok ? (
            <RowsTable
              caption={`Your query returned ${shown.preview.outcome.rows.length} rows`}
              columns={shown.preview.outcome.columns}
              rows={shown.preview.outcome.rows}
              marks={shown.preview.plan?.stops.map((s) => s.outcome)}
            />
          ) : (
            <p className="error">{shown.preview.outcome.error}</p>
          )}
        </div>

        <div className="actions" role="group" aria-label="Query actions">
          {busy ? (
            <button type="button" className="btn btn-stop" onClick={stopQuery}>■ Stop</button>
          ) : (
            <>
              <button type="button" className="btn btn-run" onClick={run}>▶ Run</button>
              <button type="button" className="btn btn-primary" onClick={dispatch}>🚚 Dispatch Dot</button>
            </>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => setQuery(task.starterQuery)} disabled={!!busy}>Reset</button>
        </div>

        <QueryEditor
          value={query}
          onChange={setQuery}
          fragments={task.fragments}
          label={isTransfer ? "Your query" : "Dot's query (edit it, or tap fragments)"}
          onFocusChange={setTyping}
          onSubmitShortcut={run}
        />

        {error && <p className="error" role="alert">{error}</p>}
        {shown.kind === "preview" && !shown.preview.outcome.ok && <p className="error" role="alert">SQL error: {shown.preview.outcome.error}</p>}
        {shown.kind === "preview" && shown.preview.missingColumns.length > 0 && (
          <p className="error" role="alert">Dot needs the {shown.preview.missingColumns.join(" and ")} column{shown.preview.missingColumns.length > 1 ? "s" : ""} to deliver. Add {shown.preview.missingColumns.length > 1 ? "them" : "it"} to your SELECT.</p>
        )}

        {shown.kind === "verdict" && (
          <VerdictPanel verdict={shown.verdict} runKey={shown.key} isTransfer={isTransfer} onContinue={onContinue} alreadySolved={solved} />
        )}
        {solved && shown.kind !== "verdict" && (
          <div className="feedback ok">
            <p><strong>Already solved{progress?.independent ? " on your own" : " with hints"}.</strong> You can keep experimenting or move on.</p>
            <button type="button" className="btn btn-primary btn-big" onClick={onContinue}>{isTransfer ? "Finish mission →" : "Next: a fresh order →"}</button>
          </div>
        )}

        <Hints
          hints={task.hints}
          opened={progress?.hintsOpened ?? 0}
          onOpen={(level) => openHint(mission.id, stage.id, level)}
          warnAssisted={!solved}
        />
      </div>
    </div>
  );
}

function Visual({ shown, sheetLabel }: { shown: Shown; sheetLabel: string }) {
  if (shown.kind === "preview" && shown.preview.plan && shown.preview.outcome.ok) {
    return <DeliveryView plan={shown.preview.plan} columns={shown.preview.outcome.columns} rows={shown.preview.outcome.rows} runKey={`p${shown.key}`} sheetLabel={sheetLabel} />;
  }
  if (shown.kind === "verdict") {
    const v = shown.verdict;
    const focusIndex = v.problem ? v.problem.datasetIndex : v.runs.length - 1;
    const run = v.runs[focusIndex];
    if (run.plan && run.player.ok) {
      return (
        <div>
          <p className="sheet-tag">{roleLabel(run.role)}: <strong>{run.dataset.label}</strong></p>
          <DeliveryView plan={run.plan} columns={run.player.columns} rows={run.player.rows} runKey={`v${shown.key}`} sheetLabel={run.dataset.label} />
        </div>
      );
    }
  }
  return (
    <div className="placeholder-scene">
      <DotPortrait mood="neutral" size={96} />
      <p>Press <strong>Run</strong> to see which rows your query returns and where Dot would go.</p>
    </div>
  );
}

function roleLabel(role: "visible" | "hidden" | "fresh") {
  return role === "visible" ? "The sheet you can see" : role === "hidden" ? "A sheet you haven't seen" : "A sheet generated just now";
}

function VerdictPanel({ verdict, runKey, isTransfer, onContinue, alreadySolved }: { verdict: SqlVerdict; runKey: number; isTransfer: boolean; onContinue: () => void; alreadySolved: boolean }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, [runKey]);

  if (verdict.pass) {
    return (
      <div className="feedback ok verdict" role="status">
        <h3 ref={headingRef} tabIndex={-1}>Dot delivered every tray on {verdict.runs.length} order sheets!</h3>
        <ul className="sheet-list">
          {verdict.runs.map((r, i) => (
            <li key={i}>✓ {r.dataset.label} <span className="muted">({roleLabel(r.role).toLowerCase()})</span></li>
          ))}
        </ul>
        <p>Your query held up on sheets you&apos;d never seen, so it describes the rule, not just one day&apos;s answer.</p>
        <button type="button" className="btn btn-primary btn-big" onClick={onContinue}>{isTransfer ? "Finish mission →" : "Next: a fresh order →"}</button>
      </div>
    );
  }

  const p = verdict.problem!;
  const run = verdict.runs[p.datasetIndex];
  const table = run.dataset.tables[0];
  const focusRow = "row" in p ? p.row : null;
  const marks: (RowMark | undefined)[] = table.rows.map((r) =>
    focusRow && r.id === focusRow.id ? (p.kind === "missed" ? "missed" : "wrong") : undefined,
  );
  const passedBefore = verdict.runs.slice(0, p.datasetIndex).filter((r) => r.plan?.clean);

  return (
    <div className="feedback bad verdict" role="alert">
      <h3 ref={headingRef} tabIndex={-1}>
        {p.kind === "error" || p.kind === "columns" ? "Dot couldn't start the route" : `Not yet: ${p.kind === "missed" ? "someone is still waiting" : "Dot delivered a wrong tray"}`}
      </h3>
      {passedBefore.length > 0 && (
        <p>It worked on {passedBefore.map((r) => r.dataset.label).join(" and ")}, but not on <strong>{run.dataset.label}</strong> ({roleLabel(run.role).toLowerCase()}).</p>
      )}
      <p className="evidence-line">{p.message}</p>
      {focusRow && (
        <>
          <p className="muted">Here&apos;s that sheet with the row that exposes the problem highlighted:</p>
          <RowsTable caption={run.dataset.label} columns={table.columns.map((c) => c.name)} rows={table.rows} marks={marks} />
          <p className="muted">
            {p.kind === "missed"
              ? "Ask: what is true about this row that your WHERE clause doesn't check for? Would your query find it on any day, or only on the sheet you tested?"
              : "Ask: which condition let this row through? What column would rule it out?"}
          </p>
        </>
      )}
      <p><strong>Edit the query and dispatch again whenever you&apos;re ready.</strong></p>
      {alreadySolved && (
        <button type="button" className="btn btn-ghost" onClick={onContinue}>You already solved this stage. Move on →</button>
      )}
    </div>
  );
}

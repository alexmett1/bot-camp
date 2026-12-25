"use client";
import { useEffect, useRef, useState } from "react";
import { BOTS } from "@/content/bots";
import type { Stage } from "@/content/types";
import { dispatchSql, previewSql, type Preview } from "@/engine/grading/sqlTask";
import type { GradedRun, SqlVerdict } from "@/engine/grading/sqlGrade";
import { QueryStoppedError } from "@/engine/sql/runner";
import { DotPortrait } from "../Dot";
import { browserExec, stopQuery } from "../exec";
import { Hints } from "../Hints";
import { QueryEditor } from "../QueryEditor";
import { RowsTable, type RowMark } from "../RowsTable";
import { SqlResultVisual } from "../SqlResult";
import { newSeed, useDraft, useTypingMode, type StageCtx } from "../stageCtx";

type EditDef = Extract<Stage, { kind: "sql-edit" }>;

type Shown =
  | { kind: "none" }
  | { kind: "preview"; preview: Preview; key: number }
  | { kind: "verdict"; verdict: SqlVerdict; key: number };

export function SqlEditStage({ stage, ctx }: { stage: EditDef; ctx: StageCtx }) {
  const task = stage.task;
  const name = BOTS[ctx.bot].name;
  const delivery = task.check.kind === "delivery";
  const [query, setQuery] = useDraft(ctx, task.starterQuery);
  const [busy, setBusy] = useState<null | "run" | "dispatch">(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState<Shown>({ kind: "none" });
  const [evidenceTab, setEvidenceTab] = useState<string>("sheet:0");
  const [typing, setTyping] = useState(false);
  useTypingMode(typing);
  const keyRef = useRef(0);
  const visualRef = useRef<HTMLDivElement>(null);
  const solved = !!ctx.progress?.solved;

  // On phones the visual sits above the editor: bring it into view when a run starts (unless typing).
  const revealVisual = () => {
    if (window.innerWidth >= 900 || document.body.classList.contains("typing")) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => visualRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
  };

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
      ctx.recordAttempt();
      const verdict = await dispatchSql(browserExec, task, query, newSeed());
      setShown({ kind: "verdict", verdict, key: ++keyRef.current });
      if (verdict.pass) ctx.markSolved();
    });

  const tables = task.visible.tables;
  const resultTab = shown.kind === "preview";

  return (
    <div className="stage stage-edit">
      <div className="col-visual" ref={visualRef}>
        <Visual shown={shown} stage={stage} bot={ctx.bot} />
      </div>
      <div className="col-work">
        <div className="request">
          <DotPortrait mood={solved ? "happy" : "neutral"} size={56} bot={ctx.bot} />
          <div>
            <h2>{stage.title}</h2>
            <p className="request-text"><strong>Request:</strong> {task.request}</p>
            <p className="muted">{stage.body}</p>
          </div>
        </div>

        <div className="evidence">
          <div className="tabs" role="tablist" aria-label="Evidence">
            {tables.map((t, i) => (
              <button key={t.name} role="tab" aria-selected={evidenceTab === `sheet:${i}`} className="tab" onClick={() => setEvidenceTab(`sheet:${i}`)}>
                {t.name}
              </button>
            ))}
            <button role="tab" aria-selected={evidenceTab === "result"} className="tab" onClick={() => setEvidenceTab("result")} disabled={!resultTab}>
              Last result{shown.kind === "preview" && shown.preview.outcome.ok ? ` (${shown.preview.outcome.rows.length})` : ""}
            </button>
          </div>
          {evidenceTab === "result" && shown.kind === "preview" ? (
            shown.preview.outcome.ok ? (
              <RowsTable
                caption={`Your query returned ${shown.preview.outcome.rows.length} rows`}
                columns={shown.preview.outcome.columns}
                rows={shown.preview.outcome.rows}
                marks={shown.preview.plan?.stops.map((s) => s.outcome)}
              />
            ) : (
              <p className="error">{shown.preview.outcome.error}</p>
            )
          ) : (
            (() => {
              const i = Number(evidenceTab.split(":")[1] ?? 0) || 0;
              const t = tables[Math.min(i, tables.length - 1)];
              return <RowsTable caption={`${task.visible.label} (table: ${t.name})`} columns={t.columns.map((c) => c.name)} rows={t.rows} />;
            })()
          )}
        </div>

        <div className="actions" role="group" aria-label="Query actions">
          {busy ? (
            <button type="button" className="btn btn-stop" onClick={stopQuery}>■ Stop</button>
          ) : (
            <>
              <button type="button" className="btn btn-run" onClick={run}>▶ Run</button>
              <button type="button" className="btn btn-primary" onClick={dispatch}>{delivery ? `🚚 Dispatch ${name}` : `✓ Check with ${name}`}</button>
            </>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => setQuery(task.starterQuery)} disabled={!!busy}>Reset</button>
        </div>

        <QueryEditor
          value={query}
          onChange={setQuery}
          fragments={task.fragments}
          label={task.fragments.length ? `${name}'s query (edit it, or tap fragments)` : "Your query"}
          onFocusChange={setTyping}
          onSubmitShortcut={run}
        />

        {error && <p className="error" role="alert">{error}</p>}
        {shown.kind === "preview" && !shown.preview.outcome.ok && <p className="error" role="alert">SQL error: {shown.preview.outcome.error}</p>}
        {shown.kind === "preview" && shown.preview.missingColumns.length > 0 && (
          <p className="error" role="alert">
            {name} reads the {shown.preview.missingColumns.join(" and ")} column{shown.preview.missingColumns.length > 1 ? "s" : ""}. Add {shown.preview.missingColumns.length > 1 ? "them" : "it"} to your SELECT (use AS to name a column).
          </p>
        )}

        {shown.kind === "verdict" && <VerdictPanel verdict={shown.verdict} runKey={shown.key} ctx={ctx} delivery={delivery} />}
        {solved && shown.kind !== "verdict" && (
          <div className="feedback ok">
            <p><strong>Already solved{ctx.progress?.independent ? " on your own" : " with hints"}.</strong> You can keep experimenting or move on.</p>
            <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
          </div>
        )}

        <Hints hints={task.hints} ctx={ctx} />
      </div>
    </div>
  );
}

function focusRun(v: SqlVerdict): GradedRun {
  return v.runs[v.problem ? v.problem.datasetIndex : v.runs.length - 1];
}

function Visual({ shown, stage, bot }: { shown: Shown; stage: EditDef; bot: StageCtx["bot"] }) {
  const check = stage.task.check;
  if (shown.kind === "preview" && shown.preview.outcome.ok && !shown.preview.missingColumns.length) {
    const p = shown.preview;
    return <SqlResultVisual outcome={p.outcome} plan={p.plan} diff={p.diff} check={check} runKey={`p${shown.key}`} sheetLabel={stage.task.visible.label} />;
  }
  if (shown.kind === "verdict") {
    const run = focusRun(shown.verdict);
    if ((run.plan || run.diff) && run.player.ok) {
      return (
        <div>
          <p className="sheet-tag">{roleLabel(run.role)}: <strong>{run.dataset.label}</strong></p>
          <SqlResultVisual outcome={run.player} plan={run.plan} diff={run.diff} check={check} runKey={`v${shown.key}`} sheetLabel={run.dataset.label} expected={run.expected} />
        </div>
      );
    }
  }
  return (
    <div className="placeholder-scene">
      <DotPortrait mood="neutral" size={96} bot={bot} />
      <p>Press <strong>Run</strong> to see what your query returns{check.kind === "delivery" ? " and where Dot would go" : " and what the bot would report"}.</p>
    </div>
  );
}

function roleLabel(role: "visible" | "hidden" | "fresh") {
  return role === "visible" ? "The sheet you can see" : role === "hidden" ? "A sheet you haven't seen" : "A sheet generated just now";
}

function VerdictPanel({ verdict, runKey, ctx, delivery }: { verdict: SqlVerdict; runKey: number; ctx: StageCtx; delivery: boolean }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { headingRef.current?.focus(); }, [runKey]);
  const name = BOTS[ctx.bot].name;

  if (verdict.pass) {
    return (
      <div className="feedback ok verdict" role="status">
        <h3 ref={headingRef} tabIndex={-1}>
          {delivery ? `${name} delivered every tray on ${verdict.runs.length} sheets!` : `${name}'s report was right on all ${verdict.runs.length} sheets!`}
        </h3>
        <ul className="sheet-list">
          {verdict.runs.map((r, i) => (
            <li key={i}>✓ {r.dataset.label} <span className="muted">({roleLabel(r.role).toLowerCase()})</span></li>
          ))}
        </ul>
        <p>Your query held up on sheets you&apos;d never seen, so it describes the rule, not just one day&apos;s answer.</p>
        <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
      </div>
    );
  }

  const p = verdict.problem!;
  const run = verdict.runs[p.datasetIndex];
  const table = run.dataset.tables[0];
  const focusRow = delivery && "row" in p ? p.row : null;
  const marks: (RowMark | undefined)[] = table.rows.map((r) =>
    focusRow && r.id === focusRow.id ? (p.kind === "missed" ? "missed" : "wrong") : undefined,
  );
  const passedBefore = verdict.runs.slice(0, p.datasetIndex).filter((r) => r.plan?.clean || r.diff?.clean);

  return (
    <div className="feedback bad verdict" role="alert">
      <h3 ref={headingRef} tabIndex={-1}>
        {p.kind === "error" || p.kind === "columns"
          ? `${name} couldn't use that result`
          : delivery
            ? `Not yet: ${p.kind === "missed" ? "someone is still waiting" : "Dot delivered a wrong tray"}`
            : `Not yet: ${name}'s report would be wrong`}
      </h3>
      {passedBefore.length > 0 && (
        <p>It worked on {passedBefore.map((r) => r.dataset.label).join(" and ")}, but not on <strong>{run.dataset.label}</strong> ({roleLabel(run.role).toLowerCase()}).</p>
      )}
      <p className="evidence-line">{p.message}</p>
      {focusRow && (
        <>
          <p className="muted">Here&apos;s that sheet with the row that exposes the problem highlighted:</p>
          <RowsTable caption={run.dataset.label} columns={table.columns.map((c) => c.name)} rows={table.rows} marks={marks} />
        </>
      )}
      {!delivery && p.kind !== "error" && p.kind !== "columns" && (
        <>
          <p className="muted">The smallest sheet that shows it ({run.dataset.label}):</p>
          {run.dataset.tables.map((t) => (
            <RowsTable key={t.name} caption={`table: ${t.name}`} columns={t.columns.map((c) => c.name)} rows={t.rows} />
          ))}
        </>
      )}
      <p className="muted">
        {p.kind === "missed"
          ? "Ask: what is true about this row that your query doesn't account for? Would your query find it on any sheet, or only the one you tested?"
          : p.kind === "wrong" || p.kind === "duplicate"
            ? "Ask: which condition let this through, or what got counted more than once?"
            : ""}
      </p>
      <p><strong>Edit the query and try again whenever you&apos;re ready.</strong></p>
      {ctx.progress?.solved && (
        <button type="button" className="btn btn-ghost" onClick={ctx.onContinue}>You already solved this stage. Move on →</button>
      )}
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import type { Stage } from "@/content/types";
import { gradeLabels, type LabelVerdict } from "@/engine/grading/judgement";
import { DotPortrait } from "../Dot";
import { Hints } from "../Hints";
import type { StageCtx } from "../stageCtx";

type Def = Extract<Stage, { kind: "label" }>;

/** Label each item; items labelled as "supported" also need the passage that supports them. */
export function LabelStage({ stage, ctx }: { stage: Def; ctx: StageCtx }) {
  const task = stage.task;
  const solved = !!ctx.progress?.solved;
  const [labels, setLabels] = useState<Record<string, string>>(() =>
    solved ? Object.fromEntries(task.items.map((i) => [i.id, i.label])) : {},
  );
  const [cites, setCites] = useState<Record<string, string[]>>(() =>
    solved ? Object.fromEntries(task.items.map((i) => [i.id, i.cite ?? []])) : {},
  );
  const [verdict, setVerdict] = useState<{ v: LabelVerdict; key: number } | null>(null);
  const keyRef = useRef(0);
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (verdict) ref.current?.focus(); }, [verdict]);
  const allLabelled = task.items.every((i) => labels[i.id]);
  // Only the first mistake is revealed: marking every wrong item would just give the answers away.
  const wrongById = new Map((verdict?.v.wrong ?? []).slice(0, 1).map((w) => [w.id, w]));

  const toggleCite = (item: string, src: string) =>
    setCites((c) => {
      const cur = new Set(c[item] ?? []);
      if (cur.has(src)) cur.delete(src); else cur.add(src);
      return { ...c, [item]: [...cur] };
    });

  const submit = () => {
    ctx.recordAttempt();
    const v = gradeLabels(task, labels, cites);
    setVerdict({ v, key: ++keyRef.current });
    if (v.pass) ctx.markSolved();
  };

  return (
    <div className="stage stage-label">
      <div className="col-visual">
        {task.sources ? (
          <div className="docs">
            <p className="fiction-note">Source passages (fictional camp documents)</p>
            {task.sources.map((s) => (
              <article key={s.id} className="doc">
                <h4>{s.title}</h4>
                <p className="passage static">{s.text}</p>
              </article>
            ))}
          </div>
        ) : (
          <div className="placeholder-scene">
            <DotPortrait mood="worried" size={96} bot={ctx.bot} />
            <p><strong>Question:</strong> {task.question}</p>
          </div>
        )}
      </div>
      <div className="col-work">
        <div className="request">
          <DotPortrait mood={solved ? "happy" : "neutral"} size={56} bot={ctx.bot} />
          <div>
            <h2>{stage.title}</h2>
            <p className="request-text"><strong>Question:</strong> {task.question}</p>
            <p className="muted">{stage.body} {task.intro}</p>
          </div>
        </div>
        <ol className="label-items">
          {task.items.map((item) => {
            const w = wrongById.get(item.id);
            const needsCite = task.requireCitation && labels[item.id] === task.requireCitation && task.sources;
            return (
              <li key={item.id} className={`label-item ${w ? "mark-wrong" : verdict?.v.pass ? "mark-correct" : ""}`}>
                <p className="label-text">{item.text}</p>
                <div className="seg" role="radiogroup" aria-label={`Label for: ${item.text}`}>
                  {task.labels.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      role="radio"
                      aria-checked={labels[item.id] === l.id}
                      className={`seg-btn ${labels[item.id] === l.id ? "on" : ""}`}
                      onClick={() => setLabels((x) => ({ ...x, [item.id]: l.id }))}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                {needsCite && (
                  <div className="cite-row" role="group" aria-label="Cite the supporting passage">
                    <span className="muted small">Cite:</span>
                    {task.sources!.map((s) => {
                      const on = (cites[item.id] ?? []).includes(s.id);
                      return (
                        <button key={s.id} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggleCite(item.id, s.id)}>
                          {s.title}
                        </button>
                      );
                    })}
                  </div>
                )}
                {w && <p className="why">{w.why}</p>}
              </li>
            );
          })}
        </ol>
        <button type="button" className="btn btn-primary btn-big" onClick={submit} disabled={!allLabelled}>
          {allLabelled ? "Check my labels" : `Label all ${task.items.length} first`}
        </button>
        {verdict && (
          <div className={`feedback ${verdict.v.pass ? "ok" : "bad"} verdict`} role={verdict.v.pass ? "status" : "alert"}>
            <h3 ref={ref} tabIndex={-1}>
              {verdict.v.pass ? "All labelled correctly." : `${verdict.v.wrong.length} to rethink. Here's the first one, with the reason under it.`}
            </h3>
            {verdict.v.pass && (
              <>
                <ul className="whys">{task.items.map((i) => <li key={i.id}><strong>{i.text}</strong> {i.why}</li>)}</ul>
                <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
              </>
            )}
          </div>
        )}
        {solved && !verdict && (
          <div className="feedback ok">
            <p><strong>Already solved.</strong></p>
            <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
          </div>
        )}
        <Hints hints={task.hints} ctx={ctx} />
      </div>
    </div>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import type { Stage } from "@/content/types";
import { gradeEvidence, type EvidenceVerdict } from "@/engine/grading/judgement";
import { DotPortrait } from "../Dot";
import { DocsView } from "../Exhibits";
import { Hints } from "../Hints";
import { useDraft, useTypingMode, type StageCtx } from "../stageCtx";

type Def = Extract<Stage, { kind: "evidence" }>;

export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Read dated sources, decide, cite the passages that justify it, and explain. */
export function EvidenceStage({ stage, ctx }: { stage: Def; ctx: StageCtx }) {
  const task = stage.task;
  const solved = !!ctx.progress?.solved;
  const [answer, setAnswer] = useState<string | null>(solved ? task.answer : null);
  const [cited, setCited] = useState<Set<string>>(() => new Set(solved ? task.citations : []));
  const [explain, setExplain] = useDraft(ctx, "");
  const [verdict, setVerdict] = useState<{ v: EvidenceVerdict; key: number } | null>(null);
  const [typing, setTyping] = useState(false);
  useTypingMode(typing);
  const keyRef = useRef(0);
  const needsExplain = !!task.explainPrompt;
  const explainOk = !needsExplain || wordCount(explain) >= 4;

  const toggle = (id: string) =>
    setCited((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const submit = () => {
    if (!answer) return;
    ctx.recordAttempt();
    const v = gradeEvidence(task, answer, [...cited]);
    setVerdict({ v, key: ++keyRef.current });
    if (v.pass) ctx.markSolved();
  };

  return (
    <div className="stage stage-evidence">
      <div className="col-visual">
        <DocsView docs={task.docs} cited={cited} onToggle={toggle} />
      </div>
      <div className="col-work">
        <div className="request">
          <DotPortrait mood={solved ? "happy" : "neutral"} size={56} bot={ctx.bot} />
          <div>
            <h2>{stage.title}</h2>
            <p className="muted">{stage.body}</p>
          </div>
        </div>
        <fieldset className="choices">
          <legend>{task.question}</legend>
          {task.options.map((o) => (
            <label key={o.id} className={`choice ${answer === o.id ? "selected" : ""}`}>
              <input type="radio" name={`${stage.id}-answer`} checked={answer === o.id} onChange={() => setAnswer(o.id)} />
              {o.label}
            </label>
          ))}
        </fieldset>
        <p className="muted">
          Cited: {cited.size === 0 ? "nothing yet. Tap passages in the sources to cite them (skip this if the sources don't settle it)." : `${cited.size} passage${cited.size === 1 ? "" : "s"}`}
        </p>
        {needsExplain && (
          <div className="editor">
            <label htmlFor={`explain-${stage.id}`} className="editor-label">{task.explainPrompt} <span className="muted">(in your own words, saved, not graded)</span></label>
            <textarea
              id={`explain-${stage.id}`}
              className="text-input"
              rows={3}
              value={explain}
              onChange={(e) => setExplain(e.target.value)}
              onFocus={() => setTyping(true)}
              onBlur={() => setTyping(false)}
            />
          </div>
        )}
        <button type="button" className="btn btn-primary btn-big" onClick={submit} disabled={!answer || !explainOk}>
          {!answer ? "Pick an answer" : !explainOk ? "Write a sentence first" : "Submit my call"}
        </button>
        {verdict && <Verdict v={verdict.v} runKey={verdict.key} ctx={ctx} explanation={needsExplain ? explain : null} />}
        {solved && !verdict && (
          <div className="feedback ok">
            <p><strong>Already solved.</strong> {task.explanation}</p>
            <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
          </div>
        )}
        <Hints hints={task.hints} ctx={ctx} />
      </div>
    </div>
  );
}

function Verdict({ v, runKey, ctx, explanation }: { v: EvidenceVerdict; runKey: number; ctx: StageCtx; explanation: string | null }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus(); }, [runKey]);
  return (
    <div className={`feedback ${v.pass ? "ok" : "bad"} verdict`} role={v.pass ? "status" : "alert"}>
      <h3 ref={ref} tabIndex={-1}>{v.pass ? "Well judged." : v.answerRight ? "Right call, check your citations" : "Not that one"}</h3>
      <p>{v.message}</p>
      {v.pass && explanation && (
        <p className="muted">You wrote: “{explanation.trim()}” Does it match the reasoning above?</p>
      )}
      {v.pass && <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>}
    </div>
  );
}

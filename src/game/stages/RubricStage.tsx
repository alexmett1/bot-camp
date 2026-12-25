"use client";
import { useEffect, useRef, useState } from "react";
import type { Stage } from "@/content/types";
import { gradeRubric, rubricKey, type RubricVerdict } from "@/engine/grading/judgement";
import { DotPortrait } from "../Dot";
import { Hints } from "../Hints";
import { useDraft, useTypingMode, type StageCtx } from "../stageCtx";
import { wordCount } from "./EvidenceStage";

type Def = Extract<Stage, { kind: "rubric" }>;
type Scores = Record<string, 0 | 1 | undefined>;

/**
 * Score two bots against a rubric, then see held-out results and make the
 * call. Scoring must agree with the key on all but one cell.
 */
export function RubricStage({ stage, ctx }: { stage: Def; ctx: StageCtx }) {
  const task = stage.task;
  const solved = !!ctx.progress?.solved;
  const keyScores = (): Scores => {
    const s: Scores = {};
    for (const ex of task.examples) for (const o of ex.outputs) for (const c of task.rubric) s[rubricKey(ex.id, o.bot, c.id)] = o.scores[c.id];
    return s;
  };
  const [scores, setScores] = useState<Scores>(() => (solved ? keyScores() : {}));
  const [scored, setScored] = useState<RubricVerdict | null>(() => (solved ? gradeRubric(task, keyScores()) : null));
  const [attemptKey, setAttemptKey] = useState(0);
  const [decision, setDecision] = useState<string | null>(solved ? task.decision.answer : null);
  const [decided, setDecided] = useState<{ right: boolean; key: number } | null>(null);
  const [explain, setExplain] = useDraft(ctx, "");
  const [typing, setTyping] = useState(false);
  useTypingMode(typing);
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (attemptKey) headRef.current?.focus(); }, [attemptKey]);
  const total = task.examples.length * 2 * task.rubric.length;
  const filled = Object.values(scores).filter((v) => v !== undefined).length;
  const phase2 = !!scored?.pass;
  const needsExplain = !!task.explainPrompt;

  const submitScores = () => {
    ctx.recordAttempt();
    setScored(gradeRubric(task, scores));
    setAttemptKey((k) => k + 1);
  };

  const submitDecision = () => {
    if (!decision) return;
    const right = decision === task.decision.answer;
    if (!right) ctx.recordAttempt();
    setDecided({ right, key: Date.now() });
    if (right) ctx.markSolved();
  };

  const firstMiss = scored && !scored.pass ? scored.disagreements[0] : null;
  const crit = (id: string) => task.rubric.find((r) => r.id === id)!;

  return (
    <div className="stage stage-rubric">
      <div className="col-visual">
        <section className="rubric-card" aria-label="Rubric">
          <h3>Rubric (1 = meets it, 0 = doesn&apos;t)</h3>
          <dl>{task.rubric.map((r) => <div key={r.id}><dt>{r.label}</dt><dd>{r.description}</dd></div>)}</dl>
        </section>
        {phase2 && (
          <section className="heldout" aria-label="Held-out results">
            <h3>Held-out results (simulated)</h3>
            <p className="muted small">Questions neither bot was tuned on, scored with the same rubric. Max {task.heldOutMax} per question.</p>
            <table className="rows">
              <thead><tr><th scope="col">Question</th><th scope="col">Bot A</th><th scope="col">Bot B</th></tr></thead>
              <tbody>
                {task.heldOut.map((h, i) => (
                  <tr key={i}><td>{h.prompt}{h.note && <div className="muted small">{h.note}</div>}</td><td>{h.a}</td><td>{h.b}</td></tr>
                ))}
                <tr className="total-row">
                  <th scope="row">Total</th>
                  <td>{task.heldOut.reduce((t, h) => t + h.a, 0)} / {task.heldOut.length * task.heldOutMax}</td>
                  <td>{task.heldOut.reduce((t, h) => t + h.b, 0)} / {task.heldOut.length * task.heldOutMax}</td>
                </tr>
              </tbody>
            </table>
            {scored && <p>Your dev-set totals: Bot A {scored.totals.A}, Bot B {scored.totals.B}.</p>}
          </section>
        )}
      </div>
      <div className="col-work">
        <div className="request">
          <DotPortrait mood={solved ? "happy" : "neutral"} size={56} bot={ctx.bot} />
          <div>
            <h2>{stage.title}</h2>
            <p className="muted">{stage.body} {task.intro}</p>
          </div>
        </div>

        {task.examples.map((ex) => (
          <article key={ex.id} className="rubric-example">
            <h4>“{ex.prompt}”</h4>
            {ex.sources && <p className="source-line"><span className="muted">Source:</span> {ex.sources}</p>}
            {ex.outputs.map((o) => (
              <div key={o.bot} className="bot-answer">
                <p><strong>Bot {o.bot} (simulated):</strong> {o.text}</p>
                <div className="score-row">
                  {task.rubric.map((c) => {
                    const k = rubricKey(ex.id, o.bot, c.id);
                    const miss = firstMiss && firstMiss.exampleId === ex.id && firstMiss.bot === o.bot && firstMiss.criterion === c.id;
                    return (
                      <div key={c.id} className={`seg score ${miss ? "mark-wrong" : ""}`} role="radiogroup" aria-label={`Bot ${o.bot}, ${c.label}`}>
                        <span className="seg-label">{c.label}</span>
                        {[1, 0].map((v) => (
                          <button
                            key={v}
                            type="button"
                            role="radio"
                            aria-checked={scores[k] === v}
                            className={`seg-btn ${scores[k] === v ? "on" : ""}`}
                            onClick={() => setScores((s) => ({ ...s, [k]: v as 0 | 1 }))}
                            disabled={phase2}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </article>
        ))}

        {!phase2 && (
          <button type="button" className="btn btn-primary btn-big" onClick={submitScores} disabled={filled < total}>
            {filled < total ? `Score every box (${filled}/${total})` : "Check my scoring"}
          </button>
        )}
        {scored && !scored.pass && filled === total && firstMiss && (
          <div className="feedback bad verdict" role="alert">
            <h3 ref={headRef} tabIndex={-1}>{scored.disagreements.length} scores differ from the reference judge</h3>
            <p>One slip is allowed. Look again at <strong>Bot {firstMiss.bot}</strong>&apos;s answer to “{task.examples.find((e) => e.id === firstMiss.exampleId)!.prompt}” on <strong>{crit(firstMiss.criterion).label}</strong>: {crit(firstMiss.criterion).description}</p>
          </div>
        )}

        {phase2 && (
          <section className="decision">
            <h3 ref={headRef} tabIndex={-1}>
              {scored!.disagreements.length === 0 ? "Your scoring matches the judge." : "Your scoring matches the judge on all but one box."} Now the held-out results are in.
            </h3>
            <fieldset className="choices">
              <legend>{task.decision.question}</legend>
              {task.decision.options.map((o) => (
                <label key={o.id} className={`choice ${decision === o.id ? "selected" : ""}`}>
                  <input type="radio" name={`${stage.id}-decision`} checked={decision === o.id} onChange={() => setDecision(o.id)} />
                  {o.label}
                </label>
              ))}
            </fieldset>
            {needsExplain && (
              <div className="editor">
                <label htmlFor={`explain-${stage.id}`} className="editor-label">{task.explainPrompt} <span className="muted">(saved, not graded)</span></label>
                <textarea id={`explain-${stage.id}`} className="text-input" rows={3} value={explain} onChange={(e) => setExplain(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} />
              </div>
            )}
            <button type="button" className="btn btn-primary btn-big" onClick={submitDecision} disabled={!decision || (needsExplain && wordCount(explain) < 4)}>
              {!decision ? "Pick a decision" : needsExplain && wordCount(explain) < 4 ? "Write a sentence first" : "Make the call"}
            </button>
            {decided && (
              <div className={`feedback ${decided.right ? "ok" : "bad"}`} role={decided.right ? "status" : "alert"}>
                <p>{decided.right ? task.decision.why : task.decision.whyNot[decision!] ?? "That call doesn't follow from the held-out evidence."}</p>
                {decided.right && <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>}
              </div>
            )}
            {solved && !decided && (
              <div className="feedback ok">
                <p><strong>Already solved.</strong> {task.decision.why}</p>
                <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>
              </div>
            )}
          </section>
        )}
        <Hints hints={task.hints} ctx={ctx} />
      </div>
    </div>
  );
}

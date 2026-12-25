"use client";
import { useEffect, useRef, useState } from "react";
import { BOTS } from "@/content/bots";
import type { Stage } from "@/content/types";
import { gradeRetrieval, retrieve, tokens, type RetrievalVerdict } from "@/engine/grading/judgement";
import { DotPortrait } from "../Dot";
import { Hints } from "../Hints";
import { useDraft, useTypingMode, type StageCtx } from "../stageCtx";

type Def = Extract<Stage, { kind: "retrieval" }>;

/** Edit search terms and watch the (simulated) retriever's ranking change live. */
export function RetrievalStage({ stage, ctx }: { stage: Def; ctx: StageCtx }) {
  const task = stage.task;
  const solved = !!ctx.progress?.solved;
  const name = BOTS[ctx.bot].name;
  const [query, setQuery] = useDraft(ctx, task.starterQuery);
  const [verdict, setVerdict] = useState<{ v: RetrievalVerdict; key: number; q: string } | null>(null);
  const [typing, setTyping] = useState(false);
  useTypingMode(typing);
  const keyRef = useRef(0);
  const ranked = retrieve(task.corpus, query).filter((r) => r.score > 0);
  const queryWords = new Set(tokens(query));

  const submit = () => {
    ctx.recordAttempt();
    const v = gradeRetrieval(task, query);
    setVerdict({ v, key: ++keyRef.current, q: query });
    if (v.pass) ctx.markSolved();
  };

  return (
    <div className="stage stage-retrieval">
      <div className="col-visual">
        <p className="sim-note">Simulated retriever: it scores passages by matching words (titles count double). It matches words, not meaning.</p>
        <ol className="ranked" aria-label="Search results, best first" aria-live="polite">
          {ranked.length === 0 && <li className="muted">No passage matches those words.</li>}
          {ranked.map((r, i) => (
            <li key={r.id} className={`result ${i < task.k ? "in-top" : ""}`}>
              <span className="rank">#{i + 1}</span>
              <div>
                <strong>{r.title}</strong>
                <p><Highlight text={r.text} words={queryWords} /></p>
                <p className="muted small">score {r.score} · matched: {r.matched.join(", ")}{i < task.k ? ` · ${name} reads this` : ""}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="col-work">
        <div className="request">
          <DotPortrait mood={solved ? "happy" : "neutral"} size={56} bot={ctx.bot} />
          <div>
            <h2>{stage.title}</h2>
            <p className="request-text"><strong>Camper&apos;s question:</strong> {task.question}</p>
            <p className="muted">{stage.body}</p>
          </div>
        </div>
        <div className="editor">
          <label htmlFor={`search-${stage.id}`} className="editor-label">Search terms {name} sends to the library</label>
          <input
            id={`search-${stage.id}`}
            className="text-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            autoCapitalize="off"
            autoCorrect="off"
            enterKeyHint="search"
          />
        </div>
        <button type="button" className="btn btn-primary btn-big" onClick={submit} disabled={!query.trim()}>Send {name} these results</button>
        {verdict && <Verdict v={verdict.v} runKey={verdict.key} ctx={ctx} k={task.k} relevant={task.relevant} />}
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

function Highlight({ text, words }: { text: string; words: Set<string> }) {
  const parts = text.split(/(\s+)/);
  return (
    <>
      {parts.map((p, i) => {
        const t = tokens(p);
        return t.length && t.some((x) => words.has(x)) ? <mark key={i}>{p}</mark> : <span key={i}>{p}</span>;
      })}
    </>
  );
}

function Verdict({ v, runKey, ctx, k, relevant }: { v: RetrievalVerdict; runKey: number; ctx: StageCtx; k: number; relevant: string[] }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus(); }, [runKey]);
  return (
    <div className={`feedback ${v.pass ? "ok" : "bad"} verdict`} role={v.pass ? "status" : "alert"}>
      <h3 ref={ref} tabIndex={-1}>{v.pass ? "Useful results." : "Not useful enough yet"}</h3>
      <p>{v.message}</p>
      <ol className="mini-results">
        {v.top.slice(0, k).map((r) => (
          <li key={r.id} className={relevant.includes(r.id) ? "mark-correct" : "mark-wrong"}>
            {r.title} {relevant.includes(r.id) ? "✓ answers it" : "✗ doesn't answer it"}
          </li>
        ))}
      </ol>
      {v.pass && <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue}>{ctx.continueLabel}</button>}
    </div>
  );
}

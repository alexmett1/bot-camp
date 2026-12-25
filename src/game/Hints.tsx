"use client";
import { hintsState, type StageCtx } from "./stageCtx";

const LEVELS = ["Nudge", "Concept", "Shape"];

export function Hints({ hints, ctx }: { hints: [string, string, string]; ctx: StageCtx }) {
  const opened = ctx.progress?.hintsOpened ?? 0;
  const solved = !!ctx.progress?.solved;
  const { locked, reason } = hintsState(ctx);
  return (
    <section className="hints" aria-label="Hints">
      <h3>Hints {opened === 0 && !solved && !locked && <small>(opening one makes this solve count as assisted)</small>}</h3>
      {locked ? (
        <p className="muted">{reason}</p>
      ) : (
        <ol>
          {hints.map((h, i) => {
            const level = i + 1;
            if (level <= opened) return <li key={i} className="hint open"><strong>{LEVELS[i]}:</strong> {h}</li>;
            if (level === opened + 1)
              return (
                <li key={i}>
                  <button type="button" className="btn btn-ghost" onClick={() => ctx.openHint(level)}>
                    Show hint {level} of 3: {LEVELS[i].toLowerCase()}
                  </button>
                </li>
              );
            return null;
          })}
        </ol>
      )}
    </section>
  );
}

"use client";

const LEVELS = ["Nudge", "Concept", "Shape"];

export function Hints({
  hints,
  opened,
  onOpen,
  warnAssisted,
}: {
  hints: [string, string, string];
  opened: number;
  onOpen: (level: number) => void;
  warnAssisted: boolean;
}) {
  return (
    <section className="hints" aria-label="Hints">
      <h3>Hints {opened === 0 && warnAssisted && <small>(opening one makes this solve count as assisted)</small>}</h3>
      <ol>
        {hints.map((h, i) => {
          const level = i + 1;
          if (level <= opened) return <li key={i} className="hint open"><strong>{LEVELS[i]}:</strong> {h}</li>;
          if (level === opened + 1)
            return (
              <li key={i}>
                <button type="button" className="btn btn-ghost" onClick={() => onOpen(level)}>
                  Show hint {level} of 3: {LEVELS[i].toLowerCase()}
                </button>
              </li>
            );
          return null;
        })}
      </ol>
    </section>
  );
}

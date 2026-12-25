"use client";
import { BOTS } from "@/content/bots";
import { MISSIONS } from "@/content/missions";
import { SKILLS } from "@/content/skills";
import { masteryFor, MASTERY_DAYS } from "@/engine/progress/mastery";
import { localDay, resetAllProgress, type Save } from "@/engine/progress/store";
import { DotPortrait } from "./Dot";

/** A mission opens once the one before it is complete. */
export function isUnlocked(save: Save, index: number) {
  return index === 0 || !!save.missions[MISSIONS[index - 1].id]?.completed || !!save.missions[MISSIONS[index].id];
}

export function MapScreen({ save }: { save: Save }) {
  const dispatchDone = save.dispatch?.day === localDay() && save.dispatch.items.every((_, i) => save.dispatch!.progress[i]?.solved);
  return (
    <main className="map" id="main" tabIndex={-1}>
      <header className="map-head">
        <DotPortrait mood="happy" size={72} parts={save.equipped} />
        <div>
          <h1>Camp Kilobyte</h1>
          <p className="muted">Parts earned: {save.parts.length} · <a href="#/workshop">Workshop</a></p>
        </div>
      </header>
      <a className={`dispatch-banner ${dispatchDone ? "done" : ""}`} href="#/dispatch">
        <strong>📬 Daily Dispatch</strong>
        <span>{dispatchDone ? "Done for today. New cases tomorrow." : "About 5 minutes of fresh cases. Open →"}</span>
      </a>
      <ol className="mission-grid">
        {MISSIONS.map((m, i) => {
          const mp = save.missions[m.id];
          const open = isUnlocked(save, i);
          const status = mp?.completed ? "done" : !open ? "locked" : m.id === save.currentMissionId ? "current" : "open";
          const body = (
            <>
              <span className="m-num">{m.number}</span>
              <span className="m-title">{m.title}</span>
              <span className="m-skill">{m.skillLabel} · {BOTS[m.bot].name}</span>
              <span className="m-blurb">{m.blurb}</span>
              <span className="m-status">
                {status === "done" ? "✓ Complete" : status === "current" ? "▶ Play" : status === "open" ? "Play" : `🔒 Finish Mission ${i}`}
              </span>
            </>
          );
          return (
            <li key={m.id} className={`mission-card ${status}`}>
              {open ? (
                <a href={`#/m/${m.id}`} aria-label={`Mission ${m.number}: ${m.title}. ${status === "done" ? "Completed." : status === "current" ? "Current mission." : ""}`}>{body}</a>
              ) : (
                <div aria-label={`Mission ${m.number}: ${m.title}. Locked until Mission ${i} is complete.`}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      <section className="mastery" aria-labelledby="mastery-title">
        <h2 id="mastery-title">Skill mastery</h2>
        <p className="muted small">
          Mastery counts only independent solves on data you hadn&apos;t seen, on {MASTERY_DAYS} different days. Solves with hints are listed separately and never count toward it.
        </p>
        <ul className="mastery-list">
          {MISSIONS.map((m) => {
            const ms = masteryFor(m.skill, save.solves);
            return (
              <li key={m.skill} className={`lvl-${ms.level}`}>
                <span className="skill-name">{SKILLS[m.skill].name}</span>
                <span className="pips" aria-hidden>
                  {Array.from({ length: MASTERY_DAYS }, (_, i) => <span key={i} className={i < ms.independentDays ? "pip on" : "pip"} />)}
                </span>
                <span className="skill-meta">
                  {ms.label} · {Math.min(ms.independentDays, MASTERY_DAYS)}/{MASTERY_DAYS} days solo{ms.assistedSolves ? ` · ${ms.assistedSolves} with hints` : ""}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <details className="danger">
        <summary>Reset all progress</summary>
        <p>This erases missions, hints, parts and mastery stored in this browser.</p>
        <button type="button" className="btn btn-ghost" onClick={() => { resetAllProgress(); location.hash = ""; }}>Erase my progress</button>
      </details>
    </main>
  );
}

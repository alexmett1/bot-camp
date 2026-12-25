"use client";
import { MISSIONS, UPCOMING } from "@/content/missions";
import { resetAllProgress, type Save } from "@/engine/progress/store";
import { DotPortrait } from "./Dot";

export function MapScreen({ save }: { save: Save }) {
  const all = [
    ...MISSIONS.map((m) => ({ id: m.id, number: m.number, title: m.title, skillLabel: m.skillLabel, blurb: m.blurb, playable: true })),
    ...UPCOMING.map((u) => ({ ...u, playable: false })),
  ].sort((a, b) => a.number - b.number);
  const independentSolves = save.solves.filter((s) => s.fresh && s.independent).length;

  return (
    <main className="map" id="main" tabIndex={-1}>
      <header className="map-head">
        <DotPortrait mood="happy" size={72} dish={save.parts.includes("antenna-dish")} />
        <div>
          <h1>Camp Kilobyte</h1>
          <p className="muted">
            Parts earned: {save.parts.length} · Independent solves on fresh data: {independentSolves}
          </p>
        </div>
      </header>
      <ol className="mission-grid">
        {all.map((m) => {
          const mp = save.missions[m.id];
          const status = mp?.completed ? "done" : m.playable ? (m.id === save.currentMissionId ? "current" : "open") : "locked";
          return (
            <li key={m.id} className={`mission-card ${status}`}>
              {m.playable ? (
                <a href={`#/m/${m.id}`} aria-label={`Mission ${m.number}: ${m.title}. ${status === "done" ? "Completed." : status === "current" ? "Current mission." : ""}`}>
                  <MissionCardBody m={m} status={status} />
                </a>
              ) : (
                <div aria-label={`Mission ${m.number}: ${m.title}. Coming soon.`}>
                  <MissionCardBody m={m} status={status} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <details className="danger">
        <summary>Reset all progress</summary>
        <p>This erases missions, hints, parts and mastery stored in this browser.</p>
        <button type="button" className="btn btn-ghost" onClick={() => { resetAllProgress(); location.hash = ""; }}>Erase my progress</button>
      </details>
    </main>
  );
}

function MissionCardBody({ m, status }: { m: { number: number; title: string; skillLabel: string; blurb: string }; status: string }) {
  return (
    <>
      <span className="m-num">{m.number}</span>
      <span className="m-title">{m.title}</span>
      <span className="m-skill">{m.skillLabel}</span>
      <span className="m-blurb">{m.blurb}</span>
      <span className="m-status">{status === "done" ? "✓ Complete" : status === "current" ? "▶ Play" : status === "open" ? "Play" : "Coming soon"}</span>
    </>
  );
}

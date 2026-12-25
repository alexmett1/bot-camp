"use client";
import { BOTS } from "@/content/bots";
import { nextMission } from "@/content/missions";
import type { Mission } from "@/content/types";
import * as A from "@/engine/progress/actions";
import type { Save } from "@/engine/progress/store";
import { DotPortrait } from "./Dot";
import type { StageCtx } from "./stageCtx";
import { StageView, stepName } from "./StageView";

export function MissionScreen({ mission, save }: { mission: Mission; save: Save }) {
  const mp = save.missions[mission.id];
  const stageIndex = Math.min(mp?.stageIndex ?? 0, mission.stages.length);
  const done = stageIndex >= mission.stages.length;
  const stage = mission.stages[stageIndex];
  const isLast = stageIndex === mission.stages.length - 1;

  const onContinue = () => {
    // Advance first: advanceStage only sets the current mission while it's incomplete.
    A.advanceStage(mission.id, stageIndex + 1);
    if (isLast) A.completeMission(mission.id, mission.reward.partId, nextMission(mission.id)?.id ?? null);
    requestAnimationFrame(() => {
      document.getElementById("main")?.focus();
      window.scrollTo({ top: 0 });
    });
  };

  const ctx: StageCtx | null = stage
    ? {
        bot: mission.bot,
        skill: mission.skill,
        progress: mp?.stages[stage.id],
        fresh: !!stage.fresh,
        seedBase: 0,
        saveDraft: (t) => A.saveDraft(mission.id, stage.id, t),
        openHint: (l) => A.openHint(mission.id, stage.id, l),
        recordAttempt: () => A.recordAttempt(mission.id, stage.id),
        markSolved: () => A.markSolved(mission.id, stage.id, mission.skill, !!stage.fresh),
        recordPrediction: (ids) => A.recordPrediction(mission.id, stage.id, ids),
        recordBrokenRun: () => A.recordBrokenRun(mission.id, stage.id),
        continueLabel: isLast ? "Finish mission →" : `Next: ${stepName(mission.stages[stageIndex + 1]).toLowerCase()} →`,
        onContinue,
      }
    : null;

  return (
    <main className="mission" id="main" tabIndex={-1}>
      <ol className="steps" aria-label="Mission progress">
        {mission.stages.map((s, i) => (
          <li key={s.id} className={i < stageIndex ? "done" : i === stageIndex ? "now" : ""} aria-current={i === stageIndex ? "step" : undefined}>
            <span className="step-dot" aria-hidden>{i < stageIndex ? "✓" : i + 1}</span>
            <span className="step-name">{stepName(s)}</span>
          </li>
        ))}
      </ol>
      {done || !ctx ? <CompleteView mission={mission} save={save} /> : <StageView key={`${mission.id}/${stage.id}`} stage={stage} ctx={ctx} />}
    </main>
  );
}

function CompleteView({ mission, save }: { mission: Mission; save: Save }) {
  const last = mission.stages[mission.stages.length - 1];
  const transfer = save.missions[mission.id]?.stages[last.id];
  const independent = !!transfer?.independent;
  const next = nextMission(mission.id);
  return (
    <section className="complete" aria-labelledby="complete-title">
      <DotPortrait mood="proud" size={120} bot={mission.bot} />
      <h2 id="complete-title" tabIndex={-1}>Mission {mission.number} complete: {mission.title}</h2>
      <p className={`badge ${independent ? "badge-solo" : "badge-help"}`}>
        {independent ? "★ Solved the fresh case on your own" : "Solved the fresh case with hints"}
      </p>
      <div className="reward">
        <h3>You earned a part: {mission.reward.name}</h3>
        <p>{mission.reward.description} <a href="#/workshop">Fit it in the Workshop →</a></p>
      </div>
      <div className="demonstrates">
        <h3>What this shows</h3>
        <p>{independent ? mission.demonstrates.independent : mission.demonstrates.assisted}</p>
      </div>
      <div className="tomorrow">
        <h3>Tomorrow&apos;s mystery</h3>
        {next ? (
          <p><strong>Mission {next.number}, {next.title}</strong> with {BOTS[next.bot].name}: {next.teaser}</p>
        ) : (
          <p>That was the last mission. Your Daily Dispatch keeps every skill sharp with fresh cases each day.</p>
        )}
        <p className="muted">Your Daily Dispatch will also bring back a fresh version of today&apos;s skill.</p>
      </div>
      <div className="actions">
        {next && <a className="btn btn-primary btn-big" href={`#/m/${next.id}`}>Start Mission {next.number} →</a>}
        <a className="btn btn-ghost btn-big" href="#/map">Back to the camp map</a>
      </div>
    </section>
  );
}

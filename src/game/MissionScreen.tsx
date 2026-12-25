"use client";
import type { Mission } from "@/content/types";
import { MISSIONS, UPCOMING } from "@/content/missions";
import { advanceStage, completeMission } from "@/engine/progress/actions";
import type { Save } from "@/engine/progress/store";
import { DotPortrait } from "./Dot";
import { PredictStage } from "./stages/PredictStage";
import { SceneStage } from "./stages/SceneStage";
import { SqlEditStage } from "./stages/SqlEditStage";

const STEP_NAMES: Record<string, string> = { scene: "Mishap", predict: "Predict", fix: "Fix", transfer: "Fresh order" };

export function MissionScreen({ mission, save }: { mission: Mission; save: Save }) {
  const mp = save.missions[mission.id];
  const stageIndex = Math.min(mp?.stageIndex ?? 0, mission.stages.length);
  const done = stageIndex >= mission.stages.length;
  const stage = mission.stages[stageIndex];
  const next = () => advanceStage(mission.id, stageIndex + 1);

  return (
    <main className="mission" id="main" tabIndex={-1}>
      <ol className="steps" aria-label="Mission progress">
        {mission.stages.map((s, i) => (
          <li key={s.id} className={i < stageIndex ? "done" : i === stageIndex ? "now" : ""} aria-current={i === stageIndex ? "step" : undefined}>
            <span className="step-dot" aria-hidden>{i < stageIndex ? "✓" : i + 1}</span>
            <span className="step-name">{STEP_NAMES[s.kind] ?? s.kind}</span>
          </li>
        ))}
      </ol>
      {done ? (
        <CompleteView mission={mission} save={save} />
      ) : stage.kind === "scene" ? (
        <SceneStage key={stage.id} stage={stage} onDone={next} />
      ) : stage.kind === "predict" ? (
        <PredictStage key={stage.id} mission={mission} stage={stage} progress={mp?.stages[stage.id]} onDone={next} />
      ) : (
        <SqlEditStage
          key={stage.id}
          mission={mission}
          stage={stage}
          progress={mp?.stages[stage.id]}
          onContinue={() => {
            next();
            if (stageIndex === mission.stages.length - 1) {
              const idx = MISSIONS.findIndex((m) => m.id === mission.id);
              completeMission(mission.id, mission.reward.partId, MISSIONS[idx + 1]?.id ?? null);
            }
          }}
        />
      )}
    </main>
  );
}

function CompleteView({ mission, save }: { mission: Mission; save: Save }) {
  const last = mission.stages[mission.stages.length - 1];
  const transfer = save.missions[mission.id]?.stages[last.id];
  const independent = !!transfer?.independent;
  const nextStub = UPCOMING.find((u) => u.number === mission.number + 1);
  return (
    <section className="complete" aria-labelledby="complete-title">
      <DotPortrait mood="proud" size={120} dish />
      <h2 id="complete-title" tabIndex={-1}>Mission {mission.number} complete: {mission.title}</h2>
      <p className={`badge ${independent ? "badge-solo" : "badge-help"}`}>
        {independent ? "★ Solved the fresh order on your own" : "Solved the fresh order with hints"}
      </p>
      <div className="reward">
        <h3>You earned a part: {mission.reward.name}</h3>
        <p>{mission.reward.description}</p>
      </div>
      <div className="demonstrates">
        <h3>What this shows</h3>
        <p>{independent ? mission.demonstrates.independent : mission.demonstrates.assisted}</p>
      </div>
      {nextStub && (
        <div className="tomorrow">
          <h3>Coming up: Mission {nextStub.number}, {nextStub.title}</h3>
          <p>{nextStub.blurb} <span className="muted">(Being built after your playtest.)</span></p>
        </div>
      )}
      <a className="btn btn-primary btn-big" href="#/map">Back to the camp map</a>
    </section>
  );
}

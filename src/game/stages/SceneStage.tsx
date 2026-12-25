"use client";
import type { Stage } from "@/content/types";
import { planDeliveries } from "@/engine/grading/delivery";
import { CampScene } from "../CampScene";
import { DotPortrait } from "../Dot";
import { RowsTable } from "../RowsTable";
import { usePlayback } from "../usePlayback";

type SceneStageDef = Extract<Stage, { kind: "scene" }>;

/** Opens on the mishap: Dot's first stop from the broken query, nothing more. */
export function SceneStage({ stage, onDone }: { stage: SceneStageDef; onDone: () => void }) {
  const rows = stage.dataset.tables[0].rows;
  const firstWrong = rows.find((r) => r.meal === "lunch")!;
  const plan = planDeliveries([firstWrong], [], rows, stage.task);
  const { index } = usePlayback(1, "scene", 700);

  return (
    <div className="stage stage-scene">
      <div className="col-visual">
        <CampScene
          label="Camp map. Dot has rolled to Birch cabin with a lunch tray."
          state={{ stops: plan.stops, index, missed: [], showMissed: false, caption: index >= 0 ? "Theo, Birch cabin: “I already ate!”" : "Dot leaves the kitchen…" }}
        />
      </div>
      <div className="col-work">
        <div className="story">
          <DotPortrait mood="worried" />
          <div>
            <h2>{stage.title}</h2>
            {stage.body.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </div>
        <RowsTable caption={stage.dataset.label} columns={stage.dataset.tables[0].columns.map((c) => c.name)} rows={rows} />
        <button type="button" className="btn btn-primary btn-big" onClick={onDone} autoFocus>
          {stage.cta} →
        </button>
      </div>
    </div>
  );
}

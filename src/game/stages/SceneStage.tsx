"use client";
import type { Exhibit, Stage } from "@/content/types";
import { planDeliveries } from "@/engine/grading/delivery";
import { CampScene } from "../CampScene";
import { DotPortrait } from "../Dot";
import { ChatView, CodeBlock, DocsView } from "../Exhibits";
import { RowsTable } from "../RowsTable";
import type { StageCtx } from "../stageCtx";
import { usePlayback } from "../usePlayback";

type SceneStageDef = Extract<Stage, { kind: "scene" }>;

/** Opens a mission on the mishap: the story, plus one exhibit that shows it going wrong. */
export function SceneStage({ stage, ctx }: { stage: SceneStageDef; ctx: StageCtx }) {
  const ex = stage.exhibit;
  return (
    <div className="stage stage-scene">
      <div className="col-visual">
        {ex.type === "delivery" ? <DeliveryMishap ex={ex} /> : <ExhibitView ex={ex} />}
      </div>
      <div className="col-work">
        <div className="story">
          <DotPortrait mood={stage.mood ?? "worried"} bot={ctx.bot} />
          <div>
            <h2>{stage.title}</h2>
            {stage.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          </div>
        </div>
        {ex.type === "delivery" && (
          <RowsTable caption={ex.dataset.label} columns={ex.dataset.tables[0].columns.map((c) => c.name)} rows={ex.dataset.tables[0].rows} />
        )}
        <button type="button" className="btn btn-primary btn-big" onClick={ctx.onContinue} autoFocus>
          {stage.cta} →
        </button>
      </div>
    </div>
  );
}

function ExhibitView({ ex }: { ex: Exclude<Exhibit, { type: "delivery" }> }) {
  if (ex.type === "table") {
    return ex.dataset.tables.map((t) => (
      <RowsTable key={t.name} caption={`${ex.dataset.label} (table: ${t.name})`} columns={t.columns.map((c) => c.name)} rows={t.rows} />
    ));
  }
  if (ex.type === "code") return <CodeBlock code={ex.code} caption={ex.caption} />;
  if (ex.type === "chat") return <ChatView lines={ex.lines} />;
  return <DocsView docs={ex.docs} />;
}

function DeliveryMishap({ ex }: { ex: Extract<Exhibit, { type: "delivery" }> }) {
  const rows = ex.dataset.tables[0].rows;
  const first = rows.find((r) => r.id === ex.firstStopId) ?? rows[0];
  const plan = ex.explain.kind === "delivery" ? planDeliveries([first], [], rows, ex.explain) : null;
  const { index } = usePlayback(1, "scene", 700);
  if (!plan) return null;
  return (
    <CampScene
      label={`Camp map. Dot has rolled to ${String(first.cabin)} cabin with a tray.`}
      state={{ stops: plan.stops, index, missed: [], showMissed: false, caption: index >= 0 ? ex.caption : "Dot leaves the kitchen…" }}
    />
  );
}

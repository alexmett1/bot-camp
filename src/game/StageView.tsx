"use client";
import type { Stage } from "@/content/types";
import type { StageCtx } from "./stageCtx";
import { EvidenceStage } from "./stages/EvidenceStage";
import { LabelStage } from "./stages/LabelStage";
import { PredictStage } from "./stages/PredictStage";
import { PyFixStage } from "./stages/PyFixStage";
import { PyPredictStage } from "./stages/PyPredictStage";
import { PyTestStage } from "./stages/PyTestStage";
import { RetrievalStage } from "./stages/RetrievalStage";
import { RubricStage } from "./stages/RubricStage";
import { SceneStage } from "./stages/SceneStage";
import { SqlEditStage } from "./stages/SqlEditStage";

export const STEP_NAMES: Record<Stage["kind"], string> = {
  scene: "Mishap",
  "sql-predict": "Predict",
  "sql-edit": "Fix",
  "py-predict": "Predict",
  "py-fix": "Fix",
  "py-test": "Test",
  evidence: "Judge",
  retrieval: "Search",
  label: "Label",
  rubric: "Score",
};

export const stepName = (s: Stage) => (s.fresh ? "Fresh case" : STEP_NAMES[s.kind]);

export function StageView({ stage, ctx }: { stage: Stage; ctx: StageCtx }) {
  switch (stage.kind) {
    case "scene": return <SceneStage stage={stage} ctx={ctx} />;
    case "sql-predict": return <PredictStage stage={stage} ctx={ctx} />;
    case "sql-edit": return <SqlEditStage stage={stage} ctx={ctx} />;
    case "py-predict": return <PyPredictStage stage={stage} ctx={ctx} />;
    case "py-fix": return <PyFixStage stage={stage} ctx={ctx} />;
    case "py-test": return <PyTestStage stage={stage} ctx={ctx} />;
    case "evidence": return <EvidenceStage stage={stage} ctx={ctx} />;
    case "retrieval": return <RetrievalStage stage={stage} ctx={ctx} />;
    case "label": return <LabelStage stage={stage} ctx={ctx} />;
    case "rubric": return <RubricStage stage={stage} ctx={ctx} />;
  }
}

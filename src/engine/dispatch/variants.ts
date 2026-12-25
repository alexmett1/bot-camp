import type { Stage } from "@/content/types";
import { rng } from "../rng";

/**
 * Turns a mission stage into today's practice version. Generated stages get
 * a brand-new visible sheet/case (the original moves into the hidden set);
 * fixed judgement cases are reshuffled. Fragments are removed: no scaffolding
 * in practice.
 */
export function variantStage(stage: Stage, seed: number): Stage {
  const r = rng(seed);
  switch (stage.kind) {
    case "sql-edit": {
      const t = stage.task;
      return { ...stage, fresh: true, task: { ...t, visible: t.fresh(seed), hidden: [t.visible, ...t.hidden], fragments: [] } };
    }
    case "py-fix": {
      const t = stage.task;
      return { ...stage, fresh: true, task: { ...t, visibleCases: t.fresh(seed), hidden: [...t.visibleCases, ...t.hidden] } };
    }
    case "py-predict":
      return { ...stage, fresh: true };
    case "evidence":
      return { ...stage, task: { ...stage.task, options: r.shuffle(stage.task.options), docs: r.shuffle(stage.task.docs) } };
    case "label":
      return { ...stage, task: { ...stage.task, items: r.shuffle(stage.task.items) } };
    case "retrieval":
      return { ...stage, task: { ...stage.task, corpus: r.shuffle(stage.task.corpus) } };
    case "rubric":
      return { ...stage, task: { ...stage.task, decision: { ...stage.task.decision, options: r.shuffle(stage.task.decision.options) } } };
    default:
      return stage;
  }
}

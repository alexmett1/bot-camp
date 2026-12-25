import type { SolveEvent } from "./store";

export interface Mastery {
  /** Distinct days with an independent solve on unfamiliar input. */
  independentDays: number;
  independentSolves: number;
  assistedSolves: number;
  level: 0 | 1 | 2 | 3;
  label: string;
}

const LABELS = ["Not started", "Learning", "Independent", "Mastered"];
export const MASTERY_DAYS = 3;

/**
 * Mastery counts only independent solves on unfamiliar inputs, spread across
 * different days. Hinted solves are tracked, but never count toward it.
 */
export function masteryFor(skill: string, solves: SolveEvent[]): Mastery {
  const mine = solves.filter((s) => s.skill === skill);
  const indep = mine.filter((s) => s.independent && s.fresh);
  const independentDays = new Set(indep.map((s) => s.day)).size;
  const level: Mastery["level"] = independentDays >= MASTERY_DAYS ? 3 : independentDays >= 1 ? 2 : mine.length ? 1 : 0;
  return {
    independentDays,
    independentSolves: indep.length,
    assistedSolves: mine.filter((s) => !s.independent).length,
    level,
    label: LABELS[level],
  };
}

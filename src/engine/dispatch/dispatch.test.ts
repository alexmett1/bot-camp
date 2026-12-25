import { describe, expect, it } from "vitest";
import { MISSIONS } from "@/content/missions";
import type { PyFixTask, SqlTask, Stage } from "@/content/types";
import { gradePyFix } from "../grading/python";
import { dispatchSql } from "../grading/sqlTask";
import { masteryFor } from "../progress/mastery";
import { freshSave, type Save, type SolveEvent } from "../progress/store";
import { nodePy } from "../python/nodePy.test-helper";
import { nodeExecutor } from "../sql/nodeExecutor.test-helper";
import { addDays, daysBetween, isGenerated, planDispatch } from "./plan";
import { variantStage } from "./variants";

function playedSave(done: number, extra: Partial<Save> = {}): Save {
  const s = freshSave();
  s.createdAt = 1_780_000_000_000;
  for (const m of MISSIONS.slice(0, done)) {
    s.missions[m.id] = { stageIndex: m.stages.length, completed: true, stages: {} };
    for (const st of m.stages) s.missions[m.id].stages[st.id] = { attempts: 1, hintsOpened: 0, solved: true, independent: true };
    s.solves.push({ missionId: m.id, stageId: m.stages[m.stages.length - 1].id, skill: m.skill, day: "2026-12-01", independent: true, fresh: true, at: 0 });
  }
  return { ...s, ...extra };
}

describe("planDispatch", () => {
  it("gives a brand-new player a single warm-up from Mission 1", () => {
    const items = planDispatch(freshSave(), MISSIONS, "2026-12-25");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ missionId: "lunch-rush", reason: "warmup" });
  });

  it("is identical for the same day and save (stable across reloads)", () => {
    const s = playedSave(4);
    expect(planDispatch(s, MISSIONS, "2026-12-25")).toEqual(planDispatch(structuredClone(s), MISSIONS, "2026-12-25"));
  });

  it("picks three distinct items with a struggled skill first", () => {
    const s = playedSave(6);
    s.missions["cabin-roll-call"].stages.fix = { attempts: 5, hintsOpened: 3, solved: true, independent: false };
    const items = planDispatch(s, MISSIONS, "2026-12-25");
    expect(items).toHaveLength(3);
    expect(new Set(items.map((i) => `${i.missionId}/${i.stageId}`)).size).toBe(3);
    expect(items[0]).toMatchObject({ reason: "struggled", missionId: "cabin-roll-call" });
    expect(items.some((i) => i.generated)).toBe(true);
  });

  it("changes from day to day", () => {
    const s = playedSave(8);
    const days = ["2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28"].map((d) => JSON.stringify(planDispatch(s, MISSIONS, d)));
    expect(new Set(days).size).toBeGreaterThan(1);
  });

  it("only uses completed missions", () => {
    const s = playedSave(3);
    for (const d of ["2026-12-25", "2027-01-02", "2027-02-09"]) {
      for (const i of planDispatch(s, MISSIONS, d)) expect(MISSIONS.slice(0, 3).map((m) => m.id)).toContain(i.missionId);
    }
  });

  it("date helpers cross month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-25", "2027-01-01")).toBe(7);
  });
});

describe("practice variants stay gradeable and hardcode-proof", () => {
  const gen: { m: string; s: Stage }[] = MISSIONS.flatMap((m) => m.stages.filter(isGenerated).map((s) => ({ m: m.id, s })));
  for (const { m, s } of gen.filter((x) => x.s.kind === "sql-edit")) {
    it(`${m}/${s.id}: new visible sheet, reference passes, starter fails`, async () => {
      const v = variantStage(s, 4242) as Extract<Stage, { kind: "sql-edit" }>;
      const t: SqlTask = v.task;
      expect(t.fragments).toEqual([]);
      expect(t.visible.label).not.toBe((s as typeof v).task.visible.label);
      expect((await dispatchSql(nodeExecutor, t, t.referenceQuery, 99)).pass).toBe(true);
      expect((await dispatchSql(nodeExecutor, t, t.starterQuery, 99)).pass).toBe(false);
    });
  }
  for (const { m, s } of gen.filter((x) => x.s.kind === "py-fix")) {
    it(`${m}/${s.id}: reference passes, starter fails`, async () => {
      const t: PyFixTask = (variantStage(s, 4242) as Extract<Stage, { kind: "py-fix" }>).task;
      expect((await gradePyFix(nodePy, t, t.referenceCode, 7)).pass).toBe(true);
      expect((await gradePyFix(nodePy, t, t.starterCode, 7)).pass).toBe(false);
    });
  }
});

describe("mastery", () => {
  const ev = (day: string, independent: boolean, fresh = true): SolveEvent => ({ missionId: "x", stageId: "y", skill: "sql-filter", day, independent, fresh, at: 0 });
  it("needs independent fresh solves on three different days", () => {
    expect(masteryFor("sql-filter", [ev("2026-12-01", true), ev("2026-12-01", true), ev("2026-12-02", true)]).level).toBe(2);
    expect(masteryFor("sql-filter", [ev("2026-12-01", true), ev("2026-12-02", true), ev("2026-12-03", true)]).level).toBe(3);
  });
  it("never counts hinted or familiar-input solves", () => {
    const m = masteryFor("sql-filter", [ev("2026-12-01", false), ev("2026-12-02", false), ev("2026-12-03", true, false)]);
    expect(m).toMatchObject({ independentDays: 0, assistedSolves: 2, level: 1 });
  });
});

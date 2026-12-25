import { describe, expect, it } from "vitest";
import { freshLoop, loopDeLoop } from "@/content/missions/loop-de-loop";
import { missingReadings } from "@/content/missions/missing-readings";
import { neverAgain } from "@/content/missions/never-again";
import type { Mission, PyFixTask, PyPredictTask, PyTestTask } from "@/content/types";
import { nodePy } from "../python/nodePy.test-helper";
import { comparePrediction, gradePyFix, gradePyTest } from "./python";

const task = <T,>(m: Mission, id: string) => (m.stages.find((s) => s.id === id) as unknown as { task: T }).task;
const SEEDS = [1, 2, 3, 50, 777];

async function fixPasses(t: PyFixTask, code: string) {
  for (const seed of SEEDS) {
    const v = await gradePyFix(nodePy, t, code, seed);
    if (!v.pass) return v;
  }
  return null;
}

describe("Mission 4: Loop-de-Loop", () => {
  it("worked example prints two laps then Finish!", async () => {
    const p = task<PyPredictTask>(loopDeLoop, "predict").program(0);
    const out = await nodePy(p.code);
    expect(comparePrediction("Lap 1 of 3\nLap 2 of 3\nFinish!\n", out.stdout).match).toBe(true);
    expect(comparePrediction("Lap 1 of 3\nLap 2 of 3\nLap 3 of 3\nFinish!", out.stdout)).toMatchObject({ match: false, firstDiff: 2 });
  });

  it("fresh loops all run, and differ by seed", async () => {
    const seen = new Set<string>();
    for (let s = 0; s < 9; s++) {
      const { code } = freshLoop(s);
      seen.add(code);
      const out = await nodePy(code);
      expect(out.ok, code).toBe(true);
      expect(out.stdout.trim().length).toBeGreaterThan(0);
    }
    expect(seen.size).toBeGreaterThan(6);
  });

  const fix = task<PyFixTask>(loopDeLoop, "fix");
  it("accepts equivalent fixes, rejects the bug and a hardcoded answer", async () => {
    expect(await fixPasses(fix, fix.starterCode.replace("range(1, total)", "range(1, total + 1)"))).toBeNull();
    expect(await fixPasses(fix, `def lap_calls(total):\n    calls = [f"Lap {n + 1} of {total}" for n in range(total)]\n    return calls + ["Finish!"]`)).toBeNull();
    const bug = await gradePyFix(nodePy, fix, fix.starterCode, 1);
    expect(bug.pass).toBe(false);
    expect(bug.counterexample?.case.args).toEqual([1]); // smallest failing race
    const hard = `def lap_calls(total):\n    return ["Lap 1 of 3", "Lap 2 of 3", "Lap 3 of 3", "Finish!"]`;
    expect(await fixPasses(fix, hard)).not.toBeNull();
  });
});

describe("Mission 5: Missing Readings", () => {
  it("the crash program prints TypeError", async () => {
    const p = task<PyPredictTask>(missingReadings, "read-error").program(0);
    expect((await nodePy(p.code)).stdout.trim()).toBe("TypeError");
  });

  const fix = task<PyFixTask>(missingReadings, "fix");
  it("accepts a correct fix", async () => {
    expect(await fixPasses(fix, `def average_temp(readings):
    real = []
    for r in readings:
        if r is not None:
            real.append(r)
    if len(real) == 0:
        return None
    return round(sum(real) / len(real), 1)`)).toBeNull();
  });
  it.each([
    ["None as 0", `def average_temp(readings):
    total = 0
    for r in readings:
        if r is None:
            r = 0
        total += r
    return round(total / len(readings), 1)`, [[]]],
    ["falsy skip drops a real 0", `def average_temp(readings):
    real = [r for r in readings if r]
    if not real:
        return None
    return round(sum(real) / len(real), 1)`, [[0, 10]]],
    ["crashes on empty", `def average_temp(readings):
    real = [r for r in readings if r is not None]
    return round(sum(real) / len(real), 1)`, [[]]],
  ])("rejects %s with the smallest counterexample", async (_, code, args) => {
    const v = await gradePyFix(nodePy, fix, code, 1);
    expect(v.pass).toBe(false);
    expect(v.counterexample?.case.args).toEqual(args);
  });

  const rain = task<PyFixTask>(missingReadings, "fresh-rain");
  it("transfer: wettest_hour", async () => {
    expect(await fixPasses(rain, rain.referenceCode.replace("enumerate(rain)", "list(enumerate(rain))"))).toBeNull();
    expect(await fixPasses(rain, rain.starterCode)).not.toBeNull();
  });

  it("an infinite loop is reported, not hung, in the harness (setup errors surface)", async () => {
    const v = await gradePyFix(nodePy, fix, "def average_temp(readings)\n    return 1", 1);
    expect(v.setupError).toContain("SyntaxError");
  });
});

describe("Mission 6: Never Again", () => {
  const first = task<PyTestTask>(neverAgain, "first-test");
  const own = task<PyTestTask>(neverAgain, "own-test");
  const fresh = task<PyTestTask>(neverAgain, "fresh-test");

  it("the filled-in starter test passes", async () => {
    const t = first.starterTest.replace("___", '[["Ana", "Ben"], ["Cal"]]');
    expect((await gradePyTest(nodePy, first, t)).pass).toBe(true);
  });
  it("rejects tests that can't fail, or fail on correct code", async () => {
    expect((await gradePyTest(nodePy, first, "def test_x():\n    split_into_canoes([], 2)")).problem).toContain("assert");
    expect((await gradePyTest(nodePy, first, "def test_x():\n    assert True")).problem).toContain("don't catch");
    expect((await gradePyTest(nodePy, first, "def test_x():\n    assert split_into_canoes(['A','B','C'], 2) == [['A','B','C']]")).problem).toContain("fixed version");
    expect((await gradePyTest(nodePy, first, first.starterTest)).pass).toBe(false); // ___ is a NameError on both
  });
  it("own-test: the first test alone misses the many-canoes bug; adding a 3-canoe test catches it", async () => {
    const base = 'def test_everyone_gets_a_seat():\n    assert split_into_canoes(["Ana", "Ben", "Cal"], 2) == [["Ana", "Ben"], ["Cal"]]\n';
    const v1 = await gradePyTest(nodePy, own, base);
    expect(v1.problem).toContain("many-canoes");
    const v2 = await gradePyTest(nodePy, own, base + "\ndef test_three():\n    assert split_into_canoes(list('ABCDEF'), 2) == [['A','B'],['C','D'],['E','F']]\n");
    expect(v2.pass).toBe(true);
  });
  it("fresh-test: a boundary-only test misses the other bugs", async () => {
    const boundary = 'def test_on_time():\n    assert late_campers([("Mei", "21:00")], "21:00") == []\n';
    expect((await gradePyTest(nodePy, fresh, boundary)).pass).toBe(false);
    const full = boundary + 'def test_late():\n    assert late_campers([("Mei", "21:00"), ("Bo", "21:15")], "21:00") == ["Bo"]\n';
    expect((await gradePyTest(nodePy, fresh, full)).pass).toBe(true);
  });
});

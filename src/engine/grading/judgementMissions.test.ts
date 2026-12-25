import { describe, expect, it } from "vitest";
import { MISSIONS } from "@/content/missions";
import { bearBooks, LIBRARY } from "@/content/missions/bear-books";
import { helpDesk } from "@/content/missions/help-desk";
import type { EvidenceTask, LabelTask, Mission, PyFixTask, RetrievalTask, RubricTask, SqlTask } from "@/content/types";
import { nodePy } from "../python/nodePy.test-helper";
import { nodeExecutor } from "../sql/nodeExecutor.test-helper";
import { gradeEvidence, gradeLabels, gradeRetrieval, gradeRubric, retrieve, rubricKey } from "./judgement";
import { gradePyFix } from "./python";
import { dispatchSql } from "./sqlTask";

const task = <T,>(m: Mission, id: string) => (m.stages.find((s) => s.id === id) as unknown as { task: T }).task;
const stagesOf = <K extends string>(kind: K) =>
  MISSIONS.flatMap((m) => m.stages.filter((s) => s.kind === kind).map((s) => ({ m, s: s as unknown as { id: string; task: unknown } })));

describe("all missions: structure", () => {
  it("has 12 missions numbered 1..12 with unique ids and unique stage ids", () => {
    expect(MISSIONS.map((m) => m.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(12);
    for (const m of MISSIONS) expect(new Set(m.stages.map((s) => s.id)).size).toBe(m.stages.length);
  });
  it("every mission ends on a fresh transfer stage and opens with a scene", () => {
    for (const m of MISSIONS) {
      expect(m.stages[0].kind, m.id).toBe("scene");
      expect(m.stages[m.stages.length - 1].fresh, m.id).toBe(true);
    }
  });
});

describe("evidence stages", () => {
  const all = stagesOf("evidence");
  it("exist", () => expect(all.length).toBeGreaterThanOrEqual(6));
  for (const { m, s } of all) {
    const t = s.task as EvidenceTask;
    it(`${m.id}/${s.id}: key passes, every wrong option fails, citations exist`, () => {
      const passageIds = new Set(t.docs.flatMap((d) => d.passages.map((p) => p.id)));
      for (const c of t.citations) expect(passageIds.has(c), c).toBe(true);
      expect(gradeEvidence(t, t.answer, t.citations).pass).toBe(true);
      for (const o of t.options) if (o.id !== t.answer) {
        expect(gradeEvidence(t, o.id, t.citations).pass).toBe(false);
        expect(t.whyNot[o.id], `${o.id} needs a whyNot`).toBeTruthy();
      }
      if (t.citations.length) {
        expect(gradeEvidence(t, t.answer, []).pass).toBe(false);
        const stray = [...passageIds].find((p) => !t.citations.includes(p));
        if (stray) expect(gradeEvidence(t, t.answer, [t.citations[0], stray]).pass).toBe(false);
      }
    });
  }
  it("at least one evidence case is 'not enough evidence' with no citations", () => {
    expect(all.some(({ s }) => (s.task as EvidenceTask).citations.length === 0)).toBe(true);
  });
});

describe("label stages", () => {
  for (const { m, s } of stagesOf("label")) {
    const t = s.task as LabelTask;
    it(`${m.id}/${s.id}: key passes; one-label-for-all fails; citations required`, () => {
      const key = Object.fromEntries(t.items.map((i) => [i.id, i.label]));
      const cites = Object.fromEntries(t.items.map((i) => [i.id, i.cite ?? []]));
      expect(gradeLabels(t, key, cites).pass).toBe(true);
      for (const l of t.labels) {
        expect(gradeLabels(t, Object.fromEntries(t.items.map((i) => [i.id, l.id])), cites).pass).toBe(false);
      }
      if (t.requireCitation && t.items.some((i) => i.cite?.length)) {
        expect(gradeLabels(t, key, {}).pass).toBe(false);
        const ids = new Set((t.sources ?? []).map((x) => x.id));
        for (const i of t.items) for (const c of i.cite ?? []) expect(ids.has(c), c).toBe(true);
      }
    });
  }
});

describe("Mission 9: retrieval", () => {
  it("Paige's top 5 for 'bear' are exactly the passages shown to inspect", () => {
    const top5 = retrieve(LIBRARY, "bear").slice(0, 5).map((r) => r.id);
    const inspect = task<LabelTask>(bearBooks, "inspect").items.map((i) => i.id);
    expect(new Set(top5)).toEqual(new Set(inspect));
  });
  const search = task<RetrievalTask>(bearBooks, "search");
  const storm = task<RetrievalTask>(bearBooks, "storm");
  it("the starter queries fail", () => {
    expect(gradeRetrieval(search, search.starterQuery).pass).toBe(false);
    expect(gradeRetrieval(storm, storm.starterQuery).pass).toBe(false);
    expect(gradeRetrieval(storm, storm.question).pass).toBe(false);
  });
  it.each(["store food", "food storage lockers", "where to keep snacks and food safely", "storing food"])("search: %s passes", (q) => {
    expect(gradeRetrieval(search, q).pass).toBe(true);
  });
  it.each(["storm shelter", "lightning storm shore", "thunderstorm get off the water"])("storm: %s passes", (q) => {
    expect(gradeRetrieval(storm, q).pass).toBe(true);
  });
});

describe("rubric stages", () => {
  for (const { m, s } of stagesOf("rubric")) {
    const t = s.task as RubricTask;
    const key: Record<string, 0 | 1> = {};
    for (const ex of t.examples) for (const o of ex.outputs) for (const c of t.rubric) key[rubricKey(ex.id, o.bot, c.id)] = o.scores[c.id];
    it(`${m.id}/${s.id}: key passes, one slip passes, two slips fail, partial fails`, () => {
      expect(gradeRubric(t, key).pass).toBe(true);
      const ks = Object.keys(key);
      const flip = (n: number) => Object.fromEntries(ks.map((k, i) => [k, i < n ? ((1 - key[k]) as 0 | 1) : key[k]]));
      expect(gradeRubric(t, flip(1)).pass).toBe(true);
      expect(gradeRubric(t, flip(2)).pass).toBe(false);
      expect(gradeRubric(t, Object.fromEntries(ks.slice(1).map((k) => [k, key[k]]))).pass).toBe(false);
      expect(gradeRubric(t, Object.fromEntries(ks.map((k) => [k, 1 as const]))).pass).toBe(false);
      expect(t.decision.options.some((o) => o.id === t.decision.answer)).toBe(true);
    });
  }
});

describe("Mission 12: capstone", () => {
  const tickets = task<SqlTask>(helpDesk, "tickets");
  const fix = task<PyFixTask>(helpDesk, "fix");
  const SEEDS = [1, 2, 3, 50, 777];

  it.each([
    "SELECT source_doc, COUNT(*) AS downs FROM tickets WHERE rating = 'down' GROUP BY source_doc",
    "select source_doc, sum(case when rating='down' then 1 else 0 end) as downs from tickets group by source_doc having downs > 0",
    "SELECT source_doc, COUNT(id) AS downs FROM tickets WHERE rating = 'down' GROUP BY 1 ORDER BY downs DESC",
  ])("equivalent ticket query passes on every sheet: %s", async (q) => {
    for (const seed of SEEDS) expect((await dispatchSql(nodeExecutor, tickets, q, seed)).pass).toBe(true);
  });

  it("the starter, a missing filter and a hardcoded answer fail", async () => {
    expect((await dispatchSql(nodeExecutor, tickets, tickets.starterQuery, 1)).pass).toBe(false);
    expect((await dispatchSql(nodeExecutor, tickets, "SELECT source_doc, COUNT(*) AS downs FROM tickets GROUP BY source_doc", 1)).pass).toBe(false);
    const hard = "SELECT 'handbook-2025' AS source_doc, 4 AS downs UNION ALL SELECT 'activity-guide', 1";
    const results = await Promise.all(SEEDS.map((s) => dispatchSql(nodeExecutor, tickets, hard, s)));
    expect(results.some((r) => r.pass)).toBe(false);
  });

  it("pick_source: reference passes, buggy fails with a small counterexample", async () => {
    for (const seed of SEEDS) expect((await gradePyFix(nodePy, fix, fix.referenceCode, seed)).pass).toBe(true);
    const bad = await gradePyFix(nodePy, fix, fix.starterCode, 1);
    expect(bad.pass).toBe(false);
    expect(bad.counterexample).not.toBeNull();
  });

  it("pick_source: an equivalent max() solution passes; a hardcoded one fails", async () => {
    const alt = `def pick_source(docs, topic):
    matches = [d for d in docs if d["topic"] == topic]
    if not matches:
        return None
    newest = max(d["date"] for d in matches)
    return next(d["id"] for d in matches if d["date"] == newest)`;
    for (const seed of SEEDS) expect((await gradePyFix(nodePy, fix, alt, seed)).pass).toBe(true);
    const hard = `def pick_source(docs, topic):
    return "dining-update-2026"`;
    expect((await gradePyFix(nodePy, fix, hard, 1)).pass).toBe(false);
  });
});

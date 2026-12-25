import { describe, expect, it } from "vitest";
import { lunchRush } from "@/content/missions/lunch-rush";
import { freshOrders } from "@/content/fixtures/orders";
import type { SqlTask } from "@/content/types";
import { nodeExecutor } from "../sql/nodeExecutor.test-helper";
import { dispatchSql, previewSql } from "./sqlTask";

const task = (id: string) => {
  const s = lunchRush.stages.find((st) => st.id === id)!;
  return (s as { task: SqlTask }).task;
};
const fix = task("fix");
const snack = task("snack-run");

const SEEDS = [1, 2, 3, 42, 999, 123456];

async function passesAll(t: SqlTask, q: string) {
  for (const seed of SEEDS) {
    const v = await dispatchSql(nodeExecutor, t, q, seed);
    if (!v.pass) return v;
  }
  return null;
}

describe("Lunch Rush: equivalent correct fixes pass", () => {
  it.each([
    "SELECT * FROM orders WHERE meal = 'lunch' AND status = 'pending';",
    "select id, cabin from orders where status='pending' and meal='lunch'",
    "SELECT cabin, camper, id FROM orders WHERE meal IN ('lunch') AND NOT status <> 'pending' ORDER BY cabin",
    "SELECT * FROM orders WHERE (meal = 'lunch') AND (status = ‘pending’)", // iOS smart quotes
    "SELECT * FROM orders WHERE meal = 'lunch' AND status = 'pending' AND status NOT IN ('delivered','cancelled')",
  ])("%s", async (q) => {
    expect(await passesAll(fix, q)).toBeNull();
  });
});

describe("Lunch Rush: wrong answers fail with a specific row", () => {
  it("broken query fails on the visible sheet with a wrong delivery (Theo already ate)", async () => {
    const v = await dispatchSql(nodeExecutor, fix, fix.starterQuery, 1);
    expect(v.pass).toBe(false);
    expect(v.problem).toMatchObject({ kind: "wrong", datasetIndex: 0 });
    if (v.problem && "row" in v.problem) expect(v.problem.row.camper).toBe("Theo");
  });

  it.each([
    ["hardcoded cabin", "SELECT * FROM orders WHERE cabin = 'Maple'"],
    ["hardcoded ids", "SELECT * FROM orders WHERE id IN (2, 5)"],
    ["hardcoded campers", "SELECT * FROM orders WHERE camper = 'Juniper' OR camper = 'Wren'"],
    ["lunch AND cabin", "SELECT * FROM orders WHERE meal = 'lunch' AND cabin = 'Maple'"],
  ])("%s passes Monday but fails a sheet it hasn't seen, on a missed row", async (_, q) => {
    const preview = await previewSql(nodeExecutor, fix, q);
    expect(preview.plan?.clean).toBe(true); // looks right on the visible sheet
    const v = await dispatchSql(nodeExecutor, fix, q, 7);
    expect(v.pass).toBe(false);
    expect(v.problem?.datasetIndex).toBeGreaterThan(0);
    expect(v.problem?.kind).toBe("missed");
  });

  it.each([
    ["OR instead of AND", "SELECT * FROM orders WHERE meal = 'lunch' OR status = 'pending'"],
    ["status only", "SELECT * FROM orders WHERE status = 'pending'"],
    ["not delivered", "SELECT * FROM orders WHERE meal = 'lunch' AND status <> 'delivered'"],
    ["duplicate rows via self-join", "SELECT o.* FROM orders o, orders p WHERE o.meal='lunch' AND o.status='pending' AND p.id <= 2"],
  ])("%s fails", async (_, q) => {
    expect(await passesAll(fix, q)).not.toBeNull();
  });

  it("pending-but-not-snack fails because hidden sheets contain a pending breakfast", async () => {
    const q = "SELECT * FROM orders WHERE status = 'pending' AND meal <> 'snack'";
    const preview = await previewSql(nodeExecutor, fix, q);
    expect(preview.plan?.clean).toBe(true);
    expect(await passesAll(fix, q)).not.toBeNull();
  });

  it("faking the cabin column can't trick the grader: Dot goes where the row says", async () => {
    const q = "SELECT id, 'Maple' AS cabin FROM orders WHERE meal='lunch' AND status='pending'";
    const v = await passesAll(fix, q);
    expect(v).not.toBeNull();
  });

  it("missing required columns is explained, not crashed", async () => {
    const v = await dispatchSql(nodeExecutor, fix, "SELECT camper FROM orders WHERE meal='lunch' AND status='pending'", 1);
    expect(v.problem?.kind).toBe("columns");
  });

  it("writes and multiple statements are rejected", async () => {
    for (const q of ["DELETE FROM orders", "SELECT 1; SELECT 2", "UPDATE orders SET status='pending'"]) {
      const v = await dispatchSql(nodeExecutor, fix, q, 1);
      expect(v.pass).toBe(false);
      expect(v.problem?.kind).toBe("error");
    }
  });
});

describe("Snack run transfer", () => {
  it("correct snack query passes; lunch query does not", async () => {
    expect(await passesAll(snack, "SELECT * FROM orders WHERE status = 'pending' AND meal = 'snack'")).toBeNull();
    expect(await passesAll(snack, "SELECT * FROM orders WHERE meal = 'lunch' AND status = 'pending'")).not.toBeNull();
  });
  it("hardcoded cabins from Wednesday fail", async () => {
    const q = "SELECT * FROM orders WHERE cabin IN ('Pine','Willow') AND meal='snack'";
    const preview = await previewSql(nodeExecutor, snack, q);
    expect(preview.plan?.clean).toBe(true);
    expect(await passesAll(snack, q)).not.toBeNull();
  });
});

describe("fresh sheet generator", () => {
  it("is deterministic per seed and always contains every trap", () => {
    expect(freshOrders(5, "lunch")).toEqual(freshOrders(5, "lunch"));
    for (let s = 0; s < 300; s++) {
      const rows = freshOrders(s, "lunch").tables[0].rows;
      const want = rows.filter((r) => r.meal === "lunch" && r.status === "pending");
      expect(new Set(want.map((r) => r.cabin)).size).toBeGreaterThanOrEqual(2);
      expect(rows.some((r) => r.meal === "lunch" && r.status === "delivered")).toBe(true);
      expect(rows.some((r) => r.meal === "lunch" && r.status === "cancelled")).toBe(true);
      expect(rows.filter((r) => r.meal !== "lunch" && r.status === "pending").length).toBe(2);
    }
  });
});

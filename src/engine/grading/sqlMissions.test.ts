import { describe, expect, it } from "vitest";
import { cabinRollCall } from "@/content/missions/cabin-roll-call";
import { doublePancakes } from "@/content/missions/double-pancakes";
import type { Mission, SqlTask } from "@/content/types";
import { nodeExecutor } from "../sql/nodeExecutor.test-helper";
import { dispatchSql, previewSql } from "./sqlTask";

const task = (m: Mission, id: string) => (m.stages.find((s) => s.id === id) as { task: SqlTask }).task;
const SEEDS = [1, 2, 3, 77, 4242, 99999];

async function passesAll(t: SqlTask, q: string) {
  for (const seed of SEEDS) {
    const v = await dispatchSql(nodeExecutor, t, q, seed);
    if (!v.pass) return v;
  }
  return null;
}

describe("Mission 2: Cabin Roll Call", () => {
  const fix = task(cabinRollCall, "fix");
  const snack = task(cabinRollCall, "snack-run");

  it.each([
    "SELECT orders.id, campers.cabin FROM orders JOIN campers ON orders.camper_id = campers.id WHERE orders.meal='lunch' AND orders.status='pending'",
    "select o.id, c.cabin from orders o join campers c on c.id = o.camper_id where o.status = 'pending' and o.meal = 'lunch'",
    "SELECT o.id, c.cabin, c.name FROM campers c INNER JOIN orders o ON o.camper_id = c.id WHERE o.meal = 'lunch' AND o.status = 'pending' ORDER BY c.cabin",
    "SELECT id, (SELECT cabin FROM campers WHERE campers.id = orders.camper_id) AS cabin FROM orders WHERE meal='lunch' AND status='pending'",
  ])("accepts %s", async (q) => {
    expect(await passesAll(fix, q)).toBeNull();
  });

  it("the broken join sends order #2 to Birch on the visible sheet", async () => {
    const p = await previewSql(nodeExecutor, fix, fix.starterQuery);
    const stop = p.plan!.stops.find((s) => s.row.id === 2)!;
    expect(stop.destination).toBe("Birch");
    expect(stop.outcome).toBe("wrong");
    expect(stop.reason).toContain("Cedar");
  });

  it("the broken join fails on every fresh roster", async () => {
    for (const seed of SEEDS) {
      const v = await dispatchSql(nodeExecutor, fix, fix.starterQuery, seed);
      expect(v.pass).toBe(false);
    }
  });

  it("a hardcoded CASE that matches Monday fails elsewhere", async () => {
    const q = "SELECT id, CASE id WHEN 1 THEN 'Maple' WHEN 2 THEN 'Cedar' WHEN 4 THEN 'Aspen' END AS cabin FROM orders WHERE meal='lunch' AND status='pending'";
    expect((await previewSql(nodeExecutor, fix, q)).plan?.clean).toBe(true);
    expect(await passesAll(fix, q)).not.toBeNull();
  });

  it("transfer: join + filter for snacks", async () => {
    expect(await passesAll(snack, "SELECT orders.id, campers.cabin FROM orders JOIN campers ON orders.camper_id = campers.id WHERE meal = 'snack' AND status = 'pending'")).toBeNull();
    expect(await passesAll(snack, "SELECT orders.id, campers.cabin FROM orders JOIN campers ON orders.id = campers.id WHERE meal = 'snack' AND status = 'pending'")).not.toBeNull();
  });
});

describe("Mission 3: Double Pancakes", () => {
  const diagnose = task(doublePancakes, "diagnose");
  const fix = task(doublePancakes, "fix");
  const cocoa = task(doublePancakes, "cocoa");

  it("broken count reports 4 for Birch, as the predict step claims", async () => {
    const p = await previewSql(nodeExecutor, fix, fix.starterQuery);
    expect(p.outcome.ok && p.outcome.rows.find((r) => r.cabin === "Birch")?.pancakes).toBe(4);
  });

  it.each([
    "SELECT cabin, COUNT(DISTINCT camper) AS pancakes FROM signups WHERE item = 'pancakes' GROUP BY cabin",
    "SELECT cabin, COUNT(*) AS pancakes FROM (SELECT DISTINCT camper, cabin FROM signups WHERE item='pancakes') GROUP BY cabin",
    "select CABIN, count(distinct CAMPER) as PANCAKES from signups where item='pancakes' group by cabin order by 2 desc",
  ])("accepts %s", async (q) => {
    expect(await passesAll(fix, q)).toBeNull();
  });

  it.each([
    ["COUNT(*)", "SELECT cabin, COUNT(*) AS pancakes FROM signups WHERE item='pancakes' GROUP BY cabin"],
    ["no item filter", "SELECT cabin, COUNT(DISTINCT camper) AS pancakes FROM signups GROUP BY cabin"],
    ["DISTINCT on the wrong column", "SELECT cabin, COUNT(DISTINCT scanned_at) AS pancakes FROM signups WHERE item='pancakes' GROUP BY cabin"],
  ])("rejects %s", async (_, q) => {
    expect(await passesAll(fix, q)).not.toBeNull();
  });

  it("hardcoded counts that match Monday fail elsewhere", async () => {
    const q = "SELECT 'Maple' AS cabin, 2 AS pancakes UNION ALL SELECT 'Birch', 2 UNION ALL SELECT 'Cedar', 1";
    expect((await previewSql(nodeExecutor, fix, q)).diff?.clean).toBe(true);
    expect(await passesAll(fix, q)).not.toBeNull();
  });

  it("diagnose needs HAVING (or equivalent)", async () => {
    expect(await passesAll(diagnose, diagnose.starterQuery)).not.toBeNull();
    expect(await passesAll(diagnose, "SELECT camper, COUNT(*) AS times FROM signups WHERE item='pancakes' GROUP BY camper HAVING COUNT(*) > 1")).toBeNull();
    expect(await passesAll(diagnose, "SELECT * FROM (SELECT camper, COUNT(*) AS times FROM signups WHERE item='pancakes' GROUP BY camper) WHERE times >= 2")).toBeNull();
  });

  it("transfer: cocoa counts", async () => {
    expect(await passesAll(cocoa, "SELECT cabin, COUNT(DISTINCT camper) AS cocoa FROM signups WHERE item = 'cocoa' GROUP BY cabin")).toBeNull();
    expect(await passesAll(cocoa, "SELECT cabin, COUNT(*) AS cocoa FROM signups WHERE item = 'cocoa' GROUP BY cabin")).not.toBeNull();
  });
});

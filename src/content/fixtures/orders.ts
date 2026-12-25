import { rng } from "@/engine/rng";
import type { Column, Dataset, Row } from "@/engine/sql/types";

export const CABINS = ["Birch", "Maple", "Cedar", "Pine", "Aspen", "Willow"] as const;
const CAMPERS = [
  "Juniper", "Theo", "Priya", "Sam", "Wren", "Ollie", "Mei", "Asha", "Leo", "Rosa",
  "Kai", "Nia", "Finn", "Ivy", "Omar", "Lucia", "Dev", "Hana", "Bo", "Tess",
];
const MEALS = ["breakfast", "lunch", "snack"] as const;

export const ORDER_COLUMNS: Column[] = [
  { name: "id", type: "INTEGER" },
  { name: "camper", type: "TEXT" },
  { name: "cabin", type: "TEXT" },
  { name: "meal", type: "TEXT" },
  { name: "status", type: "TEXT" },
];

type O = [number, string, string, string, string];
export function ordersDataset(id: string, label: string, rows: O[]): Dataset {
  return {
    id, label,
    tables: [{
      name: "orders",
      columns: ORDER_COLUMNS,
      rows: rows.map(([i, camper, cabin, meal, status]) => ({ id: i, camper, cabin, meal, status })),
    }],
  };
}

/**
 * A fresh order sheet nobody has seen. Guarantees every trap is present:
 * pending target-meal orders in at least two cabins (so one hardcoded cabin
 * fails), a delivered and a cancelled target-meal order, and pending orders
 * for other meals. IDs start at a random offset so hardcoded IDs fail.
 */
export function freshOrders(seed: number, targetMeal: "lunch" | "snack"): Dataset {
  const r = rng(seed);
  const others = MEALS.filter((m) => m !== targetMeal);
  const cabins = r.shuffle(CABINS);
  const campers = r.shuffle(CAMPERS);
  const wantCount = r.int(2, 3);
  const spec: [string, string, string][] = [];
  for (let i = 0; i < wantCount; i++) spec.push([cabins[i], targetMeal, "pending"]);
  spec.push([r.pick(CABINS), targetMeal, "delivered"]);
  spec.push([r.pick(CABINS), targetMeal, "cancelled"]);
  spec.push([r.pick(CABINS), others[0], "pending"]);
  spec.push([r.pick(CABINS), others[1], "pending"]);
  spec.push([r.pick(CABINS), r.pick(others), "delivered"]);
  const start = r.int(100, 899);
  const rows: Row[] = r.shuffle(spec).map(([cabin, meal, status], i) => ({
    id: start + i, camper: campers[i], cabin, meal, status,
  }));
  return {
    id: `fresh-${seed}`,
    label: `Fresh order sheet #${start}`,
    tables: [{ name: "orders", columns: ORDER_COLUMNS, rows }],
  };
}

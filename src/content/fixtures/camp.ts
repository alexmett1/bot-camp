import { rng } from "@/engine/rng";
import type { Column, Dataset, Row, TableFixture } from "@/engine/sql/types";
import { CABINS } from "./orders";

const NAMES = [
  "Juniper", "Theo", "Priya", "Sam", "Wren", "Ollie", "Mei", "Asha", "Leo", "Rosa",
  "Kai", "Nia", "Finn", "Ivy", "Omar", "Lucia", "Dev", "Hana", "Bo", "Tess", "Ezra", "Mila",
];

const CAMPER_COLS: Column[] = [
  { name: "id", type: "INTEGER" },
  { name: "name", type: "TEXT" },
  { name: "cabin", type: "TEXT" },
];
const ORDER_COLS: Column[] = [
  { name: "id", type: "INTEGER" },
  { name: "camper_id", type: "INTEGER" },
  { name: "meal", type: "TEXT" },
  { name: "status", type: "TEXT" },
];
const SIGNUP_COLS: Column[] = [
  { name: "camper", type: "TEXT" },
  { name: "cabin", type: "TEXT" },
  { name: "item", type: "TEXT" },
  { name: "scanned_at", type: "TEXT" },
];

const table = (name: string, columns: Column[], rows: Row[]): TableFixture => ({ name, columns, rows });

/* ------------ Mission 2: orders reference campers by id ------------ */

export function rosterDataset(
  id: string, label: string,
  campers: [number, string, string][],
  orders: [number, number, string, string][],
): Dataset {
  return {
    id, label,
    tables: [
      table("orders", ORDER_COLS, orders.map(([i, camper_id, meal, status]) => ({ id: i, camper_id, meal, status }))),
      table("campers", CAMPER_COLS, campers.map(([i, name, cabin]) => ({ id: i, name, cabin }))),
    ],
  };
}

/**
 * Order ids and camper ids overlap on purpose, so joining on the wrong
 * columns still "works" but sends Dot to the wrong cabin. Every target order
 * is placed by a camper whose cabin differs from camper #<order id>'s cabin.
 */
export function freshRoster(seed: number, meal: "lunch" | "snack"): Dataset {
  for (let attempt = 0; ; attempt++) {
    const r = rng(seed * 31 + attempt);
    const names = r.shuffle(NAMES).slice(0, 8);
    const campers: [number, string, string][] = names.map((n, i) => [i + 1, n, r.pick(CABINS)]);
    const cabinOf = (id: number) => campers[id - 1][2];
    const other = meal === "lunch" ? "snack" : "lunch";
    const specs: [string, string][] = [
      [meal, "pending"], [meal, "pending"], [meal, "pending"],
      [meal, "delivered"], [meal, "cancelled"], [other, "pending"], ["breakfast", "pending"],
    ];
    const order = r.shuffle(specs);
    const orders: [number, number, string, string][] = order.map(([m, st], i) => [i + 1, r.int(1, 8), m, st]);
    const targets = orders.filter((o) => o[2] === meal && o[3] === "pending");
    const ok =
      targets.every((o) => o[1] !== o[0] && cabinOf(o[1]) !== cabinOf(o[0])) &&
      new Set(targets.map((o) => cabinOf(o[1]))).size >= 2;
    if (ok || attempt > 200) return rosterDataset(`fresh-${seed}`, `Fresh roster #${100 + (seed % 900)}`, campers, orders);
  }
}

/* ------------ Mission 3: a sign-up sheet scanned twice ------------ */

export function signupsDataset(id: string, label: string, rows: [string, string, string, string][]): Dataset {
  return {
    id, label,
    tables: [table("signups", SIGNUP_COLS, rows.map(([camper, cabin, item, scanned_at]) => ({ camper, cabin, item, scanned_at })))],
  };
}

/**
 * One cabin's whole sheet was scanned twice, and one more camper's line was
 * scanned twice elsewhere. Counts per cabin are random, so a hardcoded
 * number fails.
 */
export function freshSignups(seed: number, item: "pancakes" | "cocoa"): Dataset {
  const r = rng(seed * 17 + 5);
  const cabins = r.shuffle(CABINS).slice(0, 3);
  const names = r.shuffle(NAMES);
  const rows: [string, string, string, string][] = [];
  let n = 0;
  const other = item === "pancakes" ? "cocoa" : "pancakes";
  for (const cabin of cabins) {
    const size = r.int(2, 4);
    for (let i = 0; i < size; i++) {
      const camper = names[n++];
      rows.push([camper, cabin, item, "08:0" + r.int(0, 9)]);
      if (r.next() < 0.5) rows.push([camper, cabin, other, "08:1" + r.int(0, 9)]);
    }
  }
  // Double-scan one whole cabin's sheet.
  const doubled = cabins[r.int(0, cabins.length - 1)];
  for (const row of rows.filter((x) => x[1] === doubled && x[2] === item)) rows.push([row[0], row[1], row[2], "09:3" + r.int(0, 9)]);
  // And one stray duplicate line in a different cabin.
  const stray = rows.find((x) => x[1] !== doubled && x[2] === item);
  if (stray) rows.push([stray[0], stray[1], stray[2], "10:0" + r.int(0, 9)]);
  return signupsDataset(`fresh-${seed}`, `Fresh sign-up sheet #${200 + (seed % 700)}`, r.shuffle(rows));
}

import { freshRoster, rosterDataset } from "../fixtures/camp";
import type { Mission, SqlTask } from "../types";
import type { SqlCheck } from "@/engine/grading/sqlGrade";
import type { Row } from "@/engine/sql/types";

const explain = (meal: string) => (row: Row) => {
  if (row.meal !== meal) return `${row.camper} ordered ${row.meal}, not ${meal}.`;
  if (row.status !== "pending") return `${row.camper}'s order is ${row.status}. Nothing to deliver.`;
  return `${row.camper}'s order didn't match the request.`;
};

const check = (meal: string): SqlCheck => ({
  kind: "delivery",
  keyColumn: "id",
  destinationColumn: "cabin",
  requiredColumns: ["id", "cabin"],
  explainWrong: explain(meal),
  correctReason: "Right camper, right cabin!",
});

const SOURCE = `SELECT orders.id, campers.name AS camper, campers.cabin, orders.meal, orders.status
FROM orders JOIN campers ON orders.camper_id = campers.id`;

const visible = rosterDataset("roster-mon", "Monday's roster and orders",
  [[1, "Juniper", "Maple"], [2, "Theo", "Birch"], [3, "Priya", "Birch"], [4, "Sam", "Cedar"], [5, "Wren", "Maple"], [6, "Ollie", "Pine"], [7, "Mei", "Cedar"], [8, "Asha", "Aspen"]],
  [[1, 5, "lunch", "pending"], [2, 4, "lunch", "pending"], [3, 1, "lunch", "delivered"], [4, 8, "lunch", "pending"], [5, 2, "snack", "pending"], [6, 6, "lunch", "cancelled"]],
);
const hidden = rosterDataset("roster-tue", "Tuesday's roster and orders",
  [[1, "Leo", "Willow"], [2, "Rosa", "Pine"], [3, "Kai", "Birch"], [4, "Nia", "Aspen"], [5, "Finn", "Cedar"], [6, "Ivy", "Maple"], [7, "Omar", "Birch"]],
  [[1, 3, "lunch", "pending"], [2, 6, "lunch", "pending"], [3, 2, "lunch", "pending"], [4, 5, "snack", "pending"], [5, 1, "lunch", "delivered"], [6, 7, "breakfast", "pending"]],
);
const snackVisible = rosterDataset("roster-wed", "Wednesday's roster and orders",
  [[1, "Hana", "Aspen"], [2, "Dev", "Willow"], [3, "Bo", "Cedar"], [4, "Tess", "Birch"], [5, "Ezra", "Maple"], [6, "Mila", "Pine"]],
  [[1, 4, "snack", "pending"], [2, 1, "snack", "pending"], [3, 6, "snack", "delivered"], [4, 3, "lunch", "pending"], [5, 5, "snack", "pending"], [6, 2, "snack", "cancelled"]],
);
const snackHidden = rosterDataset("roster-thu", "Thursday's roster and orders",
  [[1, "Juniper", "Cedar"], [2, "Theo", "Maple"], [3, "Sam", "Willow"], [4, "Wren", "Birch"], [5, "Mei", "Pine"]],
  [[1, 3, "snack", "pending"], [2, 5, "snack", "pending"], [3, 1, "snack", "delivered"], [4, 2, "lunch", "pending"], [5, 4, "snack", "pending"]],
);

const BROKEN = `SELECT orders.id, campers.cabin
FROM orders
JOIN campers ON orders.id = campers.id
WHERE orders.meal = 'lunch' AND orders.status = 'pending';`;

const lunchTask: SqlTask = {
  request: "Deliver every pending lunch to the cabin where the camper who ordered it sleeps.",
  starterQuery: BROKEN,
  referenceQuery: `SELECT orders.id, campers.cabin FROM orders JOIN campers ON orders.camper_id = campers.id
    WHERE orders.meal = 'lunch' AND orders.status = 'pending'`,
  sourceQuery: SOURCE,
  visible, hidden: [hidden],
  fresh: (seed) => freshRoster(seed, "lunch"),
  table: "orders",
  check: check("lunch"),
  fragments: [
    { label: "orders.camper_id", text: "orders.camper_id" },
    { label: "orders.id", text: "orders.id" },
    { label: "campers.id", text: "campers.id" },
    { label: "=", text: "=" },
  ],
  hints: [
    "Pick one order on the sheet and follow it by hand: which column tells you who placed it?",
    "The ON clause decides which camper each order gets glued to. Right now it matches an order's own id to a camper's id. Those are unrelated numbers.",
    "Connect the column in orders that points at a camper to the id column in campers.",
  ],
};

const snackTask: SqlTask = {
  request: "Snack run on a new roster: deliver every pending snack to the cabin of the camper who ordered it.",
  starterQuery: "SELECT orders.id, campers.cabin\nFROM orders",
  referenceQuery: `SELECT orders.id, campers.cabin FROM orders JOIN campers ON orders.camper_id = campers.id
    WHERE orders.meal = 'snack' AND orders.status = 'pending'`,
  sourceQuery: SOURCE,
  visible: snackVisible, hidden: [snackHidden],
  fresh: (seed) => freshRoster(seed, "snack"),
  table: "orders",
  check: check("snack"),
  fragments: [
    { label: "JOIN", text: "JOIN" }, { label: "ON", text: "ON" }, { label: "WHERE", text: "WHERE" }, { label: "AND", text: "AND" },
  ],
  hints: [
    "The orders table knows who ordered; the campers table knows where they sleep. You need both.",
    "Use JOIN campers ON … to attach each order to its camper, then filter with WHERE.",
    "Shape: FROM orders JOIN campers ON <orders column> = <campers column> WHERE <meal> AND <status>.",
  ],
};

export const cabinRollCall: Mission = {
  id: "cabin-roll-call",
  number: 2,
  title: "Cabin Roll Call",
  bot: "dot",
  skill: "sql-join",
  skillLabel: "SQL · joins",
  blurb: "Orders no longer say which cabin. Dot has to look campers up.",
  teaser: "The kitchen moved cabin info to a separate roster, and Dot's lookup glues orders to the wrong campers.",
  reward: { partId: "wheels-offroad", name: "Off-road wheels", description: "Chunky treads for finding the right door on any trail." },
  demonstrates: {
    independent: "You joined two tables on the right key for a roster you'd never seen. You know a JOIN only means something if the ON clause links matching columns.",
    assisted: "You can fix a JOIN when someone points at the ON clause. Next time, try tracing one row by hand before asking.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "Sam's lunch went to Birch",
      body: "",
      paragraphs: [
        "The camp office split the order sheet in two: orders now record a camper_id, and a separate campers roster says who sleeps where.",
        "Dot's new query joins the two tables. On its first run, Sam's lunch went to Birch. Sam sleeps in Cedar.",
        "Same filter as yesterday, which is correct. Something about how the tables are joined is not.",
      ],
      cta: "Look at both tables",
      mood: "worried",
      exhibit: { type: "table", dataset: visible },
    },
    {
      kind: "sql-predict",
      id: "predict",
      title: "Predict where order #2 goes",
      body: "Here's Dot's query. Order #2 was placed by camper 4 (Sam, who sleeps in Cedar). Before you run it, predict where Dot takes order #2.",
      task: lunchTask,
      query: BROKEN,
      question: { prompt: "Where will Dot deliver order #2?", options: ["Cedar", "Birch", "Maple", "Nowhere: it won't be returned"], answer: "Birch" },
      insight: "The ON clause matches orders.id to campers.id, so order #2 gets glued to camper #2 (Theo, in Birch), not to the camper who placed it. Order #1 lands in the right cabin only by luck: camper 1 and camper 5 both sleep in Maple.",
    },
    {
      kind: "sql-edit",
      id: "fix",
      title: "Fix the join",
      body: "Make Dot deliver every pending lunch to the right cabin. Run shows this roster; Dispatch also tries rosters you haven't seen.",
      task: lunchTask,
    },
    {
      kind: "sql-edit",
      id: "snack-run",
      fresh: true,
      title: "Fresh roster: write the join yourself",
      body: "A new roster and a new request. You write the JOIN, the ON and the WHERE. Hints are closed.",
      task: snackTask,
    },
  ],
};

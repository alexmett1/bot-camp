import { freshOrders, ordersDataset } from "../fixtures/orders";
import type { Mission, SqlTask } from "../types";
import type { SqlCheck } from "@/engine/grading/sqlGrade";
import type { Row } from "@/engine/sql/types";

const explainFor = (meal: string) => (row: Row) => {
  if (row.meal !== meal) return `${row.camper} ordered ${row.meal}, not ${meal}. Wrong tray!`;
  if (row.status === "delivered") return `${row.camper} already got this ${meal}. The order says "delivered".`;
  if (row.status === "cancelled") return `${row.camper} cancelled this order. The tray goes to waste.`;
  return `${row.camper}'s order didn't match the request.`;
};

const mondaySheet = ordersDataset("mon", "Monday's order sheet", [
  [1, "Theo", "Birch", "lunch", "delivered"],
  [2, "Juniper", "Maple", "lunch", "pending"],
  [3, "Priya", "Birch", "snack", "pending"],
  [4, "Sam", "Cedar", "lunch", "cancelled"],
  [5, "Wren", "Maple", "lunch", "pending"],
  [6, "Ollie", "Pine", "breakfast", "delivered"],
  [7, "Mei", "Cedar", "snack", "delivered"],
]);

const tuesdaySheet = ordersDataset("tue", "Tuesday's order sheet", [
  [11, "Asha", "Cedar", "lunch", "pending"],
  [12, "Leo", "Maple", "lunch", "delivered"],
  [13, "Rosa", "Aspen", "lunch", "pending"],
  [14, "Kai", "Maple", "breakfast", "pending"],
  [15, "Nia", "Birch", "lunch", "cancelled"],
  [16, "Finn", "Pine", "snack", "pending"],
  [17, "Ivy", "Willow", "lunch", "pending"],
]);

const wednesdaySheet = ordersDataset("wed", "Wednesday's snack sheet", [
  [31, "Asha", "Pine", "snack", "pending"],
  [32, "Leo", "Aspen", "lunch", "pending"],
  [33, "Rosa", "Birch", "snack", "delivered"],
  [34, "Kai", "Willow", "snack", "pending"],
  [35, "Nia", "Pine", "breakfast", "pending"],
  [36, "Finn", "Aspen", "snack", "cancelled"],
  [37, "Ivy", "Willow", "lunch", "delivered"],
]);

const thursdaySheet = ordersDataset("thu", "Thursday's snack sheet", [
  [41, "Omar", "Birch", "snack", "pending"],
  [42, "Hana", "Cedar", "snack", "cancelled"],
  [43, "Dev", "Maple", "lunch", "pending"],
  [44, "Tess", "Maple", "snack", "pending"],
  [45, "Bo", "Pine", "snack", "delivered"],
  [46, "Lucia", "Birch", "breakfast", "pending"],
]);

const BROKEN = "SELECT * FROM orders\nWHERE meal = 'lunch';";

const deliveryCheck = (meal: string): SqlCheck => ({
  kind: "delivery",
  keyColumn: "id",
  destinationColumn: "cabin",
  requiredColumns: ["id", "cabin"],
  explainWrong: explainFor(meal),
  correctReason: `Hot ${meal}, right on time!`,
});

const lunchTask: SqlTask = {
  table: "orders",
  check: deliveryCheck("lunch"),
  request: "Deliver every lunch that is still waiting to be delivered.",
  starterQuery: BROKEN,
  referenceQuery: "SELECT * FROM orders WHERE meal = 'lunch' AND status = 'pending';",
  visible: mondaySheet,
  hidden: [tuesdaySheet],
  fresh: (seed) => freshOrders(seed, "lunch"),
  fragments: [
    { label: "AND", text: "AND" },
    { label: "OR", text: "OR" },
    { label: "status = 'pending'", text: "status = 'pending'" },
    { label: "status = 'delivered'", text: "status = 'delivered'" },
    { label: "status <> 'cancelled'", text: "status <> 'cancelled'" },
    { label: "cabin = 'Maple'", text: "cabin = 'Maple'" },
    { label: "meal = 'snack'", text: "meal = 'snack'" },
  ],
  hints: [
    "Look at the trays Dot delivered by mistake. What do those rows have in common that the hungry campers' rows don't?",
    "The status column says whether a tray still needs to go out. The query never mentions status, so Dot can't tell the difference.",
    "Keep the lunch condition. Add a second condition with AND that keeps only orders whose status means \"still waiting\".",
  ],
};

const snackTask: SqlTask = {
  table: "orders",
  check: deliveryCheck("snack"),
  request: "Snack run! Deliver every snack that is still waiting to be delivered.",
  starterQuery: "SELECT * FROM orders",
  referenceQuery: "SELECT * FROM orders WHERE meal = 'snack' AND status = 'pending';",
  visible: wednesdaySheet,
  hidden: [thursdaySheet],
  fresh: (seed) => freshOrders(seed, "snack"),
  fragments: [
    { label: "WHERE", text: "WHERE" },
    { label: "AND", text: "AND" },
    { label: "OR", text: "OR" },
    { label: "meal", text: "meal" },
    { label: "status", text: "status" },
    { label: "=", text: "=" },
    { label: "'snack'", text: "'snack'" },
    { label: "'pending'", text: "'pending'" },
  ],
  hints: [
    "Which two things must be true about an order for Dot to carry it on a snack run?",
    "You need one condition about the meal column and one about the status column, both true at the same time.",
    "Shape: WHERE <meal condition> AND <status condition>. Fill in the values from the request.",
  ],
};

export const lunchRush: Mission = {
  id: "lunch-rush",
  number: 1,
  title: "Lunch Rush",
  bot: "dot",
  skill: "sql-filter",
  skillLabel: "SQL · filtering rows",
  blurb: "Dot keeps carrying lunch to campers who already ate.",
  reward: { partId: "antenna-dish", name: "Delivery dish antenna", description: "Dot's thank-you gift. Your robot can now pick up every order." },
  demonstrates: {
    independent: "You wrote a two-condition WHERE clause for an order sheet you'd never seen, with no hints, and it held up on a randomly generated sheet too.",
    assisted: "You can combine two conditions with AND when given a nudge. Tomorrow's dispatch will check whether it sticks without hints.",
  },
  teaser: "Dot keeps carrying lunch to campers who already ate.",
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "Lunch went to the wrong cabin",
      body: "",
      paragraphs: [
        "It's 12:05 at Camp Kilobyte. Dot, the delivery bot, just rolled up to Birch cabin with a hot tray.",
        "Theo opens the door: “I already ate! I got my lunch an hour ago.”",
        "Dot only does what its order query says. Your job is to find out why the query sent Dot here.",
      ],
      cta: "Inspect the order sheet",
      mood: "worried",
      exhibit: { type: "delivery", dataset: mondaySheet, firstStopId: 1, caption: "Theo, Birch cabin: “I already ate!”", explain: deliveryCheck("lunch") },
    },
    {
      kind: "sql-predict",
      id: "predict",
      title: "Predict Dot's route",
      body: "This is the query Dot runs before every lunch run. Before you press Run, tap every row you think it will return. Dot visits one cabin for each row.",
      task: lunchTask,
      query: BROKEN,
      insight: "The query checks one thing: meal = 'lunch'. It never looks at status, so delivered and cancelled lunches come along too, and Dot visits every one of them.",
    },
    {
      kind: "sql-edit",
      id: "fix",
      title: "Fix Dot's order query",
      body: "Edit the query so Dot delivers every lunch that's still waiting, and nothing else. Type it, or tap fragments to insert them where your cursor is. Run shows you what this sheet returns. Dispatch sends Dot out on this sheet and on order sheets you haven't seen yet.",
      task: lunchTask,
    },
    {
      kind: "sql-edit",
      id: "snack-run",
      fresh: true,
      title: "Fresh order: the snack run",
      body: "New day, new sheet, new request. Hints are closed. Opening one is fine, but then this solve counts as assisted.",
      task: snackTask,
    },
  ],
};

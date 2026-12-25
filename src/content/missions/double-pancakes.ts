import { freshSignups, signupsDataset } from "../fixtures/camp";
import type { Mission, SqlTask } from "../types";

const visible = signupsDataset("signups-mon", "Monday's breakfast sign-ups", [
  ["Juniper", "Maple", "pancakes", "08:02"],
  ["Wren", "Maple", "pancakes", "08:03"],
  ["Theo", "Birch", "pancakes", "08:05"],
  ["Priya", "Birch", "pancakes", "08:05"],
  ["Priya", "Birch", "cocoa", "08:06"],
  ["Sam", "Cedar", "pancakes", "08:09"],
  ["Theo", "Birch", "pancakes", "09:31"],
  ["Priya", "Birch", "pancakes", "09:31"],
  ["Mei", "Cedar", "cocoa", "08:10"],
  ["Wren", "Maple", "pancakes", "10:02"],
]);

const hidden = signupsDataset("signups-tue", "Tuesday's breakfast sign-ups", [
  ["Leo", "Pine", "pancakes", "08:01"],
  ["Rosa", "Pine", "pancakes", "08:01"],
  ["Kai", "Pine", "pancakes", "08:02"],
  ["Nia", "Aspen", "pancakes", "08:04"],
  ["Nia", "Aspen", "cocoa", "08:04"],
  ["Finn", "Aspen", "cocoa", "08:05"],
  ["Leo", "Pine", "pancakes", "09:40"],
  ["Rosa", "Pine", "pancakes", "09:40"],
  ["Kai", "Pine", "pancakes", "09:41"],
  ["Ivy", "Willow", "pancakes", "08:07"],
  ["Ivy", "Willow", "pancakes", "08:08"],
]);

const cocoaVisible = signupsDataset("signups-wed", "Wednesday's sign-ups", [
  ["Hana", "Willow", "cocoa", "08:00"],
  ["Dev", "Willow", "cocoa", "08:01"],
  ["Dev", "Willow", "pancakes", "08:01"],
  ["Bo", "Cedar", "cocoa", "08:03"],
  ["Tess", "Cedar", "pancakes", "08:04"],
  ["Hana", "Willow", "cocoa", "09:12"],
  ["Dev", "Willow", "cocoa", "09:12"],
  ["Ezra", "Aspen", "cocoa", "08:06"],
  ["Mila", "Aspen", "cocoa", "08:06"],
  ["Ezra", "Aspen", "cocoa", "10:15"],
]);
const cocoaHidden = signupsDataset("signups-thu", "Thursday's sign-ups", [
  ["Omar", "Birch", "cocoa", "08:00"],
  ["Lucia", "Birch", "cocoa", "08:00"],
  ["Omar", "Birch", "cocoa", "09:20"],
  ["Lucia", "Birch", "cocoa", "09:20"],
  ["Juniper", "Maple", "pancakes", "08:02"],
  ["Theo", "Maple", "cocoa", "08:03"],
  ["Sam", "Pine", "cocoa", "08:05"],
  ["Wren", "Pine", "cocoa", "08:05"],
  ["Mei", "Pine", "cocoa", "08:06"],
]);

const BROKEN = `SELECT cabin, COUNT(*) AS pancakes
FROM signups
WHERE item = 'pancakes'
GROUP BY cabin;`;

const counts = (value: string, unit: string) => ({ label: "cabin", value, unit });

const diagnoseTask: SqlTask = {
  request: "List every camper whose pancake sign-up appears more than once, with how many times it appears (column: times).",
  starterQuery: "SELECT camper, COUNT(*) AS times\nFROM signups\nWHERE item = 'pancakes'\nGROUP BY camper;",
  referenceQuery: "SELECT camper, COUNT(*) AS times FROM signups WHERE item = 'pancakes' GROUP BY camper HAVING COUNT(*) > 1",
  visible, hidden: [hidden],
  fresh: (seed) => freshSignups(seed, "pancakes"),
  table: "signups",
  check: { kind: "rows", columns: ["camper", "times"] },
  fragments: [{ label: "HAVING", text: "HAVING" }, { label: "COUNT(*) > 1", text: "COUNT(*) > 1" }, { label: "WHERE", text: "WHERE" }],
  hints: [
    "The starter query already counts sign-ups per camper. You only want the campers who show up more than once.",
    "WHERE filters rows before grouping. To filter groups by their count, SQL has a different keyword that comes after GROUP BY.",
    "Add HAVING with a condition on COUNT(*) after the GROUP BY line.",
  ],
};

const fixTask: SqlTask = {
  request: "For each cabin, count how many different campers want pancakes (column: pancakes). Count each camper once, however many times their line was scanned.",
  starterQuery: BROKEN,
  referenceQuery: "SELECT cabin, COUNT(DISTINCT camper) AS pancakes FROM signups WHERE item = 'pancakes' GROUP BY cabin",
  visible, hidden: [hidden],
  fresh: (seed) => freshSignups(seed, "pancakes"),
  table: "signups",
  check: { kind: "rows", columns: ["cabin", "pancakes"], counts: counts("pancakes", "pancakes") },
  fragments: [{ label: "COUNT(DISTINCT camper)", text: "COUNT(DISTINCT camper)" }, { label: "COUNT(*)", text: "COUNT(*)" }],
  hints: [
    "COUNT(*) counts rows. Is one row the same thing as one hungry camper on this sheet?",
    "Some rows are the same camper scanned twice. You want to count campers, not rows.",
    "COUNT(DISTINCT some_column) counts each different value once. Which column identifies a camper?",
  ],
};

const cocoaTask: SqlTask = {
  request: "Cocoa count: for each cabin, how many different campers want cocoa? Name the count column cocoa.",
  starterQuery: "SELECT cabin\nFROM signups",
  referenceQuery: "SELECT cabin, COUNT(DISTINCT camper) AS cocoa FROM signups WHERE item = 'cocoa' GROUP BY cabin",
  visible: cocoaVisible, hidden: [cocoaHidden],
  fresh: (seed) => freshSignups(seed, "cocoa"),
  table: "signups",
  check: { kind: "rows", columns: ["cabin", "cocoa"], counts: counts("cocoa", "mugs") },
  fragments: [
    { label: "COUNT(", text: "COUNT(" }, { label: "DISTINCT", text: "DISTINCT" }, { label: ")", text: ")" },
    { label: "AS", text: "AS" }, { label: "WHERE", text: "WHERE" }, { label: "GROUP BY", text: "GROUP BY" },
  ],
  hints: [
    "Three parts: keep only cocoa rows, make one group per cabin, count campers in each group.",
    "WHERE item = 'cocoa', then GROUP BY cabin. Watch out for double-scanned lines.",
    "Shape: SELECT cabin, COUNT(DISTINCT …) AS cocoa FROM signups WHERE … GROUP BY cabin.",
  ],
};

export const doublePancakes: Mission = {
  id: "double-pancakes",
  number: 3,
  title: "Double Pancakes",
  bot: "pip",
  skill: "sql-aggregate",
  skillLabel: "SQL · counting",
  blurb: "Pip the kitchen bot cooked 4 pancakes for a cabin of 2.",
  teaser: "Pip the kitchen bot cooked a mountain of pancakes. The count was right there in SQL. So why so many leftovers?",
  reward: { partId: "tray-griddle", name: "Griddle tray", description: "A tray with a tiny griddle. Counts twice, cooks once." },
  demonstrates: {
    independent: "You spotted that rows aren't the same as campers, found the duplicates yourself, and used COUNT(DISTINCT …) on a sheet you'd never seen.",
    assisted: "You can fix an inflated count once you know duplicates are the cause. Next step: checking for duplicates before you trust any count.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "A mountain of pancakes",
      body: "",
      paragraphs: [
        "Pip, the kitchen bot, counts breakfast sign-ups with SQL and cooks exactly that many pancakes.",
        "This morning Pip cooked 4 pancakes for Birch. Only Theo and Priya live there. Maple got 3 for 2 campers.",
        "Pip trusts its count. Your job is to find out why the count is too high.",
      ],
      cta: "Inspect the sign-up sheet",
      mood: "worried",
      exhibit: { type: "table", dataset: visible },
    },
    {
      kind: "sql-predict",
      id: "predict",
      title: "Predict Pip's count",
      body: "This is Pip's counting query. Predict the number it reports for Birch before you run it.",
      task: fixTask,
      query: BROKEN,
      question: { prompt: "How many pancakes will Pip's query report for Birch?", options: ["2", "3", "4", "5"], answer: "4" },
      insight: "COUNT(*) counts rows, not campers. Birch's sheet was scanned twice (look at scanned_at 09:31), so Theo and Priya each appear twice. Priya's cocoa row is filtered out by WHERE item = 'pancakes'.",
    },
    {
      kind: "sql-edit",
      id: "diagnose",
      title: "Find the duplicates",
      body: "Before fixing a count, prove what's inflating it. Write a query that lists each camper whose pancake line appears more than once.",
      task: diagnoseTask,
    },
    {
      kind: "sql-edit",
      id: "fix",
      title: "Fix Pip's count",
      body: "Now fix the count so each camper is counted once per cabin. Dispatch checks sheets you haven't seen, with different duplicates.",
      task: fixTask,
    },
    {
      kind: "sql-edit",
      id: "cocoa",
      fresh: true,
      title: "Fresh sheet: the cocoa count",
      body: "New sheet, new item. You write the whole query. Hints are closed.",
      task: cocoaTask,
    },
  ],
};

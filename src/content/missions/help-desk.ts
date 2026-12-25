import { rng } from "@/engine/rng";
import type { Column, Dataset } from "@/engine/sql/types";
import type { Mission, PyCase, SourceDoc } from "../types";

const TICKET_COLS: Column[] = [
  { name: "id", type: "INTEGER" },
  { name: "topic", type: "TEXT" },
  { name: "source_doc", type: "TEXT" },
  { name: "rating", type: "TEXT" },
];

function tickets(id: string, label: string, rows: [number, string, string, string][]): Dataset {
  return {
    id, label,
    tables: [{ name: "tickets", columns: TICKET_COLS, rows: rows.map(([i, topic, source_doc, rating]) => ({ id: i, topic, source_doc, rating })) }],
  };
}

const DOCS = ["handbook-2025", "dining-update-2026", "activity-guide", "health-office-faq"];
const TOPICS = ["dining hours", "activities", "allergies", "lost items"];

function freshTickets(seed: number): Dataset {
  const r = rng(seed * 13 + 1);
  const rows: [number, string, string, string][] = [];
  const n = r.int(10, 14);
  for (let i = 0; i < n; i++) {
    const doc = r.pick(DOCS);
    const down = doc === "handbook-2025" ? r.next() < 0.7 : r.next() < 0.25;
    rows.push([200 + i, r.pick(TOPICS), doc, down ? "down" : "up"]);
  }
  return tickets(`fresh-${seed}`, `Fresh ticket export #${300 + (seed % 600)}`, rows);
}

const visibleTickets = tickets("tickets-sat", "Saturday's help-desk tickets", [
  [1, "dining hours", "handbook-2025", "down"],
  [2, "activities", "activity-guide", "up"],
  [3, "dining hours", "handbook-2025", "down"],
  [4, "allergies", "health-office-faq", "up"],
  [5, "dining hours", "handbook-2025", "down"],
  [6, "activities", "activity-guide", "down"],
  [7, "lost items", "handbook-2025", "up"],
  [8, "dining hours", "dining-update-2026", "up"],
  [9, "dining hours", "handbook-2025", "down"],
]);
const hiddenTickets = tickets("tickets-sun", "Sunday's help-desk tickets", [
  [21, "dining hours", "handbook-2025", "down"],
  [22, "allergies", "health-office-faq", "down"],
  [23, "dining hours", "handbook-2025", "up"],
  [24, "activities", "activity-guide", "up"],
  [25, "dining hours", "handbook-2025", "down"],
  [26, "lost items", "handbook-2025", "down"],
]);

const sourceDocs: SourceDoc[] = [
  {
    id: "handbook", title: "Camper Handbook 2025", kind: "Handbook", date: "May 1, 2025", author: "Camp office",
    passages: [
      { id: "handbook-1", text: "The dining hall is open from 7 am to 8 pm." },
      { id: "handbook-2", text: "Lost items are kept in the office for one week." },
    ],
  },
  {
    id: "update", title: "Dining Hall Update", kind: "Official notice", date: "June 20, 2026", author: "Kitchen manager",
    passages: [
      { id: "update-1", text: "Starting July 1, 2026, the dining hall closes at 7 pm instead of 8 pm." },
      { id: "update-2", text: "Breakfast still starts at 7 am." },
    ],
  },
  {
    id: "echo-log", title: "Echo answer log", kind: "Bot output (simulated)", date: "July 12, 2026", author: "Echo (help-desk bot)",
    passages: [{ id: "echo-log-1", text: "Q: When does the dining hall close? A: The dining hall closes at 8 pm! (source: handbook-2025)" }],
  },
];

const PICK_BUGGY = `def pick_source(docs, topic):
    for doc in docs:
        if doc["topic"] == topic:
            return doc["id"]
    return None`;

function freshDocs(seed: number): PyCase[] {
  const r = rng(seed * 41 + 7);
  const topics = ["dining", "activities", "allergies"];
  const docs = Array.from({ length: r.int(4, 6) }, (_, i) => ({
    id: `doc-${i + 1}`,
    topic: r.pick(topics),
    date: `20${r.int(24, 26)}-0${r.int(1, 9)}-1${r.int(0, 9)}`,
  }));
  return [{ args: [docs, r.pick(topics)] }, { args: [docs, "weather"] }];
}

const releaseDocsA: SourceDoc[] = [
  {
    id: "eval", title: "Evaluation report: Echo source-picking fix", kind: "Eval run (simulated)", date: "July 13, 2026", author: "Juno (judge bot)",
    passages: [
      { id: "eval-1", text: "Dining-hours questions: 6 of 6 correct after the fix (1 of 6 before)." },
      { id: "eval-2", text: "Activity questions: 5 of 5 correct, before and after the fix." },
      { id: "eval-3", text: "Allergy questions: 1 test case in the suite. It passed." },
    ],
  },
  {
    id: "review", title: "Code review note", kind: "Review comment", date: "July 13, 2026", author: "Patch (repair bot)",
    passages: [{ id: "review-1", text: "The fix changes how Echo picks a source for every topic, not just dining hours." }],
  },
  {
    id: "policy", title: "Help-desk release policy", kind: "Policy", date: "March 2, 2026", author: "Camp director",
    passages: [
      { id: "policy-1", text: "A change may ship only when every topic it affects has at least 3 passing test cases." },
      { id: "policy-2", text: "Allergy answers are safety-critical." },
    ],
  },
];

const releaseDocsB: SourceDoc[] = [
  {
    id: "eval2", title: "Evaluation report: rerun with new cases", kind: "Eval run (simulated)", date: "July 15, 2026", author: "Juno (judge bot)",
    passages: [
      { id: "eval2-1", text: "Dining-hours questions: 6 of 6 correct." },
      { id: "eval2-2", text: "Activity questions: 5 of 5 correct." },
      { id: "eval2-3", text: "Allergy questions: 5 of 5 correct (4 new cases written by the health office)." },
      { id: "eval2-4", text: "Lost-items questions: 3 of 3 correct." },
      { id: "eval2-5", text: "No question that passed before the fix fails after it." },
    ],
  },
  releaseDocsA[1],
  releaseDocsA[2],
];

export const helpDesk: Mission = {
  id: "help-desk",
  number: 12,
  title: "Help Desk Rescue",
  bot: "echo",
  skill: "capstone",
  skillLabel: "Capstone · SQL + debugging + sources + evals",
  blurb: "Echo keeps sending campers to a closed dining hall. Fix it, then decide if it ships.",
  teaser: "Echo, the camp help-desk bot, keeps telling campers the dining hall is open until 8. It closes at 7.",
  reward: { partId: "badge-gold", name: "Gold camp engineer badge", description: "Awarded for diagnosing with data, fixing with tests, and shipping on evidence." },
  demonstrates: {
    independent: "You traced a real bot failure end to end: found the bad source with SQL, confirmed the current fact from dated documents, fixed the code that picks sources, and made a release call from eval evidence. That's the core loop of AI engineering.",
    assisted: "You worked through the whole loop: data, sources, code, evaluation. Revisit the parts where you used hints in tomorrow's dispatch.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "Closed doors at 7:30",
      body: "",
      paragraphs: [
        "Echo, the help-desk bot, answers camper questions from the camp's documents.",
        "Tonight, campers who asked Echo arrived at the dining hall at 7:30. It was closed. Thumbs-down ratings are piling up.",
        "You'll use everything: SQL to find the pattern, sources to find the truth, Python to fix the bug, and an eval report to decide whether the fix ships.",
      ],
      cta: "Open the ticket log",
      mood: "worried",
      exhibit: {
        type: "chat",
        lines: [
          { who: "Camper", text: "When does the dining hall close?" },
          { who: "Echo (simulated)", text: "The dining hall closes at 8 pm! (source: handbook-2025)" },
          { who: "Camper", text: "👎 It was closed when I got there at 7:30." },
        ],
      },
    },
    {
      kind: "sql-edit",
      id: "tickets",
      title: "Which source is behind the bad answers?",
      body: "Count thumbs-down tickets for each source document. The pattern points at the culprit.",
      task: {
        request: "For each source_doc that has any thumbs-down ratings, return the source_doc and how many (column: downs).",
        starterQuery: "SELECT source_doc\nFROM tickets",
        referenceQuery: "SELECT source_doc, COUNT(*) AS downs FROM tickets WHERE rating = 'down' GROUP BY source_doc",
        visible: visibleTickets,
        hidden: [hiddenTickets],
        fresh: freshTickets,
        table: "tickets",
        check: { kind: "rows", columns: ["source_doc", "downs"], counts: { label: "source_doc", value: "downs", unit: "👎" } },
        fragments: [],
        hints: [
          "You need two things: only thumbs-down rows, and one count per document.",
          "Filter with WHERE rating = 'down', then GROUP BY source_doc.",
          "SELECT source_doc, COUNT(*) AS downs FROM tickets WHERE … GROUP BY ….",
        ],
      },
    },
    {
      kind: "evidence",
      id: "truth",
      title: "What's the real closing time?",
      body: "The handbook is behind most bad answers. Check the sources: when does the dining hall close now?",
      task: {
        question: "It's July 12, 2026. When does the dining hall close?",
        docs: sourceDocs,
        options: [
          { id: "8", label: "8 pm" },
          { id: "7", label: "7 pm" },
          { id: "unknown", label: "Not enough evidence" },
        ],
        answer: "7",
        citations: ["update-1"],
        whyNot: {
          "8": "That's the 2025 handbook, which Echo also quotes. The June 2026 notice changed it from July 1.",
          unknown: "The kitchen manager's dated notice answers it directly and is in effect.",
        },
        explanation: "The June 20, 2026 notice changed closing time to 7 pm from July 1. Echo is quoting the older handbook.",
        hints: [
          "Two sources disagree. Check their dates and when each takes effect.",
          "The update was written after the handbook and says when it starts.",
          "July 12 is after July 1, so the update's 7 pm applies.",
        ],
      },
    },
    {
      kind: "py-fix",
      id: "fix",
      title: "Fix how Echo picks a source",
      body: "Echo uses the first document that matches a topic, even if a newer one exists. Fix pick_source. Dates are ISO strings (YYYY-MM-DD), so later dates compare as greater.",
      task: {
        request: "Return the id of the newest document (latest date) whose topic matches. If two match with the same date, keep the one that comes first. If none match, return None.",
        starterCode: PICK_BUGGY,
        referenceCode: `def pick_source(docs, topic):
    best = None
    for doc in docs:
        if doc["topic"] != topic:
            continue
        if best is None or doc["date"] > best["date"]:
            best = doc
    return best["id"] if best else None`,
        functionName: "pick_source",
        visibleCases: [
          { args: [[{ id: "handbook-2025", topic: "dining", date: "2025-05-01" }, { id: "dining-update-2026", topic: "dining", date: "2026-06-20" }], "dining"] },
        ],
        hidden: [
          { args: [[{ id: "a", topic: "dining", date: "2026-06-20" }, { id: "b", topic: "dining", date: "2025-05-01" }], "dining"], note: "newest listed first" },
          { args: [[{ id: "a", topic: "activities", date: "2026-01-01" }], "dining"], note: "no matching topic" },
          { args: [[], "dining"] },
          { args: [[{ id: "x", topic: "dining", date: "2026-03-03" }, { id: "y", topic: "dining", date: "2026-03-03" }], "dining"], note: "a tie" },
        ],
        fresh: freshDocs,
        hints: [
          "Right now it returns as soon as it sees a match. What if a newer match comes later in the list?",
          "Look at every matching doc and remember the newest one seen so far. Only return after the loop.",
          "Keep best = None; for each matching doc, replace best if best is None or doc[\"date\"] > best[\"date\"]. Return best[\"id\"], or None.",
        ],
      },
    },
    {
      kind: "evidence",
      id: "release",
      title: "Ship it?",
      body: "Juno ran the help-desk evaluation suite on the fixed Echo. Decide whether the fix ships today.",
      task: {
        question: "Should Echo's source-picking fix be released today?",
        docs: releaseDocsA,
        options: [
          { id: "ship", label: "Release it now: dining hours went from 1/6 to 6/6" },
          { id: "more", label: "Not yet: gather more allergy test cases first" },
          { id: "rollback", label: "Roll the fix back" },
        ],
        answer: "more",
        citations: ["eval-3", "review-1", "policy-1", "policy-2"],
        whyNot: {
          ship: "The fix affects every topic, and allergy answers have only 1 test case, below the policy's minimum of 3, on a safety-critical topic.",
          rollback: "Nothing got worse, and dining hours improved a lot. The problem isn't the fix; it's that one affected topic hasn't been tested enough.",
        },
        explanation: "The fix changes source-picking for every topic, so every topic needs coverage. Allergy has one test case, and the policy requires at least 3. Write more cases, rerun, then decide.",
        explainPrompt: "What specific evidence would change your decision to “release”?",
        hints: [
          "Which topics does the fix affect, according to the code review?",
          "Compare each affected topic's number of test cases with the release policy.",
          "Allergy: 1 case. Policy: at least 3 for every affected topic, and allergies are safety-critical.",
        ],
      },
    },
    {
      kind: "evidence",
      id: "release-2",
      fresh: true,
      title: "Fresh evidence: the rerun",
      body: "Two days later the health office wrote new allergy cases and Juno reran everything. Same question, new evidence. Hints are closed.",
      task: {
        question: "With the new evaluation, should the fix be released?",
        docs: releaseDocsB,
        options: [
          { id: "ship", label: "Release it" },
          { id: "more", label: "Not yet: gather even more examples" },
          { id: "rollback", label: "Roll the fix back" },
        ],
        answer: "ship",
        citations: ["eval2-1", "eval2-2", "eval2-3", "eval2-4", "eval2-5", "policy-1"],
        whyNot: {
          more: "Every affected topic now has at least 3 passing cases, as the policy requires, with no regressions. Waiting longer has a cost too: campers keep getting the wrong closing time.",
          rollback: "All cases pass and nothing regressed. There's no evidence the fix causes harm.",
        },
        explanation: "Every topic the fix touches now meets the 3-case minimum, all pass, and nothing that passed before fails now. The evidence supports shipping.",
        explainPrompt: "What would you monitor after release?",
        hints: [
          "Check each topic against the policy minimum again.",
          "Did anything regress?",
          "Allergy now has 5 passing cases; every topic has ≥3; no regressions.",
        ],
      },
    },
  ],
};

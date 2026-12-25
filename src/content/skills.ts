import type { SkillId } from "./types";

/** Name, plus a phrase that finishes "You can now …". */
export const SKILLS: Record<SkillId, { name: string; can: string }> = {
  "sql-filter": { name: "SQL filters", can: "write a WHERE clause that holds on any day's data" },
  "sql-join": { name: "SQL joins", can: "join two tables on the right key" },
  "sql-aggregate": { name: "Counting & duplicates", can: "count things without duplicates inflating the total" },
  "py-read": { name: "Reading loops", can: "trace a Python loop line by line before running it" },
  "py-debug": { name: "Debugging", can: "fix a function so it survives missing and edge-case inputs" },
  "py-test": { name: "Regression tests", can: "write a test that catches a bug and passes on the fix" },
  "evidence-dates": { name: "Dated evidence", can: "pick the current, relevant report and say when evidence isn't enough" },
  "evidence-cite": { name: "Citing sources", can: "tell firsthand evidence from rumour and cite what supports a claim" },
  "ai-retrieval": { name: "Retrieval", can: "tune a search so a bot reads passages that actually answer the question" },
  "ai-grounding": { name: "Grounding", can: "spot which parts of a bot's answer its sources don't support" },
  "ai-eval": { name: "Evaluation", can: "score bots with a rubric and trust held-out results over practice ones" },
  capstone: { name: "Ship decisions", can: "trace a bot failure from data to fix to a release decision" },
};

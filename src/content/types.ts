import type { SqlCheck } from "@/engine/grading/sqlGrade";
import type { Dataset } from "@/engine/sql/types";

export type SkillId =
  | "sql-filter" | "sql-join" | "sql-aggregate"
  | "py-read" | "py-debug" | "py-test"
  | "evidence-dates" | "evidence-cite"
  | "ai-retrieval" | "ai-grounding" | "ai-eval"
  | "capstone";

export type BotId = "dot" | "pip" | "tally" | "sunny" | "patch" | "rook" | "paige" | "juno" | "echo";

export type Hints = [string, string, string];

export interface Fragment {
  label: string;
  /** Inserted at the cursor; spacing is handled by the editor. */
  text: string;
}

/* ---------------- SQL ---------------- */

export interface SqlTask {
  /** The plain-English request the query must satisfy. */
  request: string;
  starterQuery: string;
  /** Hidden answer key. Never rendered in the UI. */
  referenceQuery: string;
  /** Full rows used to explain mistakes (defaults to SELECT * FROM table). */
  sourceQuery?: string;
  visible: Dataset;
  hidden: Dataset[];
  /** Produces a sheet nobody has seen; called with a new seed on every dispatch. */
  fresh: (seed: number) => Dataset;
  /** The main table, shown first in the evidence. */
  table: string;
  check: SqlCheck;
  fragments: Fragment[];
  hints: Hints;
}

/* ---------------- Python ---------------- */

export interface PyCase {
  args: unknown[];
  /** Optional label shown in the evidence, e.g. "a day with one missing reading". */
  note?: string;
}

export interface PyFixTask {
  request: string;
  starterCode: string;
  /** Hidden reference implementation (Python), never rendered. */
  referenceCode: string;
  functionName: string;
  /** Shown and runnable with Run. */
  visibleCases: PyCase[];
  hidden: PyCase[];
  fresh: (seed: number) => PyCase[];
  hints: Hints;
}

export interface PyPredictTask {
  /** Generates the program to predict. seed 0 is the worked example. */
  program: (seed: number) => { code: string; note?: string };
  hints: Hints;
  /** Explains how to trace it, shown after the run. */
  insight: string;
}

export interface PyTestTask {
  request: string;
  /** The function under test, as the player sees it (the buggy version). */
  shownCode: string;
  bugReport: string;
  starterTest: string;
  /** Variants the tests run against. "correct" must pass; every "buggy" must fail. */
  variants: { name: string; role: "correct" | "buggy"; code: string; label: string }[];
  hints: Hints;
}

/* ---------------- Evidence & AI ---------------- */

export interface Passage {
  id: string;
  text: string;
}

export interface SourceDoc {
  id: string;
  title: string;
  kind: string;
  date: string;
  author: string;
  passages: Passage[];
}

export interface EvidenceTask {
  question: string;
  docs: SourceDoc[];
  options: { id: string; label: string }[];
  answer: string;
  /** Passages that justify the answer. Empty when the answer is "not enough evidence". */
  citations: string[];
  /** Why each wrong option is wrong, keyed by option id. */
  whyNot: Record<string, string>;
  /** Shown after a correct answer: the reasoning in one or two sentences. */
  explanation: string;
  /** Ask the player to explain their decision in their own words (saved, not graded). */
  explainPrompt?: string;
  hints: Hints;
}

export interface RetrievalTask {
  question: string;
  corpus: { id: string; title: string; text: string }[];
  starterQuery: string;
  relevant: string[];
  k: number;
  /** Minimum relevant results required in the top k, with the top result relevant. */
  minRelevant: number;
  hints: Hints;
}

export interface LabelTask {
  question: string;
  intro: string;
  /** Items to label, e.g. retrieved passages or answer sentences. */
  items: { id: string; text: string; label: string; cite?: string[]; why: string }[];
  labels: { id: string; label: string }[];
  /** Passages available as citations (for grounding). */
  sources?: { id: string; title: string; text: string }[];
  /** Label id whose items also need a supporting citation. */
  requireCitation?: string;
  hints: Hints;
}

export interface RubricTask {
  intro: string;
  rubric: { id: string; label: string; description: string }[];
  /** Examples the player scores. */
  examples: {
    id: string;
    prompt: string;
    sources?: string;
    outputs: { bot: "A" | "B"; text: string; scores: Record<string, 0 | 1> }[];
  }[];
  /** Pre-scored held-out results (simulated), revealed after scoring. */
  heldOut: { prompt: string; a: number; b: number; note: string }[];
  heldOutMax: number;
  decision: { question: string; options: { id: string; label: string }[]; answer: string; why: string; whyNot: Record<string, string> };
  explainPrompt?: string;
  hints: Hints;
}

/* ---------------- Stages ---------------- */

interface Base {
  id: string;
  title: string;
  body: string;
  /** A transfer stage: unfamiliar input, hints closed. Counts toward mastery. */
  fresh?: boolean;
}

export type Exhibit =
  | { type: "table"; dataset: Dataset }
  | { type: "code"; code: string; caption: string }
  | { type: "chat"; lines: { who: string; text: string }[] }
  | { type: "docs"; docs: SourceDoc[] }
  | { type: "delivery"; dataset: Dataset; firstStopId: number; caption: string; explain: SqlCheck };

export type Stage =
  | (Base & { kind: "scene"; paragraphs: string[]; cta: string; exhibit: Exhibit; mood?: "worried" | "neutral" })
  | (Base & { kind: "sql-predict"; task: SqlTask; query: string; insight: string; question?: { prompt: string; options: string[]; answer: string } })
  | (Base & { kind: "sql-edit"; task: SqlTask })
  | (Base & { kind: "py-predict"; task: PyPredictTask })
  | (Base & { kind: "py-fix"; task: PyFixTask })
  | (Base & { kind: "py-test"; task: PyTestTask })
  | (Base & { kind: "evidence"; task: EvidenceTask })
  | (Base & { kind: "retrieval"; task: RetrievalTask })
  | (Base & { kind: "label"; task: LabelTask })
  | (Base & { kind: "rubric"; task: RubricTask });

export type StageKind = Stage["kind"];

export interface Mission {
  id: string;
  number: number;
  title: string;
  bot: BotId;
  skill: SkillId;
  skillLabel: string;
  blurb: string;
  stages: Stage[];
  reward: { partId: string; name: string; description: string };
  /** One specific thing finishing this mission demonstrates. */
  demonstrates: { independent: string; assisted: string };
  /** One-line tease shown when the previous mission ends. */
  teaser: string;
}

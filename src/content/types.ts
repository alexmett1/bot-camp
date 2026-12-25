import type { Dataset, Row } from "@/engine/sql/types";

export type SkillId = "sql-filter" | "sql-join" | "sql-aggregate";
export type BotId = "dot";

export interface Fragment {
  label: string;
  /** Inserted at the cursor; spacing is handled by the editor. */
  text: string;
}

export interface SqlTask {
  /** The plain-English request the query must satisfy. */
  request: string;
  starterQuery: string;
  /** Hidden answer key. Never rendered in the UI. */
  referenceQuery: string;
  visible: Dataset;
  hidden: Dataset[];
  /** Produces a sheet nobody has seen; called with a new seed on every dispatch. */
  fresh: (seed: number) => Dataset;
  table: string;
  keyColumn: string;
  destinationColumn: string;
  requiredColumns: readonly string[];
  explainWrong: (row: Row) => string;
  fragments: Fragment[];
  hints: [string, string, string];
}

export type Stage =
  | { kind: "scene"; id: string; title: string; body: string[]; cta: string; dataset: Dataset; brokenQuery: string; task: SqlTask }
  | { kind: "predict"; id: string; title: string; body: string; task: SqlTask; query: string; /** Shown after the run: why the query returned what it did. */ insight: string }
  | { kind: "fix"; id: string; title: string; body: string; task: SqlTask }
  | { kind: "transfer"; id: string; title: string; body: string; task: SqlTask };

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
}

export interface MissionStub {
  id: string;
  number: number;
  title: string;
  skillLabel: string;
  blurb: string;
}

import type { Executor } from "@/engine/grading/sqlTask";
import { sqlRunner } from "@/engine/sql/runner";

export const browserExec: Executor = (jobs) => sqlRunner().run(jobs);

export function stopQuery() {
  sqlRunner().stop();
}

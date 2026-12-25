import type { Mission, MissionStub } from "../types";
import { lunchRush } from "./lunch-rush";

export const MISSIONS: Mission[] = [lunchRush];

/** Missions not yet built. Shown on the map as upcoming. */
export const UPCOMING: MissionStub[] = [
  { id: "cabin-roll-call", number: 2, title: "Cabin Roll Call", skillLabel: "SQL · joins", blurb: "Join campers to cabins so Dot finds the right door." },
  { id: "double-pancakes", number: 3, title: "Double Pancakes", skillLabel: "SQL · counting", blurb: "The kitchen count is inflated by duplicate rows." },
  { id: "loop-de-loop", number: 4, title: "Loop-de-Loop", skillLabel: "Python · reading loops", blurb: "Predict what a loop prints before it runs." },
  { id: "missing-readings", number: 5, title: "Missing Readings", skillLabel: "Python · debugging", blurb: "A sensor function chokes on missing values." },
  { id: "never-again", number: 6, title: "Never Again", skillLabel: "Python · regression tests", blurb: "Write a test that catches a real bug." },
  { id: "yesterdays-sunshine", number: 7, title: "Yesterday's Sunshine", skillLabel: "Evidence · dated sources", blurb: "The weather bot trusts a stale report." },
  { id: "who-said-bears", number: 8, title: "Who Said Bears?", skillLabel: "Evidence · conflicting claims", blurb: "Resolve conflicting reports and cite your source." },
  { id: "bear-books", number: 9, title: "Bear Books", skillLabel: "AI · retrieval", blurb: "The librarian bot retrieves every book with “bear” in the title." },
  { id: "says-who", number: 10, title: "Says Who?", skillLabel: "AI · grounding", blurb: "Spot an answer the sources don't support." },
  { id: "judge-the-bots", number: 11, title: "Judge the Bots", skillLabel: "AI · evaluation", blurb: "Compare two model outputs with a rubric and held-out cases." },
  { id: "help-desk", number: 12, title: "Help Desk Rescue", skillLabel: "Capstone", blurb: "Repair the camp help-desk bot and decide if it ships." },
];

export function missionById(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}

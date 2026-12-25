import type { Mission } from "../types";
import { bearBooks } from "./bear-books";
import { cabinRollCall } from "./cabin-roll-call";
import { doublePancakes } from "./double-pancakes";
import { helpDesk } from "./help-desk";
import { judgeTheBots } from "./judge-the-bots";
import { loopDeLoop } from "./loop-de-loop";
import { lunchRush } from "./lunch-rush";
import { missingReadings } from "./missing-readings";
import { neverAgain } from "./never-again";
import { saysWho } from "./says-who";
import { whoSaidBears } from "./who-said-bears";
import { yesterdaysSunshine } from "./yesterdays-sunshine";

export const MISSIONS: Mission[] = [
  lunchRush, cabinRollCall, doublePancakes,
  loopDeLoop, missingReadings, neverAgain,
  yesterdaysSunshine, whoSaidBears,
  bearBooks, saysWho, judgeTheBots,
  helpDesk,
];

export function missionById(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.id === id);
}

export function nextMission(id: string): Mission | undefined {
  const i = MISSIONS.findIndex((m) => m.id === id);
  return MISSIONS[i + 1];
}

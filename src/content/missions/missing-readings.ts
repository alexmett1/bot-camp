import { rng } from "@/engine/rng";
import type { Mission, PyCase } from "../types";

const AVERAGE_BUGGY = `def average_temp(readings):
    total = 0
    for r in readings:
        total += r
    return round(total / len(readings), 1)`;

function freshReadings(seed: number): PyCase[] {
  const r = rng(seed * 101 + 9);
  const make = (n: number) => Array.from({ length: n }, () => (r.next() < 0.3 ? null : r.int(-2, 31)));
  return [{ args: [make(r.int(4, 7))] }, { args: [[r.int(10, 25), null, 0]] }];
}

function freshRain(seed: number): PyCase[] {
  const r = rng(seed * 59 + 2);
  const make = (n: number) => Array.from({ length: n }, () => (r.next() < 0.3 ? null : r.int(0, 12)));
  return [{ args: [make(r.int(5, 8))] }, { args: [[null, 0, null]] }];
}

export const missingReadings: Mission = {
  id: "missing-readings",
  number: 5,
  title: "Missing Readings",
  bot: "sunny",
  skill: "py-debug",
  skillLabel: "Python · debugging",
  blurb: "One missing sensor reading crashes Sunny's forecast.",
  teaser: "Sunny the weather bot crashed at breakfast because one thermometer had no reading.",
  reward: { partId: "antenna-umbrella", name: "Umbrella antenna", description: "Keeps Dot dry when the data has gaps." },
  demonstrates: {
    independent: "You fixed a function so it handles missing data correctly. That meant skipping the gaps without mistaking a real 0 for a gap, and covering the case with no data at all, on inputs you'd never seen.",
    assisted: "You can handle None in a list with guidance. The next step is spotting edge cases (0, empty) before the checker does.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "Sunny crashed at breakfast",
      body: "",
      paragraphs: [
        "Sunny, the weather bot, averages readings from the camp's thermometers every morning.",
        "Today the lakeside sensor's battery died, so its reading came through as None. Sunny's forecast screen just says ERROR.",
        "Campers still need a temperature. Read the code and the error, then fix it.",
      ],
      cta: "Look at the code",
      mood: "worried",
      exhibit: { type: "code", code: AVERAGE_BUGGY, caption: "Sunny's average_temp (Python)" },
    },
    {
      kind: "py-predict",
      id: "read-error",
      title: "Predict the crash",
      body: "This program calls average_temp with one missing reading and prints the name of any error. Predict what it prints: a number, or the error's type name.",
      task: {
        program: () => ({
          code: `${AVERAGE_BUGGY}

try:
    print(average_temp([21, None, 19]))
except Exception as e:
    print(type(e).__name__)`,
          note: "One reading is None.",
        }),
        insight: "total += r with r = None means adding a number and None, which Python refuses: TypeError. The error message names the two types involved, which tells you exactly which line and which value broke.",
        hints: [
          "Walk the loop: what is total after 21? What happens on the next value?",
          "Python can't add an int and None. Which kind of error is a wrong-type problem?",
          "It's a TypeError: the wrong type of value reached the + operation. The full message would say: int and NoneType.",
        ],
      },
    },
    {
      kind: "py-fix",
      id: "fix",
      title: "Fix average_temp",
      body: "Make Sunny skip missing readings. Check tries thermometer days you haven't seen, including tricky ones.",
      task: {
        request: "Return the average of the readings that exist, rounded to 1 decimal. Skip None. A reading of 0 is a real temperature. If no readings exist, return None.",
        starterCode: AVERAGE_BUGGY,
        referenceCode: `def average_temp(readings):
    real = [r for r in readings if r is not None]
    if not real:
        return None
    return round(sum(real) / len(real), 1)`,
        functionName: "average_temp",
        visibleCases: [{ args: [[21, null, 19]] }, { args: [[18, 20, 22]] }],
        hidden: [
          { args: [[0, 10]], note: "a freezing 0° reading" },
          { args: [[null, null]], note: "every sensor dead" },
          { args: [[]], note: "no sensors reported" },
          { args: [[null, 15]] },
          { args: [[-3, null, 4, 5]] },
        ],
        fresh: freshReadings,
        hints: [
          "Two problems hide here: adding None, and dividing by how many readings there are.",
          "If you skip a None, it also shouldn't count toward len(…). And `if not r` would also skip a real 0. Test for None explicitly.",
          "Build a list of the readings that are not None; if it's empty return None, otherwise average that list.",
        ],
      },
    },
    {
      kind: "py-fix",
      id: "fresh-rain",
      fresh: true,
      title: "Fresh bug: the wettest hour",
      body: "A different function with the same kind of bug, and hints closed. Make it handle missing readings correctly.",
      task: {
        request: "Return the index (0-based) of the hour with the most rain. Skip None. If two hours tie, return the earlier one. If no readings exist, return None.",
        starterCode: `def wettest_hour(rain):
    best = 0
    for hour in range(len(rain)):
        if rain[hour] > rain[best]:
            best = hour
    return best`,
        referenceCode: `def wettest_hour(rain):
    best = None
    for hour, mm in enumerate(rain):
        if mm is None:
            continue
        if best is None or mm > rain[best]:
            best = hour
    return best`,
        functionName: "wettest_hour",
        visibleCases: [{ args: [[2, 5, null, 1]] }],
        hidden: [
          { args: [[null, 3, 3]], note: "a tie after a missing hour" },
          { args: [[null, null]] },
          { args: [[]] },
          { args: [[0, 0, 0]], note: "a dry day" },
          { args: [[4, null, 9, 9, 2]] },
        ],
        fresh: freshRain,
        hints: [
          "What happens when rain[best] or rain[hour] is None? And what should best start as when the first hour is missing?",
          "Skip missing hours. Start with \"no best yet\" (None) instead of hour 0, and only compare real numbers.",
          "Loop over the hours; continue on None; if best is None or this hour's rain is greater, update best. Return best.",
        ],
      },
    },
  ],
};

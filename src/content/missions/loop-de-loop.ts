import { rng } from "@/engine/rng";
import type { Mission, PyPredictTask } from "../types";

const LAP_CALLS_BUGGY = `def lap_calls(total):
    calls = []
    for lap in range(1, total):
        calls.append(f"Lap {lap} of {total}")
    calls.append("Finish!")
    return calls`;

const workedProgram = `${LAP_CALLS_BUGGY}

for call in lap_calls(3):
    print(call)`;

/** A fresh loop to trace: same ideas (range bounds, accumulators, conditions), new numbers each time. */
export function freshLoop(seed: number): { code: string; note: string } {
  const r = rng(seed * 7919 + 3);
  const kind = seed % 3;
  if (kind === 0) {
    const pts = Array.from({ length: r.int(3, 4) }, () => r.int(1, 9));
    return {
      note: "Tally keeps a running score for the canoe relay.",
      code: `score = 0
for points in [${pts.join(", ")}]:
    score = score + points
    print(score)`,
    };
  }
  if (kind === 1) {
    const start = r.int(0, 3), stop = start + r.int(5, 9), step = r.int(2, 3), k = r.int(2, 5);
    return {
      note: "Tally calls out paddle counts.",
      code: `for i in range(${start}, ${stop}, ${step}):
    print(i * ${k})`,
    };
  }
  const words = r.shuffle(["oar", "canoe", "lake", "paddle", "dock", "life jacket", "rope", "kayak"]).slice(0, 4);
  const n = r.int(3, 5);
  return {
    note: "Tally counts long gear names on the checklist.",
    code: `count = 0
for item in ${JSON.stringify(words).replace(/,/g, ", ")}:
    if len(item) > ${n}:
        count += 1
    print(item, count)`,
  };
}

const workedTask: PyPredictTask = {
  program: () => ({ code: workedProgram, note: "This is Tally's announcer code, called for a 3-lap race." }),
  insight: "range(1, total) starts at 1 and stops before total, so for total = 3 it gives 1 and 2, never 3. That's the missing lap. The loop body runs once per number range produces, and \"Finish!\" is appended after the loop ends.",
  hints: [
    "Write down every value lap takes, one per line, before thinking about what gets printed.",
    "range(a, b) counts from a up to, but not including, b.",
    "range(1, 3) gives 1, 2. Each value produces one \"Lap … of 3\" line, then \"Finish!\" is added once.",
  ],
};

const freshTask: PyPredictTask = {
  program: (seed) => freshLoop(seed),
  insight: "Trace it like a table: one row per pass through the loop, one column per variable. Print happens inside the loop, so you get one line per pass.",
  hints: [
    "Make a little table: each pass through the loop is one row. Track every variable that changes.",
    "Watch where print is: inside the loop means one line per pass. For range(a, b, step), the last value is the biggest one below b.",
    "Go pass by pass: update the variable first, then write the line print produces with that value.",
  ],
};

export const loopDeLoop: Mission = {
  id: "loop-de-loop",
  number: 4,
  title: "Loop-de-Loop",
  bot: "tally",
  skill: "py-read",
  skillLabel: "Python · reading loops",
  blurb: "Tally yelled “Finish!” with a lap still to go.",
  teaser: "Tally the scorekeeper announced the end of the canoe race one lap early. The canoes kept paddling.",
  reward: { partId: "visor-scoreboard", name: "Scoreboard visor", description: "Tiny scrolling numbers across Dot's face." },
  demonstrates: {
    independent: "You traced a loop you'd never seen, line by line, and predicted its exact output with no hints. That's the skill behind reading any unfamiliar code.",
    assisted: "You can trace a loop with a nudge. Tomorrow, try building the pass-by-pass table before you look at hints.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "“Finish!” …one lap early",
      body: "",
      paragraphs: [
        "Tally, the scorekeeper bot, announces every lap of the 3-lap canoe race.",
        "It called “Lap 1”, then “Lap 2”, then “Finish!” while the canoes were still paddling their third lap.",
        "Tally runs the Python below. You'll read it, predict exactly what it prints, then fix it.",
      ],
      cta: "Read Tally's code",
      mood: "worried",
      exhibit: { type: "code", code: LAP_CALLS_BUGGY, caption: "Tally's announcer (Python)" },
    },
    {
      kind: "py-predict",
      id: "predict",
      title: "Predict what Tally announces",
      body: "Type exactly what you think this prints, one line per line of output. Then run it in real Python and compare.",
      task: workedTask,
    },
    {
      kind: "py-fix",
      id: "fix",
      title: "Fix the lap count",
      body: "Make lap_calls return one call per lap (1 through total), then \"Finish!\". Check runs it on races you haven't seen, including a 0-lap race.",
      task: {
        request: "For a race of total laps, return [\"Lap 1 of total\", …, \"Lap total of total\", \"Finish!\"].",
        starterCode: LAP_CALLS_BUGGY,
        referenceCode: `def lap_calls(total):
    return [f"Lap {lap} of {total}" for lap in range(1, total + 1)] + ["Finish!"]`,
        functionName: "lap_calls",
        visibleCases: [{ args: [3] }, { args: [1] }],
        hidden: [{ args: [0], note: "a race with no laps" }, { args: [5] }, { args: [2] }],
        fresh: (seed) => [{ args: [6 + (seed % 4)] }],
        hints: [
          "Compare the output for 3 laps with what it should be. Which lap is missing?",
          "range's stop value is excluded. To include total, the stop has to be one more than total.",
          "Change range(1, total) so its last value is total itself.",
        ],
      },
    },
    {
      kind: "py-predict",
      id: "fresh-loop",
      fresh: true,
      title: "Fresh loop: predict it cold",
      body: "A loop you haven't seen. Predict its output exactly. No Run button until you commit. If you miss, you'll see where, and get a new loop to try.",
      task: freshTask,
    },
  ],
};

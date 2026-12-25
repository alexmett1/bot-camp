import type { Mission } from "../types";

const SPLIT_BUGGY = `def split_into_canoes(campers, seats):
    canoes = []
    for i in range(0, len(campers) - seats + 1, seats):
        canoes.append(campers[i:i + seats])
    return canoes`;
const SPLIT_FIXED = `def split_into_canoes(campers, seats):
    canoes = []
    for i in range(0, len(campers), seats):
        canoes.append(campers[i:i + seats])
    return canoes`;
const SPLIT_MUTANT = `def split_into_canoes(campers, seats):
    canoes = []
    for i in range(0, len(campers), seats):
        canoes.append(campers[i:i + seats])
    return canoes[:-1] if len(canoes) > 2 else canoes`;

const LATE_FIXED = `def late_campers(checkins, curfew):
    return [name for name, time in checkins if time > curfew]`;
const LATE_BUGGY = `def late_campers(checkins, curfew):
    return [name for name, time in checkins if time >= curfew]`;
const LATE_MUTANT_LAST = `def late_campers(checkins, curfew):
    return [name for name, time in checkins[:-1] if time > curfew]`;
const LATE_MUTANT_TIMES = `def late_campers(checkins, curfew):
    return [time for name, time in checkins if time > curfew]`;

export const neverAgain: Mission = {
  id: "never-again",
  number: 6,
  title: "Never Again",
  bot: "patch",
  skill: "py-test",
  skillLabel: "Python · regression tests",
  blurb: "Eve was left on the dock. Patch wants a test so it never happens again.",
  teaser: "Patch the repair bot fixed the canoe bug, but wants proof it can never sneak back in.",
  reward: { partId: "badge-wrench", name: "Wrench badge", description: "For bots who leave a test behind every fix." },
  demonstrates: {
    independent: "You wrote tests that pass on correct code and fail on several different bugs, including a boundary case. A test is only worth keeping if it can fail.",
    assisted: "You can write a test that catches a bug once you know where to look. Next: finding the boundary (exactly equal, last item) yourself.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "Eve was left on the dock",
      body: "",
      paragraphs: [
        "Five campers lined up for canoes with 2 seats each. Two canoes paddled off. Eve was left standing on the dock.",
        "Patch, the repair bot, already knows the fix. But bugs like this sneak back in when someone edits the code later.",
        "Patch's rule: every fix comes with a regression test, a test that fails on the buggy code and passes on the fixed code.",
      ],
      cta: "See the buggy code",
      mood: "worried",
      exhibit: { type: "code", code: SPLIT_BUGGY, caption: "split_into_canoes, the buggy version (Python)" },
    },
    {
      kind: "py-test",
      id: "first-test",
      title: "Finish Patch's test",
      body: "A test calls the function with a small, specific input and asserts the exact result. Fill in the expected value. Check runs your test on the fixed code (must pass) and the buggy code (must fail).",
      task: {
        request: "Complete the test so it catches the dropped-camper bug.",
        shownCode: SPLIT_BUGGY,
        bugReport: "With 5 campers and 2 seats, only 4 campers got a canoe.",
        starterTest: `def test_everyone_gets_a_seat():
    canoes = split_into_canoes(["Ana", "Ben", "Cal"], 2)
    assert canoes == ___`,
        variants: [
          { name: "fixed", role: "correct", code: SPLIT_FIXED, label: "the fixed version" },
          { name: "buggy", role: "buggy", code: SPLIT_BUGGY, label: "the buggy version" },
        ],
        hints: [
          "With 3 campers and 2 seats, how many canoes should there be, and who sits in each?",
          "The expected value is a list of lists, e.g. [[…], […]]. The last canoe can have fewer people.",
          "Replace ___ with the list of canoes: first canoe has Ana and Ben; the second has Cal alone.",
        ],
      },
    },
    {
      kind: "py-test",
      id: "own-test",
      title: "Write a test that catches more",
      body: "Patch found another version of the code that passes your first test but still leaves someone behind when there are many canoes. Write tests that catch both bugs.",
      task: {
        request: "Write one or more test_ functions that pass on the fixed code and fail on both broken versions.",
        shownCode: SPLIT_FIXED,
        bugReport: "Two broken versions exist: one drops a final half-full canoe, the other drops the last canoe when there are more than 2.",
        starterTest: `def test_everyone_gets_a_seat():
    canoes = split_into_canoes(["Ana", "Ben", "Cal"], 2)
    assert canoes == [["Ana", "Ben"], ["Cal"]]

def test_`,
        variants: [
          { name: "fixed", role: "correct", code: SPLIT_FIXED, label: "the fixed version" },
          { name: "buggy", role: "buggy", code: SPLIT_BUGGY, label: "the half-full-canoe bug" },
          { name: "mutant", role: "buggy", code: SPLIT_MUTANT, label: "the many-canoes bug" },
        ],
        hints: [
          "Your first test uses 2 canoes. What changes when there are 3 or more?",
          "Add a second test with enough campers to fill at least 3 canoes, and assert the whole list.",
          "e.g. 6 campers, 2 seats → 3 canoes. Write out the exact expected list of lists.",
        ],
      },
    },
    {
      kind: "py-test",
      id: "fresh-test",
      fresh: true,
      title: "Fresh bug: the curfew report",
      body: "A different function and a new bug report. Write tests from scratch. Hints are closed.",
      task: {
        request: "Write tests for late_campers that pass on the correct version and catch every broken one.",
        shownCode: LATE_BUGGY,
        bugReport: "Camp rule: you're late only if you check in AFTER curfew. Mei checked in at exactly 21:00 (curfew) and was marked late. Patch also suspects other versions floating around. One forgets the last check-in, one returns times instead of names.",
        starterTest: `def test_`,
        variants: [
          { name: "fixed", role: "correct", code: LATE_FIXED, label: "the correct version" },
          { name: "buggy", role: "buggy", code: LATE_BUGGY, label: "the exactly-at-curfew bug" },
          { name: "last", role: "buggy", code: LATE_MUTANT_LAST, label: "the forgets-the-last-check-in bug" },
          { name: "times", role: "buggy", code: LATE_MUTANT_TIMES, label: "the returns-times bug" },
        ],
        hints: [
          "Each broken version fails on a different kind of input. Think of one small input that would expose each.",
          "Include someone at exactly the curfew time, and make the last person in the list late. Check the result contains names.",
          "e.g. checkins = [(\"Mei\", \"21:00\"), (\"Bo\", \"21:15\")], curfew \"21:00\" → [\"Bo\"].",
        ],
      },
    },
  ],
};

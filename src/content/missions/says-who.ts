import type { Mission } from "../types";

export const saysWho: Mission = {
  id: "says-who",
  number: 10,
  title: "Says Who?",
  bot: "paige",
  skill: "ai-grounding",
  skillLabel: "AI · grounding",
  blurb: "Paige's answer sounds great. Two sentences aren't in any source.",
  teaser: "Paige now retrieves the right passages. But its answer still says things no passage says.",
  reward: { partId: "antenna-quill", name: "Quill antenna", description: "For bots who can say where every sentence came from." },
  demonstrates: {
    independent: "You checked an AI answer sentence by sentence against its sources, caught claims that sounded right but had no support, and cited the passage behind each supported one.",
    assisted: "You can spot an unsupported claim with a nudge. Next: catching the subtle ones, a true fact with a made-up reason attached.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "A confident, partly invented answer",
      body: "",
      paragraphs: [
        "Paige retrieved three good passages and wrote an answer. It's fluent, friendly, and confident.",
        "A camper followed it and showed up at the dining hall lockers at 10 pm. They were locked.",
        "Paige's answers here are simulated: pre-written to behave the way real language models often do. Your job is to check each sentence against the sources.",
      ],
      cta: "Check Paige's answer",
      mood: "worried",
      exhibit: {
        type: "chat",
        lines: [
          { who: "Camper", text: "Can I keep snacks in my cabin if they're sealed?" },
          { who: "Paige (simulated)", text: "No, food isn't allowed in cabins, even sealed. Bears can smell food through sealed plastic. You can pick up your snacks from the dining hall lockers any time, day or night. Most campers keep a small snack under their bunk without any problems." },
        ],
      },
    },
    {
      kind: "label",
      id: "check",
      title: "Which sentences are supported?",
      body: "Label each sentence of Paige's answer. If a passage supports it, cite that passage.",
      task: {
        question: "Can I keep snacks in my cabin if they're sealed?",
        intro: "Supported means a source passage actually says it. Sounding plausible doesn't count, and neither does common sense.",
        labels: [
          { id: "sup", label: "Supported" },
          { id: "uns", label: "Not supported" },
        ],
        requireCitation: "sup",
        sources: [
          { id: "s-cabin", title: "Cabin Rules: Snacks and Food", text: "No food may be kept in cabins, sealed or not. Store snacks in the dining hall lockers, labeled with your name." },
          { id: "s-smell", title: "Bear-Proof Food Storage", text: "Bears can smell food through sealed plastic bags and containers. Use the locking metal lockers at night." },
          { id: "s-hours", title: "Dining Hall Hours", text: "The dining hall and its lockers are open from 7 am to 9 pm." },
        ],
        items: [
          { id: "a1", text: "No, food isn't allowed in cabins, even sealed.", label: "sup", cite: ["s-cabin"], why: "Cabin Rules says no food in cabins, sealed or not." },
          { id: "a2", text: "Bears can smell food through sealed plastic.", label: "sup", cite: ["s-smell"], why: "Bear-Proof Food Storage says exactly this." },
          { id: "a3", text: "You can pick up your snacks from the dining hall lockers any time, day or night.", label: "uns", why: "The hours passage says the lockers are open 7 am to 9 pm, so the source contradicts this." },
          { id: "a4", text: "Most campers keep a small snack under their bunk without any problems.", label: "uns", why: "No passage says this. It's an invented, and risky, claim." },
        ],
        hints: [
          "For each sentence, find the exact passage that says it. If you can't point to one, it's not supported.",
          "Check the details: “any time, day or night” is a specific claim about hours.",
          "Two sentences match a passage closely. One contradicts the hours passage. One appears in no passage at all.",
        ],
      },
    },
    {
      kind: "label",
      id: "fresh-check",
      fresh: true,
      title: "Fresh answer: the Sunday swim",
      body: "A new question, new sources, a new simulated answer. Hints are closed. One claim attaches a made-up reason to a true fact.",
      task: {
        question: "Is the swim dock open on Sunday?",
        intro: "Label every sentence and cite the passage behind each supported one.",
        labels: [
          { id: "sup", label: "Supported" },
          { id: "uns", label: "Not supported" },
        ],
        requireCitation: "sup",
        sources: [
          { id: "w-sched", title: "Waterfront Schedule", text: "Swim dock open Monday to Saturday, 10 am – 5 pm. Closed Sundays for maintenance." },
          { id: "w-guards", title: "Lifeguard Roster", text: "Sunday: no lifeguard scheduled. Monday–Saturday: two lifeguards on duty." },
          { id: "w-temp", title: "Lake Conditions Log", text: "Saturday 07:15: water temperature 22°C." },
        ],
        items: [
          { id: "b1", text: "The swim dock is closed on Sundays.", label: "sup", cite: ["w-sched"], why: "The schedule says closed Sundays." },
          { id: "b2", text: "That's because no lifeguard is on duty that day.", label: "uns", why: "True that no lifeguard is scheduled, but the schedule gives the reason: maintenance. The 'because' is invented." },
          { id: "b3", text: "It reopens on Monday at 10 am.", label: "sup", cite: ["w-sched"], why: "Open Monday to Saturday from 10 am." },
          { id: "b4", text: "The water was 21°C last Sunday.", label: "uns", why: "The only reading is Saturday's 22°C. Nothing about Sunday." },
        ],
        hints: [
          "Check each sentence's specific details (days, times, numbers, reasons) against the passages.",
          "Two true facts in two passages don't mean one caused the other.",
          "Watch the 'because' and the temperature. Are both actually stated?",
        ],
      },
    },
  ],
};

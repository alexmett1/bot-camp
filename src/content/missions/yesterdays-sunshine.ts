import type { Mission, SourceDoc } from "../types";

const docsTrip: SourceDoc[] = [
  {
    id: "wx-mon", title: "Morning Weather Report", kind: "Weather report", date: "Mon, July 7, 07:00", author: "Sunny (weather bot)",
    passages: [
      { id: "wx-mon-1", text: "Clear skies expected all day today." },
      { id: "wx-mon-2", text: "High of 27°C, light breeze from the west." },
    ],
  },
  {
    id: "ranger-tue", title: "Ranger Station Bulletin", kind: "Official bulletin", date: "Tue, July 8, 06:30", author: "Ranger Okafor",
    passages: [
      { id: "ranger-tue-1", text: "Thunderstorms are expected today between 1 pm and 4 pm." },
      { id: "ranger-tue-2", text: "All lake activities are suspended while a storm warning is in effect." },
      { id: "ranger-tue-3", text: "Morning activities may continue as planned." },
    ],
  },
  {
    id: "schedule", title: "Camp Activity Schedule", kind: "Schedule", date: "Tue, July 1", author: "Camp office",
    passages: [
      { id: "schedule-1", text: "Canoe trip: Tuesday, July 8, 2 pm, departing from the main dock." },
      { id: "schedule-2", text: "Trips are cancelled or moved if a storm warning covers the trip time." },
    ],
  },
  {
    id: "chat", title: "Cabin group chat", kind: "Camper messages", date: "Tue, July 8, 08:10", author: "Theo (camper)",
    passages: [{ id: "chat-1", text: "my weather app literally says sunny all week lol" }],
  },
];

const docsSwim: SourceDoc[] = [
  {
    id: "lake-wed", title: "Lake Conditions Log", kind: "Measurement log", date: "Wed, July 9, 07:15", author: "Waterfront staff",
    passages: [
      { id: "lake-wed-1", text: "Water temperature at the swim dock: 21°C." },
      { id: "lake-wed-2", text: "Water is clear; no algae observed." },
    ],
  },
  {
    id: "lake-thu", title: "Lake Conditions Log", kind: "Measurement log", date: "Thu, July 10, 07:20", author: "Waterfront staff",
    passages: [
      { id: "lake-thu-1", text: "Overnight storm. Water is murky near the shore." },
      { id: "lake-thu-2", text: "Thermometer at the swim dock is broken; no temperature recorded today." },
    ],
  },
  {
    id: "swim-rules", title: "Swim Test Rules", kind: "Policy", date: "Mon, June 30", author: "Camp director",
    passages: [
      { id: "swim-rules-1", text: "Swim tests require a water temperature of at least 20°C, measured the same morning." },
      { id: "swim-rules-2", text: "Tests are postponed when water clarity is poor." },
    ],
  },
  {
    id: "sunny-thu", title: "Sunny's Daily Forecast", kind: "Weather bot output (simulated)", date: "Thu, July 10, 07:30", author: "Sunny (weather bot)",
    passages: [{ id: "sunny-thu-1", text: "Lake water is 21°C — perfect for swim tests!" }],
  },
];

export const yesterdaysSunshine: Mission = {
  id: "yesterdays-sunshine",
  number: 7,
  title: "Yesterday's Sunshine",
  bot: "sunny",
  skill: "evidence-dates",
  skillLabel: "Evidence · dated sources",
  blurb: "Sunny promised sunshine using Monday's report. It's Tuesday.",
  teaser: "Sunny the weather bot is confidently forecasting sunshine for the canoe trip, using yesterday's report.",
  reward: { partId: "paint-sunset", name: "Sunset paint job", description: "A warm orange coat, freshly dated." },
  demonstrates: {
    independent: "You checked the date and authority of each source, and on a fresh case recognised that the evidence wasn't enough to decide. Saying \"we don't know yet\" is a real answer.",
    assisted: "You can pick the most recent relevant source with a nudge. Next: noticing when no source actually answers the question.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "Sunny says: sunshine all day!",
      body: "",
      paragraphs: [
        "It's Tuesday morning. Sunny announces: “Clear skies all day, perfect for the 2 pm canoe trip!”",
        "Sunny is very confident. But Sunny got that forecast from a report and didn't check when it was written.",
        "The camp's documents are below. They're fictional, written for this game. Each one has a date and an author.",
      ],
      cta: "Read the documents",
      mood: "neutral",
      exhibit: { type: "docs", docs: docsTrip },
    },
    {
      kind: "evidence",
      id: "trip",
      title: "Should the canoe trip go?",
      body: "Decide, then tap the passage that supports your decision. Check every date: which source is about today?",
      task: {
        question: "It's Tuesday, July 8. Should the 2 pm canoe trip go ahead?",
        docs: docsTrip,
        options: [
          { id: "go", label: "Yes, go ahead as planned" },
          { id: "cancel", label: "No, cancel or move it" },
          { id: "unknown", label: "Not enough evidence to decide" },
        ],
        answer: "cancel",
        citations: ["ranger-tue-1", "ranger-tue-2", "schedule-2"],
        whyNot: {
          go: "That trusts Monday's report, which describes Monday, and a camper's phone app. Today's official bulletin says storms from 1 to 4 pm.",
          unknown: "There is a dated, official source about today that covers 2 pm. That's enough to decide.",
        },
        explanation: "Tuesday's ranger bulletin is the newest official source, and it covers the trip time. Monday's report was accurate, for Monday.",
        explainPrompt: "In one sentence: why does Monday's report not count?",
        hints: [
          "Line the sources up by date. Which ones were written on the day of the trip?",
          "Monday's report is about Monday. The camper chat isn't an official forecast. What does Tuesday's bulletin say about 2 pm?",
          "The ranger bulletin (Tue 06:30) puts storms at 1–4 pm and suspends lake activities. The schedule says trips move if a storm warning covers them.",
        ],
      },
    },
    {
      kind: "evidence",
      id: "swim",
      fresh: true,
      title: "Fresh case: Thursday swim tests",
      body: "New day, new documents, hints closed. Sometimes the honest answer is that the evidence isn't there yet.",
      task: {
        question: "It's Thursday, July 10. Do the sources show that swim tests can run this morning?",
        docs: docsSwim,
        options: [
          { id: "yes", label: "Yes, conditions meet the rules" },
          { id: "no", label: "No, the water is too cold" },
          { id: "unknown", label: "Not enough evidence: today's conditions aren't confirmed" },
        ],
        answer: "unknown",
        citations: [],
        whyNot: {
          yes: "The 21°C reading is from Wednesday, and Sunny's forecast repeats it. The rules need a same-morning measurement, and today's thermometer is broken.",
          no: "Nothing says the water is cold today. There's simply no measurement for today.",
        },
        explanation: "The rule needs a temperature measured this morning. Thursday's log says none was recorded, and the water is murky. Sunny's 21°C is Wednesday's number, re-announced. The right move is to measure first.",
        explainPrompt: "What would you need to see to change your answer to Yes?",
        hints: [
          "What exactly does the swim rule require, and when must it be measured?",
          "Check where Sunny's 21°C comes from. Is there any temperature measured on Thursday?",
          "Thursday's log has no temperature (thermometer broken) and murky water. The 21°C is Wednesday's. No source confirms today.",
        ],
      },
    },
  ],
};

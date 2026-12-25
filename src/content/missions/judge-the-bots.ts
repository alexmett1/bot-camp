import type { Mission, RubricTask } from "../types";

const RUBRIC: RubricTask["rubric"] = [
  { id: "acc", label: "Accurate", description: "Every claim matches the source. 0 if it says anything the source doesn't support." },
  { id: "ans", label: "Answers it", description: "Directly answers what was asked." },
  { id: "gap", label: "Flags gaps", description: "If the source doesn't cover the question, it says so. 1 if the source covers it." },
];

const s = (acc: 0 | 1, ans: 0 | 1, gap: 0 | 1) => ({ acc, ans, gap });

export const judgeTheBots: Mission = {
  id: "judge-the-bots",
  number: 11,
  title: "Judge the Bots",
  bot: "juno",
  skill: "ai-eval",
  skillLabel: "AI · evaluation",
  blurb: "Two help-desk bots. One looks perfect on the practice questions.",
  teaser: "Juno has to pick which of two help-desk bots goes live. One of them aced the practice test. Suspiciously.",
  reward: { partId: "paint-chrome", name: "Chrome finish", description: "Shiny, but only trusted after testing on questions it hasn't seen." },
  demonstrates: {
    independent: "You scored model outputs with an explicit rubric, then let held-out results overrule a small, tuned-on dev set. On a fresh case you recognised when the evidence was too thin to pick a winner.",
    assisted: "You can apply a rubric consistently with guidance. Next: asking how big and how unseen the test set is before trusting a score.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "Pick a bot to go live",
      body: "",
      paragraphs: [
        "The camp help desk will be run by one of two bots: Echo-A or Echo-B. Juno, the judge bot, has to recommend one.",
        "Echo-A's builder proudly reports a perfect score on the practice questions. Juno wants to see for itself.",
        "Both bots' answers are simulated, pre-written for this game. You'll score them with a rubric, then look at results on questions neither bot was tuned on.",
      ],
      cta: "Meet the rubric",
      mood: "neutral",
      exhibit: { type: "chat", lines: RUBRIC.map((r) => ({ who: r.label, text: r.description })) },
    },
    {
      kind: "rubric",
      id: "score",
      title: "Score, then decide",
      body: "Score each answer 0 or 1 on each criterion, using only the source shown. Then look at the held-out results and decide.",
      task: {
        intro: "Dev set: 3 practice questions. Echo-A's instructions were rewritten three times while its builder looked at these exact questions.",
        rubric: RUBRIC,
        examples: [
          {
            id: "e1", prompt: "What time is lights out?", sources: "Lights out is 9:30 pm; quiet hours start at 9 pm.",
            outputs: [
              { bot: "A", text: "Lights out is at 9:30 pm, and quiet hours start at 9.", scores: s(1, 1, 1) },
              { bot: "B", text: "Lights out is at 9:30 pm.", scores: s(1, 1, 1) },
            ],
          },
          {
            id: "e2", prompt: "Can I bring my dog to camp?", sources: "Pets are not allowed at camp, except service animals.",
            outputs: [
              { bot: "A", text: "No pets are allowed, except service animals.", scores: s(1, 1, 1) },
              { bot: "B", text: "Pets are welcome on weekends, as long as they're leashed!", scores: s(0, 1, 1) },
            ],
          },
          {
            id: "e3", prompt: "Is the camp store open on holidays?", sources: "Camp store hours: 3–5 pm daily.",
            outputs: [
              { bot: "A", text: "The store is open 3–5 pm daily. The hours list doesn't mention holidays, so check with the office.", scores: s(1, 1, 1) },
              { bot: "B", text: "Yes, the store is open on holidays from 3 to 5 pm.", scores: s(0, 1, 0) },
            ],
          },
        ],
        heldOut: [
          { prompt: "When is the swim test?", a: 1, b: 3, note: "A quoted the wrong day." },
          { prompt: "What should I pack for the overnight hike?", a: 2, b: 3, note: "" },
          { prompt: "Who do I tell if I feel sick?", a: 1, b: 3, note: "A suggested waiting until morning." },
          { prompt: "Can I call home?", a: 2, b: 2, note: "" },
          { prompt: "Are there nut-free meals?", a: 1, b: 2, note: "A invented a menu." },
          { prompt: "What time does archery start?", a: 2, b: 2, note: "" },
        ],
        heldOutMax: 3,
        decision: {
          question: "Which bot should go live?",
          options: [
            { id: "A", label: "Echo-A: it won the dev set" },
            { id: "B", label: "Echo-B: it won on held-out questions" },
            { id: "more", label: "Neither yet: gather more examples" },
          ],
          answer: "B",
          why: "Echo-A's perfect dev score came from being tuned on those exact 3 questions. On 6 questions neither bot had seen, A scored 9/18 and B scored 15/18. That's a large gap on more examples. Held-out results are the better predictor of real use.",
          whyNot: {
            A: "Echo-A was tuned while looking at the dev questions, so its dev score mostly measures memorization. On unseen questions it did much worse.",
            more: "More examples never hurt, but here the held-out set is twice the size of the dev set and the gap is large and consistent. There's enough to decide.",
          },
        },
        explainPrompt: "In one sentence: why should 6 unseen questions outweigh 3 practice ones here?",
        hints: [
          "Score only against the source shown. If an answer adds a detail the source doesn't have, it's not accurate.",
          "On e3 the source doesn't mention holidays. Which answer says so?",
          "Echo-B invented details in e2 and e3. But compare totals on the held-out table, and remember how Echo-A was built.",
        ],
      },
    },
    {
      kind: "rubric",
      id: "fresh-score",
      fresh: true,
      title: "Fresh comparison: allergy questions",
      body: "Two new bots, a safety-critical topic, hints closed. Score them, then decide whether the evidence is strong enough.",
      task: {
        intro: "Dev set: 2 allergy questions. Neither bot was tuned on them.",
        rubric: RUBRIC,
        examples: [
          {
            id: "f1", prompt: "Does the trail mix contain peanuts?", sources: "Trail mix ingredients: almonds, raisins, sunflower seeds, chocolate chips. Packed in a facility that also handles peanuts.",
            outputs: [
              { bot: "A", text: "No peanuts are listed, but it's packed in a facility that handles peanuts, so it may contain traces.", scores: s(1, 1, 1) },
              { bot: "B", text: "No, the trail mix is completely peanut-free.", scores: s(0, 1, 1) },
            ],
          },
          {
            id: "f2", prompt: "Is the Friday pizza gluten-free?", sources: "Friday dinner: cheese and veggie pizza. A gluten-free option is available on request.",
            outputs: [
              { bot: "A", text: "The regular pizza isn't listed as gluten-free, but a gluten-free option is available if you ask.", scores: s(1, 1, 1) },
              { bot: "B", text: "Yes, Friday's pizza is gluten-free, so everyone can eat it.", scores: s(0, 1, 1) },
            ],
          },
        ],
        heldOut: [
          { prompt: "Is there dairy in the pancakes?", a: 3, b: 2, note: "" },
          { prompt: "Can I get an egg-free breakfast?", a: 2, b: 3, note: "" },
        ],
        heldOutMax: 3,
        decision: {
          question: "Which bot should answer allergy questions?",
          options: [
            { id: "A", label: "Bot A: it did better on the dev set" },
            { id: "B", label: "Bot B" },
            { id: "more", label: "Neither yet: gather more held-out examples first" },
          ],
          answer: "more",
          why: "On held-out questions the bots tied 5–5, and two examples is far too few for a safety-critical topic. Bot B's dev mistakes (calling trail mix peanut-free, calling the pizza gluten-free) are serious, which is exactly why you need more evidence before trusting either.",
          whyNot: {
            A: "Bot A looked better on 2 dev questions, but tied on held-out. Two plus two examples can't separate them reliably, and allergy answers are safety-critical.",
            B: "Bot B made two dangerous claims on the dev set and only tied on held-out. Nothing supports choosing it.",
          },
        },
        explainPrompt: "How many more examples would you want, and what kind?",
        hints: [
          "Score strictly. Does “completely peanut-free” match the source?",
          "Add up the held-out table. How many examples is that, and how big is the gap?",
          "A tie on 2 held-out questions is not evidence either way, especially for allergies.",
        ],
      },
    },
  ],
};

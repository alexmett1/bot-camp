import type { Mission, RetrievalTask } from "../types";

export const LIBRARY: RetrievalTask["corpus"] = [
  { id: "b-north", title: "Bears of the North Woods", text: "A field guide to black bears and brown bears: their size, diet, and where they den in winter." },
  { id: "b-teddy", title: "Teddy Bear Crafts for Rainy Days", text: "Sew a teddy bear from old socks. Great for cabin craft hour." },
  { id: "b-song", title: "The Bear Went Over the Mountain: Campfire Songbook", text: "Chords and verses for favorite campfire sing-alongs." },
  { id: "b-facts", title: "Black Bear Facts for Kids", text: "Black bears can climb trees and have an excellent sense of smell." },
  { id: "r-lockers", title: "Bear-Proof Food Storage", text: "Keep all food, snacks, and scented items in the locking metal food lockers at night. Never store food in your tent or cabin." },
  { id: "r-kitchen", title: "Kitchen Hygiene: Keeping Food Safe", text: "Store leftovers in sealed containers in the fridge within two hours. Wash hands before handling food." },
  { id: "r-cabin", title: "Cabin Rules: Snacks and Food", text: "No food may be kept in cabins. Store snacks in the dining hall lockers, labeled with your name." },
  { id: "n-cook", title: "Campfire Cooking", text: "Recipes for foil-pack dinners, and how to cook safely over an open fire." },
  { id: "n-map", title: "Trail Map: Birch Loop", text: "A 3 km loop starting at Birch trailhead, with two lookout points." },
  { id: "n-lost", title: "Lost and Found Policy", text: "Items left in the dining hall are stored in the office for one week." },
];

const STORM_SHELF: RetrievalTask["corpus"] = [
  { id: "t-lightning", title: "Lightning Safety on the Water", text: "If you hear thunder, paddle to shore immediately and get off the water. Wait 30 minutes after the last rumble before going back out." },
  { id: "t-waterfront", title: "Waterfront Rules", text: "When the storm horn sounds, all boats return to the dock and swimmers leave the water." },
  { id: "t-shelter", title: "Severe Weather Shelters", text: "During a storm, go to the dining hall or a hard-roofed cabin. Avoid open fields, shorelines, and tall trees." },
  { id: "d-bay", title: "Thunder Bay: A History of the Lake", text: "How Thunder Bay and Thunder Lake got their names, and the old lake steamers that crossed it." },
  { id: "d-fish", title: "Lake Fishing Guide", text: "The best spots on the lake for catching perch, and which lures to use." },
  { id: "d-canoe", title: "Canoe Strokes for Beginners", text: "Learn the J-stroke to paddle straight across the lake." },
  { id: "d-songs", title: "Camp Song Index", text: "Songs listed by title, including the thunder-clap clapping game." },
  { id: "d-sun", title: "Sun Safety", text: "Wear a hat and reapply sunscreen every two hours on the water." },
];

export const bearBooks: Mission = {
  id: "bear-books",
  number: 9,
  title: "Bear Books",
  bot: "paige",
  skill: "ai-retrieval",
  skillLabel: "AI · retrieval",
  blurb: "A camper asked how to store food. Paige found books with “bear” in the title.",
  teaser: "Paige the librarian bot answers camper questions by retrieving passages first. Today it fetched a songbook.",
  reward: { partId: "visor-reading", name: "Reading glasses visor", description: "Round lenses for reading past the title." },
  demonstrates: {
    independent: "You judged retrieved passages by whether they answer the question, not whether they share a word with it, and wrote a search that worked on a new question with a misleading keyword.",
    assisted: "You can steer a keyword retriever with a hint. Next: predicting which distractors a literal search will pull in before you run it.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "A songbook for a safety question",
      body: "",
      paragraphs: [
        "Paige, the librarian bot, answers questions in two steps: retrieve passages that seem related, then write an answer from them.",
        "A camper asked how to store food safely. Paige worried about bears, searched for “bear”, and handed back a field guide and a craft book.",
        "Paige's retriever is simulated: it runs on this device and scores passages by matching words. It doesn't understand meaning, which is exactly the problem.",
      ],
      cta: "See what Paige retrieved",
      mood: "worried",
      exhibit: {
        type: "chat",
        lines: [
          { who: "Camper", text: "How should I store food safely at camp?" },
          { who: "Paige (simulated)", text: "Searching the library for: bear…" },
          { who: "Paige (simulated)", text: "Top result: “Bears of the North Woods”. Black and brown bears den in winter!" },
        ],
      },
    },
    {
      kind: "label",
      id: "inspect",
      title: "Inspect the retrieved passages",
      body: "These are Paige's top 5 results for “bear”. Before fixing the search, judge each one: would it help answer the camper's question?",
      task: {
        question: "How should I store food safely at camp?",
        intro: "Relevant means the passage contains information that helps answer the question, not just a matching word.",
        labels: [
          { id: "rel", label: "Helps answer it" },
          { id: "irr", label: "Doesn't help" },
        ],
        items: [
          { id: "b-north", text: "Bears of the North Woods: field guide to black bears and brown bears: size, diet, where they den.", label: "irr", why: "It's about bears, not about storing food." },
          { id: "b-facts", text: "Black Bear Facts for Kids: black bears can climb trees and have an excellent sense of smell.", label: "irr", why: "Interesting, and it hints at why food matters, but it gives no storage instructions." },
          { id: "b-teddy", text: "Teddy Bear Crafts for Rainy Days: sew a teddy bear from old socks.", label: "irr", why: "It shares the word bear and nothing else." },
          { id: "r-lockers", text: "Bear-Proof Food Storage: keep all food and scented items in the locking metal lockers at night. Never store food in your tent or cabin.", label: "rel", why: "This directly says where and how to store food." },
          { id: "b-song", text: "The Bear Went Over the Mountain: Campfire Songbook: chords and verses for sing-alongs.", label: "irr", why: "A songbook. Matched on a word in the title." },
        ],
        hints: [
          "For each passage ask: if this were the only thing Paige read, could it answer the camper?",
          "Matching the word “bear” isn't the same as being about food storage.",
          "Only one of the five tells you where to put food.",
        ],
      },
    },
    {
      kind: "retrieval",
      id: "search",
      title: "Fix Paige's search",
      body: "Edit the search terms. Paige reads the top 3 results, so at least 2 of them must answer the question, including #1.",
      task: {
        question: "How should I store food safely at camp?",
        corpus: LIBRARY,
        starterQuery: "bear",
        relevant: ["r-lockers", "r-kitchen", "r-cabin"],
        k: 3,
        minRelevant: 2,
        hints: [
          "Use words the helpful passages would contain, not words about the thing you're afraid of.",
          "Which words describe the action the camper wants to take? Watch for passages that match only one of your words.",
          "Try words about the food and what to do with it. Check that a lost-and-found or cooking passage doesn't sneak into the top 3.",
        ],
      },
    },
    {
      kind: "retrieval",
      id: "storm",
      fresh: true,
      title: "Fresh question: thunder on the lake",
      body: "A different shelf and a different question. Hints are closed. Watch out: one word in the question is also the name of a lake.",
      task: {
        question: "What should I do if I hear thunder while I'm out on the lake?",
        corpus: STORM_SHELF,
        starterQuery: "",
        relevant: ["t-lightning", "t-waterfront", "t-shelter"],
        k: 3,
        minRelevant: 2,
        hints: [
          "Copying the question's words pulls in passages that merely share them. Which passage is about the name of a lake?",
          "Think about what the helpful passages talk about: safety, getting off the water, shelter.",
          "Words like storm, shore, shelter, lightning describe actions, not place names.",
        ],
      },
    },
  ],
};

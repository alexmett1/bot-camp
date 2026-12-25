import type { Mission, SourceDoc } from "../types";

const bearDocs: SourceDoc[] = [
  {
    id: "news", title: "The Kilobyte Crier (camp newsletter)", kind: "Newsletter", date: "Thu, July 10", author: "Newsletter club",
    passages: [
      { id: "news-1", text: "BEAR SPOTTED at Birch trailhead on Wednesday night!" },
      { id: "news-2", text: "Several campers told us about it at breakfast." },
    ],
  },
  {
    id: "ranger-log", title: "Ranger Patrol Log", kind: "Official log", date: "Wed, July 9, 18:10", author: "Ranger Okafor",
    passages: [
      { id: "ranger-log-1", text: "Fresh black bear tracks found in the mud at Birch trailhead." },
      { id: "ranger-log-2", text: "No animal sighted during a 40-minute patrol." },
      { id: "ranger-log-3", text: "Trash bins at the trailhead re-latched." },
    ],
  },
  {
    id: "cam", title: "Trail Camera Log (Birch trailhead)", kind: "Device log", date: "Wed, July 9, 20:00 – Thu 06:00", author: "Camera BT-2",
    passages: [
      { id: "cam-1", text: "22:41: motion detected, white-tailed deer (2)." },
      { id: "cam-2", text: "No other motion recorded." },
    ],
  },
  {
    id: "leo", title: "Message to the newsletter club", kind: "Camper message", date: "Thu, July 10, 07:45", author: "Leo (camper)",
    passages: [{ id: "leo-1", text: "My cabin-mate's cousin said someone saw a bear at Birch last night!!" }],
  },
];

const dockDocs: SourceDoc[] = [
  {
    id: "board", title: "Waterfront Notice Board", kind: "Notice", date: "Thu, July 10", author: "Waterfront staff",
    passages: [{ id: "board-1", text: "Swim dock open daily 10 am – 5 pm." }],
  },
  {
    id: "ticket", title: "Maintenance Ticket #318", kind: "Maintenance record", date: "Fri, July 11, 09:05", author: "Facilities crew",
    passages: [
      { id: "ticket-1", text: "Broken board on the swim dock. Dock closed until repaired." },
      { id: "ticket-2", text: "Replacement board ordered from the workshop." },
    ],
  },
  {
    id: "ticket-update", title: "Maintenance Ticket #318: update", kind: "Maintenance record", date: "Fri, July 11, 15:30", author: "Facilities crew",
    passages: [{ id: "ticket-update-1", text: "Board replaced and inspected. Dock reopened at 15:20." }],
  },
  {
    id: "rumor", title: "Overheard at lunch", kind: "Camper chatter", date: "Fri, July 11, 12:30", author: "Unknown camper",
    passages: [{ id: "rumor-1", text: "the dock is closed for the whole weekend, someone fell through" }],
  },
];

export const whoSaidBears: Mission = {
  id: "who-said-bears",
  number: 8,
  title: "Who Said Bears?",
  bot: "rook",
  skill: "evidence-cite",
  skillLabel: "Evidence · conflicting claims",
  blurb: "The newsletter says BEAR. The ranger log says tracks. Rook must decide.",
  teaser: "The camp newsletter just printed BEAR SPOTTED in huge letters. Rook the ranger bot has to decide what to tell everyone.",
  reward: { partId: "badge-ranger", name: "Ranger badge", description: "For telling tracks from sightings, and saying which is which." },
  demonstrates: {
    independent: "You resolved conflicting claims by asking who actually observed what and when, and cited the source that supports a careful, accurate statement.",
    assisted: "You can tell firsthand evidence from rumor with help. Next: doing that sort before reading the loudest headline.",
  },
  stages: [
    {
      kind: "scene",
      id: "mishap",
      title: "BEAR SPOTTED!",
      body: "",
      paragraphs: [
        "Thursday's newsletter headline: “BEAR SPOTTED at Birch trailhead!” Campers are refusing to hike.",
        "Rook, the ranger bot, has to make an announcement. Rook won't repeat a claim without knowing where it came from.",
        "Four fictional sources, written for this game. They don't all agree.",
      ],
      cta: "Read the sources",
      mood: "worried",
      exhibit: { type: "docs", docs: bearDocs },
    },
    {
      kind: "label",
      id: "sort",
      title: "Who saw what?",
      body: "Before deciding, sort each claim by how close its author was to the event.",
      task: {
        question: "For each claim, how does the author know?",
        intro: "Firsthand: the author observed or recorded it directly. Secondhand: the author is passing on what someone else said.",
        labels: [
          { id: "first", label: "Firsthand" },
          { id: "second", label: "Secondhand" },
        ],
        items: [
          { id: "news-1", text: "Newsletter: “BEAR SPOTTED at Birch trailhead on Wednesday night!”", label: "second", why: "The newsletter says campers told them at breakfast. The club didn't see anything themselves." },
          { id: "ranger-log-1", text: "Ranger log: “Fresh black bear tracks found in the mud at Birch trailhead.”", label: "first", why: "The ranger was at the trailhead and saw the tracks." },
          { id: "cam-1", text: "Trail camera: “22:41: motion detected, white-tailed deer (2).”", label: "first", why: "A device recording at the location is a direct record." },
          { id: "leo-1", text: "Leo: “My cabin-mate's cousin said someone saw a bear…”", label: "second", why: "Leo is passing on a story at least three people removed from the event." },
        ],
        hints: [
          "Ask of each author: were they (or their device) actually at the trailhead?",
          "The newsletter says where it got its story. So does Leo.",
          "Ranger log and camera are firsthand; the newsletter and Leo are repeating others.",
        ],
      },
    },
    {
      kind: "evidence",
      id: "announce",
      title: "What should Rook announce?",
      body: "Pick the most accurate statement the evidence supports, and cite it.",
      task: {
        question: "What should Rook announce about Birch trailhead?",
        docs: bearDocs,
        options: [
          { id: "bear", label: "A bear was seen at Birch trailhead on Wednesday night." },
          { id: "tracks", label: "Bear tracks were found at Birch trailhead on Wednesday; no bear was seen." },
          { id: "none", label: "There is no sign of bears at Birch trailhead." },
          { id: "unknown", label: "There isn't enough evidence to say anything." },
        ],
        answer: "tracks",
        citations: ["ranger-log-1", "ranger-log-2"],
        whyNot: {
          bear: "Every source for a sighting is secondhand. The people who were actually there (ranger, camera) saw tracks and deer, not a bear.",
          none: "The ranger found fresh bear tracks. That is a sign of a bear, even without a sighting.",
          unknown: "There's solid firsthand evidence of tracks. You can say exactly that, no more and no less.",
        },
        explanation: "The ranger's firsthand log supports tracks, not a sighting, and the camera recorded only deer overnight. The newsletter repeated a rumor.",
        explainPrompt: "In one sentence: why trust the ranger log over the newsletter's headline?",
        hints: [
          "Use only the firsthand sources you sorted. What did they actually observe?",
          "The ranger found tracks but saw no animal. The camera saw deer. Which statement says exactly that?",
          "Choose the tracks-but-no-sighting statement and cite the ranger's tracks line.",
        ],
      },
    },
    {
      kind: "evidence",
      id: "dock",
      fresh: true,
      title: "Fresh case: is the swim dock open?",
      body: "New conflict, hints closed. It's Friday at 4 pm.",
      task: {
        question: "It's Friday, July 11, 4:00 pm. Is the swim dock open right now?",
        docs: dockDocs,
        options: [
          { id: "open", label: "Yes, it's open" },
          { id: "closed", label: "No, it's closed" },
          { id: "unknown", label: "Not enough evidence to decide" },
        ],
        answer: "open",
        citations: ["ticket-update-1"],
        whyNot: {
          closed: "The morning ticket closed it, but a later update the same afternoon says it was repaired and reopened at 15:20. The lunchtime chatter is an unsourced rumor.",
          unknown: "The facilities crew's 15:30 update directly answers the question and is the most recent firsthand record.",
        },
        explanation: "Several sources conflict, so go with the most recent firsthand record: the 15:30 update says the dock reopened at 15:20.",
        hints: [
          "Order the sources by time. Which is the most recent firsthand record?",
          "A later update from the same crew overrides their earlier ticket.",
          "The 15:30 ticket update says it reopened at 15:20. It's 4 pm now.",
        ],
      },
    },
  ],
};

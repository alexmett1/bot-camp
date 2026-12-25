# Bot Camp — Game Brief

Build Bot Camp, a mobile-friendly web game that teaches me to become a competent AI engineer. Use Matt Pocock’s skills, Cursor’s pstack, and Garry Tan’s gstack during development. I’m running this prompt in Claude Code on my Mac. I want to play the finished app on my Mac and iPhone.

## How to work with me

I’m an adult beginner who has shipped small apps using AI coding tools. I want to get good enough to read code, debug it, query data, evaluate AI outputs, and explain why a solution works. Give the game the charm and clear rules of a great kids’ game. Give the engineering exercises real depth.

Inspect the current directory and its conventions first. Save this prompt as GAME_BRIEF.md. Follow this workflow:

1. Use Matt Pocock’s grill-me to design the first lesson. Ask me up to three questions, one at a time, and wait for each answer. Focus on what I should be able to do independently, a plausible mistake the game should let me make, and how a fresh example will reveal whether I learned anything. Record the agreed win condition in the brief.
2. Use pstack’s architect to plan the first playable mission. Trace one player action all the way from editing a SQL query to seeing the robot deliver a meal. Decide how mission data, query execution, grading, and animation fit together. Explain the plan in plain English, then build it.
3. Use Garry Tan’s gstack review on the working mission. Look for ways to win with a wrong answer, inconsistencies between the query output and robot behavior, and bugs that lose or duplicate progress. Test the running app in a browser, fix what fails, and rerun the failing cases.
4. Give me the local URL and pause so I can play the first mission. Keep the solution hidden. After I play, ask what I think determined the robot’s destination and whether I could solve a fresh order on my own. Use my feedback before building the remaining missions.
5. Continue through the full build after that checkpoint. Reuse pstack for substantial design decisions and gstack for final code review. Apply what we learned from the first mission to the other eleven.

Check which skills are actually installed and use their exact names. If a skill requires me to invoke it, tell me the exact slash command shown in my installation and what to enter with it. If a plugin is missing, give me the shortest verified setup step. Report accurately which tools you used.

## The game

I’m the new engineer at a summer camp for little robots. Each robot has a name, a personality, and a job. I learn by helping it solve a visible problem. The delivery bot brings lunch to the wrong cabin. The weather bot confidently predicts sunshine using yesterday’s report. The librarian bot retrieves every book with “bear” in the title when a camper asks how to store food safely.

Make the camp respond to my work. If my query returns three orders, show me those three orders and what the bot does with them. If my fix fails, let me inspect the evidence. The satisfying moment should be when I can predict what will happen, press Run, and watch it happen for the reason I expected.

## The first five minutes

Open directly on the lunch mishap. Let me:

1. See the wrong delivery and inspect a small, readable table of orders.
2. Predict what the broken SQL query will return.
3. Run it and see the matching rows alongside the delivery.
4. Fix it using either an editable query or tappable code fragments. Both controls must update the same query.
5. Dispatch the robot, then try a fresh order with different data and the hints closed.

Accept equivalent correct SQL. A hardcoded cabin that happens to pass the first example must fail on a fresh order. Show the specific row that exposes the mistake. Let me retry immediately. Aim for a first independent win within five minutes.

## The full curriculum

Ship 12 complete, playable missions, each about 3–8 minutes. Use this progression:

| Missions | Skills | What I actually do |
|---|---|---|
| 1–3 | SQL and data | Filter lunch orders, join campers to cabins, and diagnose a count inflated by duplicate rows. |
| 4–6 | Python and debugging | Predict a loop’s output, fix a function that mishandles missing sensor readings, and write a regression test that catches a real bug. |
| 7–8 | Research and evidence | Compare dated camp reports, resolve conflicting claims, and cite the passage that supports a decision. Include a case where the evidence is insufficient. Label fictional sources clearly. |
| 9–11 | Applied AI | Inspect retrieved passages, identify an unsupported answer, then compare two model outputs using an explicit rubric and held-out examples. |
| 12 | Capstone | Repair the camp help-desk bot using a combination of SQL, debugging, source inspection, and evaluation. Decide whether the evidence supports releasing the fix or gathering more examples. |

Give each mission a concrete goal, visible consequences, and a fresh transfer challenge. Introduce concepts with a worked example, then gradually remove the scaffolding. Offer three levels of hints. When I’m wrong, show the smallest counterexample that helps me investigate. Let me explain a decision when the explanation matters.

## Why I’ll come back tomorrow

Build a Daily Dispatch that takes about five minutes. Draw from one skill I struggled with, one due for review, and one fresh variation. Give a new player an appropriate first dispatch. Keep the selection stable throughout the local calendar day and across refreshes.

Let me earn parts to customize my camp robot. Track mastery using independent solves on unfamiliar inputs across different days. Distinguish a solve with hints from one I completed independently. After each session, show one specific thing my performance demonstrates and preview tomorrow’s mystery. Make returning after a missed day easy.

## Implementation and design

- Follow the existing repo’s conventions. For an empty repo, use Next.js and TypeScript with lightweight dependencies.
- Execute SQL against real local tables. Run supported Python exercises in a browser worker with a timeout, stop button, and reset control. Grade behavior on multiple inputs.
- Bundle source documents, sample model outputs, and evaluation cases. Clearly mark simulated AI behavior. The game should work without accounts, API keys, or paid services.
- Save progress locally, including completed missions, hint usage, mastery, Daily Dispatch, and robot customization.
- Separate mission content, fixtures, execution, and grading so another mission can be added without rewriting the engine.
- Give Bot Camp an original visual identity. Use expressive robots, readable typography, keyboard navigation, reduced-motion support, and large touch targets. On iPhone, make the evidence, editor, and Run button usable with the keyboard open. Open the app on the current mission and make the map easy to reach.

## Definition of done

Test the actual player journey at desktop and phone screen widths. Start fresh, make a wrong prediction, run broken code, use a hint, submit two differently written correct fixes, fail a hardcoded answer on fresh data, earn a reward, refresh, and resume. Confirm that runaway Python can be stopped and that Daily Dispatch remains consistent after reload. Fix failures and rerun those cases. Distinguish browser viewport testing from anything that still needs a physical iPhone check.

Finish by giving me the exact commands to launch the app on my Mac, the local URL, and the steps to open it on my iPhone over the same Wi-Fi. Start now by inspecting the repo and installed skills, then ask me the first lesson-design question.

---

## Lesson 1 — agreed win condition

Grill-me session (2026-12-25). Q1 was answered; the player said "go" before Q2/Q3, so those use the recommended answers below and can be revised.

**Core skill (agreed, Q1):** combine two conditions in a `WHERE` clause. The broken query is missing `status = 'pending'`.

**Scene:** Dot the delivery bot runs `SELECT * FROM orders WHERE meal = 'lunch';` and wheels trays to every lunch row — including yesterday's delivered lunch at Birch and a cancelled one — while the camper with the real pending lunch waits.

**Mistakes the game lets you make (recommended, Q2):**
- Hardcoding what you see (`cabin = 'Maple'`, `id = 4`) — passes the visible table, fails a hidden fresh table; the missed pending row is shown.
- `OR` instead of `AND` — pulls in extra rows; the first wrong row is shown and Dot visibly delivers to the wrong camper.
- Dropping one condition (`status = 'pending'` alone grabs a pending snack; `status <> 'delivered'` grabs a cancelled lunch).

**Win condition (recommended, Q3):** With hints closed, on a fresh orders table you have not seen and a new request ("deliver every pending snack"), you write a query that returns exactly the right rows on that table *and* on a hidden variant table. Any equivalent SQL counts (column choice, order, spacing, `IN`, etc.), as long as the rows include `id` and `cabin` so Dot can deliver. Earlier in the mission you must also commit to a prediction of what the broken query returns before running it. A solve counts as **independent** only if no hint was opened during that stage.

## Playtest 1 — Mission 1 (2026-12-25)

- **What decided Dot's destination?** Player: "the cabin column of each row the query returned." Correct — the mental model the mission targets.
- **Could you solve a fresh order alone?** Player wrote `meal = 'breakfast' AND status = 'cancelled'` unprompted for a new request. Correct.
- No confusion reported.

**Applied to missions 2–12:**
1. Keep the core loop: visible consequence → predict → run → fix → transfer on a fresh, randomly generated input with hints closed.
2. Remove scaffolding faster: from mission 2 on, the worked example lives in the mishap/predict step, fragment chips become generic tokens sooner, and every transfer stage is hints-closed.
3. Every grader checks several inputs, including one generated at submit time, and shows the smallest counterexample.
4. Keep "the bot only does what the data says" visible: every mission's animation and grade come from one shared result.

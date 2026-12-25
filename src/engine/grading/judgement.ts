import type { EvidenceTask, LabelTask, RetrievalTask, RubricTask } from "@/content/types";

/* ---------------- evidence: decide + cite ---------------- */

export interface EvidenceVerdict {
  pass: boolean;
  answerRight: boolean;
  citationRight: boolean;
  message: string;
}

export function gradeEvidence(task: EvidenceTask, answer: string, cited: string[]): EvidenceVerdict {
  const answerRight = answer === task.answer;
  if (!answerRight) {
    return { pass: false, answerRight, citationRight: false, message: task.whyNot[answer] ?? "That decision doesn't follow from the sources." };
  }
  if (task.citations.length === 0) {
    return { pass: true, answerRight, citationRight: true, message: task.explanation };
  }
  if (cited.length === 0) {
    return { pass: false, answerRight, citationRight: false, message: "Right call, now back it up: tap the passage that supports it." };
  }
  const stray = cited.find((c) => !task.citations.includes(c));
  if (stray) {
    return {
      pass: false, answerRight, citationRight: false,
      message: "Right decision, but at least one passage you cited doesn't support it. Cite only what actually justifies the call.",
    };
  }
  return { pass: true, answerRight, citationRight: true, message: task.explanation };
}

/* ---------------- retrieval: a simple keyword retriever ---------------- */

const STOP = new Set("a an and are as at be by can do for from how i if in is it my of on or should the to what when where which who why with you your".split(" "));

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((t) => t && !STOP.has(t))
    .map(stem);
}

/** A tiny stemmer so store/stored/storing/storage and safe/safely match. */
function stem(t: string) {
  if (t.length > 5 && t.endsWith("ing")) t = t.slice(0, -3);
  else if (t.length > 6 && t.endsWith("age")) t = t.slice(0, -3);
  else if (t.length > 4 && t.endsWith("ly")) t = t.slice(0, -2);
  else if (t.length > 4 && t.endsWith("ed")) t = t.slice(0, -2);
  else if (t.length > 3 && t.endsWith("s") && !t.endsWith("ss")) t = t.slice(0, -1);
  if (t.length > 3 && t.endsWith("e")) t = t.slice(0, -1);
  return t;
}

export interface Ranked {
  id: string;
  title: string;
  text: string;
  score: number;
  matched: string[];
}

/**
 * Simulated retriever: TF-IDF-style keyword scoring, titles count double.
 * Deterministic and fully local; it matches words, not meaning.
 */
export function retrieve(corpus: RetrievalTask["corpus"], query: string): Ranked[] {
  const q = [...new Set(tokens(query))];
  const docs = corpus.map((d) => ({ d, title: tokens(d.title), body: tokens(d.text) }));
  const df = new Map<string, number>();
  for (const { title, body } of docs) for (const t of new Set([...title, ...body])) df.set(t, (df.get(t) ?? 0) + 1);
  const N = docs.length;
  return docs
    .map(({ d, title, body }) => {
      let score = 0;
      const matched: string[] = [];
      for (const t of q) {
        const tf = title.filter((x) => x === t).length * 2 + body.filter((x) => x === t).length;
        if (tf > 0) {
          matched.push(t);
          score += tf * Math.log(1 + N / (df.get(t) ?? 1));
        }
      }
      return { id: d.id, title: d.title, text: d.text, score: Math.round(score * 100) / 100, matched };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export interface RetrievalVerdict {
  pass: boolean;
  top: Ranked[];
  relevantInTop: number;
  message: string;
}

export function gradeRetrieval(task: RetrievalTask, query: string): RetrievalVerdict {
  const top = retrieve(task.corpus, query).filter((r) => r.score > 0).slice(0, task.k);
  const relevantInTop = top.filter((r) => task.relevant.includes(r.id)).length;
  const topRelevant = !!top[0] && task.relevant.includes(top[0].id);
  let message: string;
  if (top.length === 0) message = "Nothing matched any of your words. Try words the passages themselves would use.";
  else if (!topRelevant) message = `The #1 result, “${top[0].title}”, doesn't answer the question. The bot reads the top result first, so it has to be useful.`;
  else if (relevantInTop < task.minRelevant) message = `Only ${relevantInTop} of the top ${task.k} answer the question. You need at least ${task.minRelevant}.`;
  else message = `${relevantInTop} of the top ${task.k} answer the question, including #1.`;
  return { pass: top.length > 0 && topRelevant && relevantInTop >= task.minRelevant, top, relevantInTop, message };
}

/* ---------------- labelling ---------------- */

export interface LabelVerdict {
  pass: boolean;
  wrong: { id: string; why: string; kind: "label" | "citation" }[];
}

export function gradeLabels(task: LabelTask, labels: Record<string, string>, cites: Record<string, string[]>): LabelVerdict {
  const wrong: LabelVerdict["wrong"] = [];
  for (const item of task.items) {
    if (labels[item.id] !== item.label) {
      wrong.push({ id: item.id, why: item.why, kind: "label" });
      continue;
    }
    if (task.requireCitation && item.label === task.requireCitation && item.cite?.length) {
      const c = cites[item.id] ?? [];
      if (c.length === 0 || c.some((x) => !item.cite!.includes(x))) {
        wrong.push({ id: item.id, why: "Right label. Now cite the passage that actually says this.", kind: "citation" });
      }
    }
  }
  return { pass: wrong.length === 0, wrong };
}

/* ---------------- rubric scoring ---------------- */

export interface RubricVerdict {
  pass: boolean;
  disagreements: { exampleId: string; bot: "A" | "B"; criterion: string; expected: 0 | 1 }[];
  totals: { A: number; B: number };
}

/** Scoring must agree with the reference on all but at most one cell. */
export function gradeRubric(task: RubricTask, scores: Record<string, 0 | 1 | undefined>): RubricVerdict {
  const disagreements: RubricVerdict["disagreements"] = [];
  const totals = { A: 0, B: 0 };
  for (const ex of task.examples) {
    for (const out of ex.outputs) {
      for (const c of task.rubric) {
        const expected = out.scores[c.id];
        const mine = scores[`${ex.id}:${out.bot}:${c.id}`];
        if (mine === 1) totals[out.bot] += 1;
        if (mine !== expected) disagreements.push({ exampleId: ex.id, bot: out.bot, criterion: c.id, expected });
      }
    }
  }
  const unscored = Object.values(scores).filter((v) => v !== undefined).length < task.examples.length * 2 * task.rubric.length;
  return { pass: !unscored && disagreements.length <= 1, disagreements, totals };
}

export function rubricKey(exampleId: string, bot: "A" | "B", criterion: string) {
  return `${exampleId}:${bot}:${criterion}`;
}

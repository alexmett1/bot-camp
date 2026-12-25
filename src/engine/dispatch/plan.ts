import type { Mission, Stage } from "@/content/types";
import type { DispatchItem, Save } from "../progress/store";
import { hashString, rng } from "../rng";

/** Stages whose inputs can be regenerated, so practice runs on data never seen before. */
export function isGenerated(stage: Stage): boolean {
  return stage.kind === "sql-edit" || stage.kind === "py-fix" || (stage.kind === "py-predict" && !!stage.fresh);
}

/** Stages worth practising: anything generated, plus every mission's fresh judgement case. */
export function isPractisable(stage: Stage): boolean {
  return isGenerated(stage) || (!!stage.fresh && stage.kind !== "scene");
}

const DAY_MS = 86_400_000;
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / DAY_MS);

export function addDays(day: string, n: number): string {
  const d = new Date(Date.parse(`${day}T12:00:00`) + n * DAY_MS);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

interface Candidate { mission: Mission; stage: Stage; missionIndex: number }

/**
 * Picks today's three items: one skill the player struggled with, one due for
 * review, one fresh variation. Deterministic in (day, save.createdAt, history),
 * and the result is stored in the save, so it stays fixed all day.
 */
export function planDispatch(save: Pick<Save, "createdAt" | "missions" | "solves">, missions: Mission[], day: string): DispatchItem[] {
  const r = rng(hashString(`${day}|${save.createdAt}`));
  const seed = () => r.int(1, 2_000_000_000);
  const touched = (m: Mission) => !!save.missions[m.id]?.completed;

  const pool: Candidate[] = missions.flatMap((mission, missionIndex) =>
    touched(mission) ? mission.stages.filter(isPractisable).map((stage) => ({ mission, stage, missionIndex })) : [],
  );

  if (pool.length === 0) {
    // A brand-new player: one short warm-up that previews Mission 1's idea.
    const first = missions[0];
    const warm = first.stages.find((s) => s.kind === "sql-predict") ?? first.stages[1];
    return [{ missionId: first.id, stageId: warm.id, seed: seed(), reason: "warmup", generated: false }];
  }

  const picked: DispatchItem[] = [];
  const used = new Set<string>();
  const add = (c: Candidate | undefined, reason: DispatchItem["reason"]) => {
    if (!c) return;
    const id = `${c.mission.id}/${c.stage.id}`;
    if (used.has(id)) return;
    used.add(id);
    picked.push({ missionId: c.mission.id, stageId: c.stage.id, seed: seed(), reason, generated: isGenerated(c.stage) });
  };
  const forSkill = (skill: string) => {
    const xs = pool.filter((c) => c.mission.skill === skill && !used.has(`${c.mission.id}/${c.stage.id}`));
    const gen = xs.filter((c) => isGenerated(c.stage));
    return xs.length ? r.pick(gen.length ? gen : xs) : undefined;
  };

  // 1. Struggled: the skill with the most hint use and extra attempts.
  const struggle = new Map<string, number>();
  for (const m of missions) {
    for (const st of Object.values(save.missions[m.id]?.stages ?? {})) {
      const cost = st.hintsOpened * 2 + Math.max(0, st.attempts - 1);
      if (cost > 0) struggle.set(m.skill, (struggle.get(m.skill) ?? 0) + cost);
    }
  }
  for (const s of save.solves) if (!s.independent) struggle.set(s.skill, (struggle.get(s.skill) ?? 0) + 1);
  const struggled = [...struggle.entries()].filter(([k]) => pool.some((c) => c.mission.skill === k)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  if (struggled) add(forSkill(struggled), "struggled");

  // 2. Due: spaced review. The interval doubles with each independent day: 1, 2, 4, 8… days.
  const skills = [...new Set(pool.map((c) => c.mission.skill))];
  const overdue = skills
    .filter((k) => k !== struggled)
    .map((k) => {
      const mine = save.solves.filter((s) => s.skill === k);
      const last = mine.reduce((d, s) => (s.day > d ? s.day : d), "0000-01-01");
      const indepDays = new Set(mine.filter((s) => s.independent && s.fresh).map((s) => s.day)).size;
      return { k, by: daysBetween(last, day) - 2 ** Math.max(0, indepDays - 1) };
    })
    .sort((a, b) => b.by - a.by || a.k.localeCompare(b.k));
  if (overdue[0]) add(forSkill(overdue[0].k), "due");

  // 3. Fresh variation: generated data, preferring the most recent missions.
  const usedMissions = new Set(picked.map((p) => p.missionId));
  const allGen = pool.filter((c) => isGenerated(c.stage) && !used.has(`${c.mission.id}/${c.stage.id}`));
  const otherMissions = allGen.filter((c) => !usedMissions.has(c.mission.id));
  const gen = otherMissions.length ? otherMissions : allGen;
  const maxIdx = Math.max(...gen.map((c) => c.missionIndex), -1);
  const recent = gen.filter((c) => c.missionIndex >= maxIdx - 2);
  add(recent.length ? r.pick(recent) : gen.length ? r.pick(gen) : undefined, "fresh");

  // Top up to three from anything practisable.
  for (const c of r.shuffle(pool)) {
    if (picked.length >= 3) break;
    add(c, "extra");
  }
  return picked.slice(0, 3);
}

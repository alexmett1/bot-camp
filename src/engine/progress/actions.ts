import { localDay, updateSave, type DispatchItem, type MissionProgress, type Save, type StageProgress } from "./store";

const blankStage = (): StageProgress => ({ attempts: 0, hintsOpened: 0, solved: false, independent: null });
const blankMission = (): MissionProgress => ({ stageIndex: 0, completed: false, stages: {} });

function withStage(s: Save, missionId: string, stageId: string, fn: (st: StageProgress) => void): Save {
  const m = (s.missions[missionId] ??= blankMission());
  const st = (m.stages[stageId] ??= blankStage());
  fn(st);
  return s;
}

export function saveDraft(missionId: string, stageId: string, draft: string) {
  updateSave((s) => withStage(s, missionId, stageId, (st) => { st.draft = draft; }));
}

export function openHint(missionId: string, stageId: string, level: number) {
  updateSave((s) =>
    withStage(s, missionId, stageId, (st) => {
      if (!st.solved) st.hintsOpened = Math.max(st.hintsOpened, level);
    }),
  );
}

export function recordPrediction(missionId: string, stageId: string, ids: number[]) {
  updateSave((s) => withStage(s, missionId, stageId, (st) => { st.prediction ??= ids; }));
}

export function recordBrokenRun(missionId: string, stageId: string) {
  updateSave((s) => withStage(s, missionId, stageId, (st) => { st.ranBroken = true; }));
}

export function recordAttempt(missionId: string, stageId: string) {
  updateSave((s) => withStage(s, missionId, stageId, (st) => { if (!st.solved) st.attempts += 1; }));
}

/** Idempotent: a second call for an already-solved stage records nothing. */
export function markSolved(missionId: string, stageId: string, skill: string, fresh: boolean) {
  updateSave((s) => {
    const before = s.missions[missionId]?.stages[stageId];
    if (before?.solved) return s;
    withStage(s, missionId, stageId, (st) => {
      st.solved = true;
      st.independent = st.hintsOpened === 0;
    });
    const st = s.missions[missionId].stages[stageId];
    s.solves.push({ missionId, stageId, skill, day: localDay(), independent: !!st.independent, fresh, at: Date.now(), via: "mission" });
    return s;
  });
}

/** Only ever moves forward, so a stale tab can't rewind progress. */
export function advanceStage(missionId: string, toIndex: number) {
  updateSave((s) => {
    const m = (s.missions[missionId] ??= blankMission());
    m.stageIndex = Math.max(m.stageIndex, toIndex);
    if (!m.completed) s.currentMissionId = missionId;
    return s;
  });
}

export function completeMission(missionId: string, partId: string, nextMissionId: string | null) {
  updateSave((s) => {
    const m = (s.missions[missionId] ??= blankMission());
    if (!m.completed) {
      m.completed = true;
      m.completedOn = localDay();
    }
    if (!s.parts.includes(partId)) s.parts.push(partId);
    if (nextMissionId) s.currentMissionId = nextMissionId;
    return s;
  });
}

export function equipPart(slot: string, partId: string | null) {
  updateSave((s) => {
    s.equipped[slot] = partId;
    return s;
  });
}

/* ---------------- Daily Dispatch ---------------- */

/**
 * Stores today's picks once; later calls the same day keep the stored ones.
 * The planner runs on the latest stored save, never on a possibly stale render.
 */
export function ensureDispatch(day: string, plan: (s: Save) => DispatchItem[]) {
  updateSave((s) => {
    if (s.dispatch?.day === day) return s;
    s.dispatch = { day, items: plan(s), progress: {}, previousDay: s.dispatch?.day };
    return s;
  });
}

function withItem(s: Save, day: string, index: number, fn: (st: StageProgress, item: DispatchItem) => void): Save {
  if (s.dispatch?.day !== day || !s.dispatch.items[index]) return s; // a stale tab from yesterday changes nothing
  const st = (s.dispatch.progress[index] ??= blankStage());
  fn(st, s.dispatch.items[index]);
  return s;
}

export const dispatchActions = (day: string, index: number, skill: string) => ({
  saveDraft: (draft: string) => updateSave((s) => withItem(s, day, index, (st) => { st.draft = draft; })),
  openHint: (level: number) => updateSave((s) => withItem(s, day, index, (st) => { if (!st.solved) st.hintsOpened = Math.max(st.hintsOpened, level); })),
  recordAttempt: () => updateSave((s) => withItem(s, day, index, (st) => { if (!st.solved) st.attempts += 1; })),
  recordPrediction: (ids: number[]) => updateSave((s) => withItem(s, day, index, (st) => { st.prediction ??= ids; })),
  recordBrokenRun: () => updateSave((s) => withItem(s, day, index, (st) => { st.ranBroken = true; })),
  markSolved: () =>
    updateSave((s) =>
      withItem(s, day, index, (st, item) => {
        if (st.solved) return;
        st.solved = true;
        st.independent = st.hintsOpened === 0;
        s.solves.push({
          missionId: item.missionId, stageId: item.stageId, skill, day: localDay(),
          independent: st.independent, fresh: item.generated, at: Date.now(), via: "dispatch",
        });
      }),
    ),
});

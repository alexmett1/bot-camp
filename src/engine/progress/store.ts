"use client";
import { useSyncExternalStore } from "react";

export interface StageProgress {
  attempts: number;
  /** Highest hint level opened before solving (0 = none). */
  hintsOpened: number;
  solved: boolean;
  /** Set once at solve time: true only if no hint was opened in this stage. */
  independent: boolean | null;
  draft?: string;
  prediction?: number[];
  ranBroken?: boolean;
}

export interface MissionProgress {
  stageIndex: number;
  completed: boolean;
  completedOn?: string;
  stages: Record<string, StageProgress>;
}

export interface SolveEvent {
  missionId: string;
  stageId: string;
  skill: string;
  day: string;
  independent: boolean;
  /** A transfer solve on a sheet the player had never seen. */
  fresh: boolean;
  at: number;
  via?: "mission" | "dispatch";
}

export interface DispatchItem {
  missionId: string;
  stageId: string;
  /** Seed for the generated variant; the same all day. */
  seed: number;
  reason: "struggled" | "due" | "fresh" | "warmup" | "extra";
  /** True when the item runs on generated data the player has never seen. */
  generated: boolean;
}

export interface DispatchState {
  day: string;
  items: DispatchItem[];
  progress: Record<string, StageProgress>;
  /** The day of the dispatch this one replaced, for a welcome-back note. */
  previousDay?: string;
}

export interface Save {
  v: 1;
  createdAt: number;
  currentMissionId: string;
  missions: Record<string, MissionProgress>;
  parts: string[];
  equipped: Record<string, string | null>;
  solves: SolveEvent[];
  dispatch?: DispatchState;
}

const KEY = "botcamp.save.v1";

export function freshSave(): Save {
  return {
    v: 1,
    createdAt: Date.now(),
    currentMissionId: "lunch-rush",
    missions: {},
    parts: [],
    equipped: {},
    solves: [],
  };
}

export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function read(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw) as Save;
    if (parsed?.v !== 1) return freshSave();
    return { ...freshSave(), ...parsed };
  } catch {
    return freshSave();
  }
}

let cache: Save | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = read();
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): Save {
  cache ??= read();
  return cache;
}

/** Read-modify-write against the latest stored copy, so two tabs can't clobber each other. */
export function updateSave(fn: (s: Save) => Save) {
  const next = fn(structuredClone(read()));
  localStorage.setItem(KEY, JSON.stringify(next));
  cache = next;
  emit();
}

export function useSave(): Save | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

export function resetAllProgress() {
  localStorage.removeItem(KEY);
  cache = freshSave();
  emit();
}

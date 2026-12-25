"use client";
import { useEffect, useRef, useState } from "react";
import type { BotId, SkillId } from "@/content/types";
import type { StageProgress } from "@/engine/progress/store";

/**
 * Everything a stage component needs from the outside world. Missions and the
 * Daily Dispatch bind it to different save slots, so one component serves both.
 */
export interface StageCtx {
  bot: BotId;
  skill: SkillId;
  progress: StageProgress | undefined;
  /** Fresh transfer stage: unfamiliar input; hints stay closed until two misses. */
  fresh: boolean;
  /** Offset for generated variants (0 for the authored stage). */
  seedBase: number;
  saveDraft(text: string): void;
  openHint(level: number): void;
  recordAttempt(): void;
  markSolved(): void;
  recordPrediction(ids: number[]): void;
  recordBrokenRun(): void;
  /** Label for the continue button, e.g. "Next →" or "Finish mission →". */
  continueLabel: string;
  onContinue(): void;
}

/** Fresh stages open hints only after two failed attempts, and say so. */
export function hintsState(ctx: StageCtx): { locked: boolean; reason?: string } {
  if (!ctx.fresh || ctx.progress?.solved) return { locked: false };
  const attempts = ctx.progress?.attempts ?? 0;
  if ((ctx.progress?.hintsOpened ?? 0) > 0 || attempts >= 2) return { locked: false };
  return { locked: true, reason: `Hints are closed on fresh cases. They open after 2 tries (${attempts}/2 so far).` };
}

/**
 * A text draft that survives refreshes: debounced save, plus a flush when the
 * page hides or the stage unmounts.
 */
export function useDraft(ctx: StageCtx, initial: string): [string, (v: string) => void] {
  const [text, setText] = useState(ctx.progress?.draft ?? initial);
  const save = useRef(ctx.saveDraft);
  useEffect(() => { save.current = ctx.saveDraft; });
  const pending = useRef<{ text: string; dirty: boolean }>({ text, dirty: false });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    pending.current = { text, dirty: true };
    const t = setTimeout(() => {
      if (pending.current.dirty) { pending.current.dirty = false; save.current(pending.current.text); }
    }, 300);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    const ref = pending;
    const flush = () => {
      if (ref.current.dirty) { ref.current.dirty = false; save.current(ref.current.text); }
    };
    window.addEventListener("pagehide", flush);
    return () => { window.removeEventListener("pagehide", flush); flush(); };
  }, []);
  return [text, setText];
}

/** Toggles body.typing while an editor has focus, for the phone keyboard layout. */
export function useTypingMode(typing: boolean) {
  useEffect(() => {
    document.body.classList.toggle("typing", typing);
    return () => document.body.classList.remove("typing");
  }, [typing]);
}

export function newSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
}

"use client";
import { PARTS, SLOT_LABEL, type Slot } from "@/content/bots";
import { MISSIONS } from "@/content/missions";
import { equipPart } from "@/engine/progress/actions";
import type { Save } from "@/engine/progress/store";
import { DotPortrait } from "./Dot";

const SLOTS = Object.keys(SLOT_LABEL) as Slot[];

/** Fit earned parts to Dot. Every part comes from finishing a mission. */
export function WorkshopScreen({ save }: { save: Save }) {
  return (
    <main className="workshop" id="main" tabIndex={-1}>
      <header className="map-head">
        <DotPortrait mood="happy" size={140} parts={save.equipped} />
        <div>
          <h1>Workshop</h1>
          <p className="muted">Parts earned: {save.parts.length} of {MISSIONS.length}. Finish missions to earn more.</p>
        </div>
      </header>
      {SLOTS.map((slot) => {
        const all = Object.entries(PARTS).filter(([, p]) => p.slot === slot);
        return (
          <fieldset key={slot} className="slot">
            <legend>{SLOT_LABEL[slot]}</legend>
            <div className="seg">
              <button type="button" className={`seg-btn ${!save.equipped[slot] ? "on" : ""}`} aria-pressed={!save.equipped[slot]} onClick={() => equipPart(slot, null)}>
                Standard
              </button>
              {all.map(([id, p]) => {
                const owned = save.parts.includes(id);
                const from = MISSIONS.find((m) => m.reward.partId === id);
                const on = save.equipped[slot] === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`seg-btn ${on ? "on" : ""}`}
                    aria-pressed={on}
                    disabled={!owned}
                    onClick={() => equipPart(slot, id)}
                    title={owned ? p.name : `Earn it in Mission ${from?.number}`}
                  >
                    {owned ? p.name : `🔒 Mission ${from?.number}`}
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </main>
  );
}

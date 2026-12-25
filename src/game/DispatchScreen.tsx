"use client";
import { useEffect, useMemo } from "react";
import { BOTS } from "@/content/bots";
import { MISSIONS, missionById } from "@/content/missions";
import { SKILLS } from "@/content/skills";
import { addDays, daysBetween, planDispatch } from "@/engine/dispatch/plan";
import { variantStage } from "@/engine/dispatch/variants";
import { dispatchActions, ensureDispatch } from "@/engine/progress/actions";
import { localDay, type DispatchItem, type Save } from "@/engine/progress/store";
import { DotPortrait } from "./Dot";
import type { StageCtx } from "./stageCtx";
import { StageView, stepName } from "./StageView";

const REASON: Record<DispatchItem["reason"], string> = {
  struggled: "You found this tricky",
  due: "Due for review",
  fresh: "Fresh variation",
  warmup: "Warm-up",
  extra: "Bonus practice",
};

export function DispatchScreen({ save, openIndex }: { save: Save; openIndex: number | null }) {
  const day = localDay();
  const current = save.dispatch?.day === day ? save.dispatch : null;

  // Plan once per day and store it, so a reload (or another tab) shows the same three items.
  useEffect(() => {
    if (!current) ensureDispatch(day, (latest) => planDispatch(latest, MISSIONS, day));
  }, [current, day]);

  if (!current) return <main className="dispatch" id="main" tabIndex={-1}><p className="loading">Sorting today&apos;s mail…</p></main>;

  if (openIndex !== null && current.items[openIndex]) {
    return <DispatchItemView save={save} day={day} index={openIndex} item={current.items[openIndex]} />;
  }

  const solvedCount = current.items.filter((_, i) => current.progress[i]?.solved).length;
  const allDone = solvedCount === current.items.length;
  const gap = current.previousDay ? daysBetween(current.previousDay, day) : 0;
  const warmup = current.items[0]?.reason === "warmup";

  return (
    <main className="dispatch" id="main" tabIndex={-1}>
      <header className="map-head">
        <DotPortrait mood={allDone ? "proud" : "happy"} size={72} parts={save.equipped} />
        <div>
          <h1>Daily Dispatch</h1>
          <p className="muted">
            {warmup ? "A two-minute warm-up for your first day." : "Three short cases, about 5 minutes."} Same picks all day, even if you reload.
          </p>
        </div>
      </header>
      {gap > 1 && (
        <p className="welcome-back" role="status">
          Welcome back! It&apos;s been {gap} days. No streaks to lose here: today&apos;s picks start with what&apos;s due.
        </p>
      )}
      <ol className="dispatch-list">
        {current.items.map((item, i) => {
          const m = missionById(item.missionId);
          const s = m?.stages.find((x) => x.id === item.stageId);
          if (!m || !s) return null;
          const p = current.progress[i];
          return (
            <li key={i} className={`dispatch-card ${p?.solved ? "done" : ""}`}>
              <a href={`#/dispatch/${i}`}>
                <span className="reason">{REASON[item.reason]}</span>
                <span className="m-title">{SKILLS[m.skill].name}: {stepName(s).toLowerCase()}</span>
                <span className="m-blurb">From Mission {m.number}, {m.title}{item.generated ? " · new data you haven't seen" : ""}</span>
                <span className="m-status">{p?.solved ? (p.independent ? "★ Solved on your own" : "✓ Solved with hints") : "Open →"}</span>
              </a>
            </li>
          );
        })}
      </ol>
      {allDone && <Summary save={save} day={day} />}
      {warmup && (
        <p><a className="btn btn-primary btn-big" href={`#/m/${MISSIONS[0].id}`}>Start Mission 1 →</a></p>
      )}
    </main>
  );
}

function DispatchItemView({ save, day, index, item }: { save: Save; day: string; index: number; item: DispatchItem }) {
  const m = missionById(item.missionId)!;
  const base = m.stages.find((s) => s.id === item.stageId)!;
  const stage = useMemo(() => variantStage(base, item.seed), [base, item.seed]);
  const actions = useMemo(() => dispatchActions(day, index, m.skill), [day, index, m.skill]);
  const progress = save.dispatch?.progress[index];
  const back = () => { location.hash = "#/dispatch"; };
  const ctx: StageCtx = {
    bot: m.bot,
    skill: m.skill,
    progress,
    fresh: item.reason !== "warmup",
    seedBase: item.seed % 100_000,
    ...actions,
    continueLabel: "Back to today's dispatch →",
    onContinue: back,
  };
  return (
    <main className="mission" id="main" tabIndex={-1}>
      <p className="crumb"><a href="#/dispatch">← Daily Dispatch</a> · {REASON[item.reason]} · {BOTS[m.bot].name}, Mission {m.number}</p>
      <StageView key={`d${day}/${index}`} stage={stage} ctx={ctx} />
    </main>
  );
}

function Summary({ save, day }: { save: Save; day: string }) {
  const d = save.dispatch!;
  const results = d.items.map((item, i) => ({ item, p: d.progress[i], m: missionById(item.missionId)! }));
  const solo = results.filter((r) => r.p?.independent);
  const best = solo.find((r) => r.item.generated) ?? solo[0] ?? results[0];
  const tomorrow = planDispatch(save, MISSIONS, addDays(day, 1))[0];
  const tm = tomorrow && missionById(tomorrow.missionId);
  const nextUp = MISSIONS.find((m) => !save.missions[m.id]?.completed);
  return (
    <section className="complete summary" aria-labelledby="summary-title">
      <h2 id="summary-title">Today&apos;s dispatch: done</h2>
      <div className="demonstrates">
        <h3>What today shows</h3>
        <p>
          {best.p?.independent
            ? `You can ${SKILLS[best.m.skill].can}${best.item.generated ? ", on data you'd never seen" : ""}, without hints.`
            : `You worked through ${SKILLS[best.m.skill].name} with help. Tomorrow's dispatch will bring it back so you can try it solo.`}
          {" "}{solo.length} of {results.length} solved independently.
        </p>
      </div>
      <div className="tomorrow">
        <h3>Tomorrow&apos;s mystery</h3>
        <p>
          {tm ? `A ${tomorrow.generated ? "brand-new " : ""}${SKILLS[tm.skill].name} case from ${BOTS[tm.bot].name}'s files. ` : ""}
          {nextUp ? `And Mission ${nextUp.number} is waiting: ${nextUp.teaser}` : ""}
        </p>
      </div>
    </section>
  );
}

"use client";
import type { Stop } from "@/engine/grading/delivery";
import type { Row } from "@/engine/sql/types";
import { DotBot, type Mood } from "./Dot";

const SPOTS: Record<string, { x: number; y: number; roof: string }> = {
  Birch: { x: 52, y: 52, roof: "#e2553f" },
  Maple: { x: 138, y: 36, roof: "#f4a52b" },
  Cedar: { x: 228, y: 40, roof: "#8a5cc7" },
  Pine: { x: 312, y: 60, roof: "#3f7d58" },
  Aspen: { x: 84, y: 128, roof: "#2f7fb5" },
  Willow: { x: 278, y: 130, roof: "#c2477c" },
};
const KITCHEN = { x: 182, y: 150 };

export interface SceneState {
  stops: Stop[];
  /** Index of the stop Dot is currently at (-1 = still at the kitchen). */
  index: number;
  missed: Row[];
  showMissed: boolean;
  caption?: string;
}

function robotPos(state: SceneState) {
  const stop = state.stops[state.index];
  const spot = stop ? SPOTS[stop.destination] : undefined;
  if (stop && !spot) return { x: KITCHEN.x, y: KITCHEN.y - 18, lost: true };
  return spot ? { x: spot.x + 10, y: spot.y + 36, lost: false } : { x: KITCHEN.x - 28, y: KITCHEN.y + 4, lost: false };
}

export function CampScene({ state, label }: { state: SceneState; label: string }) {
  const seen = state.stops.slice(0, state.index + 1);
  const badges = new Map<string, Stop["outcome"][]>();
  for (const s of seen) badges.set(s.destination, [...(badges.get(s.destination) ?? []), s.outcome]);
  const hungry = state.showMissed ? new Set(state.missed.map((r) => String(r.cabin))) : new Set<string>();
  const current = state.stops[state.index];
  const pos = robotPos(state);
  const mood: Mood = !current ? "neutral" : current.outcome === "correct" ? "happy" : "worried";

  return (
    <figure className="camp">
      <svg viewBox="0 0 380 200" role="img" aria-label={label}>
        <defs>
          <pattern id="grass" width="14" height="14" patternUnits="userSpaceOnUse">
            <rect width="14" height="14" fill="#cfe3b4" />
            <path d="M3 10 l1 -3 M9 5 l1 -3" stroke="#a9c98a" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="380" height="200" fill="url(#grass)" rx="14" />
        <path d="M182 150 C 140 120, 80 110, 60 80 M182 150 C 160 100, 140 80, 145 60 M182 150 C 210 110, 230 80, 236 64 M182 150 C 230 120, 300 110, 318 84 M182 150 C 140 150, 100 160, 92 150 M182 150 C 220 160, 260 160, 286 152"
          stroke="#e9dcc0" strokeWidth="9" fill="none" strokeLinecap="round" />
        <g aria-hidden>
          <circle cx="20" cy="180" r="12" fill="#3f7d58" /><circle cx="360" cy="20" r="10" fill="#3f7d58" />
          <circle cx="350" cy="182" r="14" fill="#3f7d58" /><circle cx="190" cy="16" r="9" fill="#3f7d58" />
        </g>
        {/* kitchen */}
        <g transform={`translate(${KITCHEN.x - 24} ${KITCHEN.y - 8})`}>
          <rect width="48" height="34" rx="4" fill="#fbf6ea" stroke="#1d2321" strokeWidth="2" />
          <path d="M-4 2 L24 -16 L52 2 Z" fill="#1f4d3a" stroke="#1d2321" strokeWidth="2" />
          <rect x="34" y="-14" width="7" height="12" fill="#1d2321" />
          <text x="24" y="22" textAnchor="middle" className="camp-label">Kitchen</text>
        </g>
        {Object.entries(SPOTS).map(([name, s]) => {
          const b = badges.get(name) ?? [];
          const bad = b.some((o) => o !== "correct");
          const good = b.some((o) => o === "correct");
          return (
            <g key={name} transform={`translate(${s.x} ${s.y})`}>
              <rect x="0" y="10" width="40" height="28" rx="3" fill="#fbf6ea" stroke="#1d2321" strokeWidth="2" />
              <path d="M-4 12 L20 -6 L44 12 Z" fill={s.roof} stroke="#1d2321" strokeWidth="2" />
              <rect x="15" y="22" width="10" height="16" fill="#8b5e3c" />
              <text x="20" y="52" textAnchor="middle" className="camp-label">{name}</text>
              {good && <g transform="translate(-6 -12)"><circle r="9" fill="#3f9d5d" stroke="#1d2321" strokeWidth="1.5" /><path d="M-4 0 l3 3 l5 -6" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" /></g>}
              {bad && <g transform={`translate(${good ? 46 : -6} -12)`}><circle r="9" fill="#e2553f" stroke="#1d2321" strokeWidth="1.5" /><path d="M-3.5 -3.5 l7 7 M3.5 -3.5 l-7 7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></g>}
              {hungry.has(name) && (
                <g transform="translate(46 4)" className="hungry">
                  <rect x="-2" y="-12" width="30" height="18" rx="9" fill="#fff" stroke="#1d2321" strokeWidth="1.5" />
                  <text x="13" y="1" textAnchor="middle" fontSize="11" fontWeight="800" fill="#e2553f">?!</text>
                </g>
              )}
            </g>
          );
        })}
        <g className="robot" style={{ transform: `translate(${pos.x - 20}px, ${pos.y - 44}px)` }}>
          <g transform="scale(0.62)"><DotBot mood={pos.lost ? "worried" : mood} /></g>
        </g>
      </svg>
      {state.caption && <figcaption>{state.caption}</figcaption>}
    </figure>
  );
}

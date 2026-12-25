import { BOTS, PARTS } from "@/content/bots";
import type { BotId } from "@/content/types";

export type Mood = "happy" | "worried" | "neutral" | "proud";
export type Loadout = Partial<Record<"antenna" | "visor" | "paint" | "wheels" | "tray" | "badge", string | null>>;

/**
 * A camp bot: round body, screen face, wheels. Drawn at 0,0 in a 64x64 box.
 * `bot` picks the colours; `parts` draws equipped workshop parts.
 */
export function DotBot({
  mood = "neutral", tray = true, dish = false, bot = "dot", parts = {},
}: { mood?: Mood; tray?: boolean; dish?: boolean; bot?: BotId; parts?: Loadout }) {
  const look = BOTS[bot];
  const paint = parts.paint ? PARTS[parts.paint]?.color : undefined;
  const antenna = parts.antenna ?? (dish ? "antenna-dish" : null);
  const ink = "#1d2321";
  const eye = "#bff5d9";
  return (
    <g className="dot-bot">
      <line x1="32" y1="10" x2="32" y2="2" stroke={ink} strokeWidth="2" strokeLinecap="round" />
      {antenna === "antenna-dish" ? (
        <path d="M24 2 Q32 10 40 2" fill="#f4a52b" stroke={ink} strokeWidth="1.5" />
      ) : antenna === "antenna-umbrella" ? (
        <path d="M23 3 Q32 -6 41 3 Z" fill="#2f7fb5" stroke={ink} strokeWidth="1.3" />
      ) : antenna === "antenna-quill" ? (
        <path d="M32 3 Q38 -6 44 -5 Q39 0 32 3 Z" fill="#f4ecd8" stroke={ink} strokeWidth="1.2" />
      ) : (
        <circle cx="32" cy="2" r="2.6" fill="#e2553f" stroke={ink} strokeWidth="1.2" />
      )}
      <rect x="10" y="10" width="44" height="38" rx="16" fill={paint ?? look.body} stroke={ink} strokeWidth="2" />
      <rect x="16" y="16" width="32" height="20" rx="8" fill={look.screen} />
      {parts.visor === "visor-scoreboard" ? (
        <>
          <rect x="18" y="19" width="28" height="7" rx="2" fill="#0b1512" />
          <text x="32" y="25" textAnchor="middle" fontSize="6" fill="#f4a52b" fontFamily="monospace">9-7</text>
        </>
      ) : null}
      {mood === "happy" || mood === "proud" ? (
        <>
          <path d="M22 29 q3 -4 6 0" stroke={eye} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M36 29 q3 -4 6 0" stroke={eye} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      ) : mood === "worried" ? (
        <>
          <path d="M22 25 l6 2" stroke="#ffd3c9" strokeWidth="2" strokeLinecap="round" />
          <path d="M42 25 l-6 2" stroke="#ffd3c9" strokeWidth="2" strokeLinecap="round" />
          <circle cx="25" cy="30" r="2" fill="#ffd3c9" />
          <circle cx="39" cy="30" r="2" fill="#ffd3c9" />
        </>
      ) : (
        <>
          <circle cx="25" cy="28" r="2.6" fill={eye} />
          <circle cx="39" cy="28" r="2.6" fill={eye} />
        </>
      )}
      {parts.visor === "visor-reading" && (
        <g fill="none" stroke="#f4ecd8" strokeWidth="1.6">
          <circle cx="25" cy="28" r="5" />
          <circle cx="39" cy="28" r="5" />
          <path d="M30 28 h4" />
        </g>
      )}
      {mood === "proud" && <path d="M28 32 q4 3 8 0" stroke={eye} strokeWidth="1.8" fill="none" strokeLinecap="round" />}
      <circle cx="15" cy="40" r="2.4" fill="#f7a8a0" opacity=".8" />
      <circle cx="49" cy="40" r="2.4" fill="#f7a8a0" opacity=".8" />
      {parts.badge && (
        <g>
          <circle cx="22" cy="42" r="4" fill={parts.badge === "badge-gold" ? "#f2cf3b" : parts.badge === "badge-ranger" ? "#3f7d58" : "#7a8b93"} stroke={ink} strokeWidth="1" />
          <text x="22" y="44.3" textAnchor="middle" fontSize="5.5" fill="#fff">{parts.badge === "badge-wrench" ? "🔧" : "★"}</text>
        </g>
      )}
      {parts.wheels === "wheels-offroad" ? (
        <>
          <circle cx="20" cy="52" r="7" fill={ink} stroke="#5b4a2e" strokeWidth="2" strokeDasharray="2 1.5" />
          <circle cx="44" cy="52" r="7" fill={ink} stroke="#5b4a2e" strokeWidth="2" strokeDasharray="2 1.5" />
        </>
      ) : (
        <>
          <circle cx="20" cy="52" r="6" fill={ink} />
          <circle cx="44" cy="52" r="6" fill={ink} />
        </>
      )}
      <circle cx="20" cy="52" r="2" fill="#f4a52b" />
      <circle cx="44" cy="52" r="2" fill="#f4a52b" />
      {tray && (
        <g>
          <rect x="44" y="30" width="18" height="3" rx="1.5" fill={parts.tray === "tray-griddle" ? "#4a4f52" : "#c9cfd1"} stroke={ink} strokeWidth="1.2" />
          {parts.tray === "tray-griddle" ? (
            <ellipse cx="53" cy="28.5" rx="5" ry="1.6" fill="#e9b872" stroke={ink} strokeWidth="1" />
          ) : (
            <path d="M46 30 q7 -9 14 0 z" fill="#e8ecee" stroke={ink} strokeWidth="1.2" />
          )}
        </g>
      )}
    </g>
  );
}

export function DotPortrait({
  mood = "neutral", size = 72, dish = false, bot = "dot", parts, tray,
}: { mood?: Mood; size?: number; dish?: boolean; bot?: BotId; parts?: Loadout; tray?: boolean }) {
  const look = BOTS[bot];
  return (
    <svg width={size} height={size} viewBox="0 -8 66 68" role="img" aria-label={`${look.name} the ${look.role}, looking ${mood}`}>
      <DotBot mood={mood} dish={dish} bot={bot} parts={parts} tray={tray ?? bot === "dot"} />
    </svg>
  );
}

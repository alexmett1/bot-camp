export type Mood = "happy" | "worried" | "neutral" | "proud";

/** Dot: a small round delivery bot with a screen face and a tray. Drawn at 0,0 in a 64x64 box. */
export function DotBot({ mood = "neutral", tray = true, dish = false }: { mood?: Mood; tray?: boolean; dish?: boolean }) {
  return (
    <g className="dot-bot">
      {/* antenna */}
      <line x1="32" y1="10" x2="32" y2="2" stroke="#1d2321" strokeWidth="2" strokeLinecap="round" />
      {dish ? (
        <path d="M24 2 Q32 10 40 2" fill="#f4a52b" stroke="#1d2321" strokeWidth="1.5" />
      ) : (
        <circle cx="32" cy="2" r="2.6" fill="#e2553f" stroke="#1d2321" strokeWidth="1.2" />
      )}
      {/* body */}
      <rect x="10" y="10" width="44" height="38" rx="16" fill="#3fb5a3" stroke="#1d2321" strokeWidth="2" />
      <rect x="16" y="16" width="32" height="20" rx="8" fill="#123a33" />
      {mood === "happy" || mood === "proud" ? (
        <>
          <path d="M22 27 q3 -4 6 0" stroke="#bff5d9" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M36 27 q3 -4 6 0" stroke="#bff5d9" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      ) : mood === "worried" ? (
        <>
          <path d="M22 24 l6 2" stroke="#ffd3c9" strokeWidth="2" strokeLinecap="round" />
          <path d="M42 24 l-6 2" stroke="#ffd3c9" strokeWidth="2" strokeLinecap="round" />
          <circle cx="25" cy="29" r="2" fill="#ffd3c9" />
          <circle cx="39" cy="29" r="2" fill="#ffd3c9" />
        </>
      ) : (
        <>
          <circle cx="25" cy="26" r="2.6" fill="#bff5d9" />
          <circle cx="39" cy="26" r="2.6" fill="#bff5d9" />
        </>
      )}
      {mood === "proud" && <path d="M28 31 q4 3 8 0" stroke="#bff5d9" strokeWidth="1.8" fill="none" strokeLinecap="round" />}
      {/* cheeks */}
      <circle cx="15" cy="38" r="2.4" fill="#f7a8a0" opacity=".8" />
      <circle cx="49" cy="38" r="2.4" fill="#f7a8a0" opacity=".8" />
      {/* wheels */}
      <circle cx="20" cy="52" r="6" fill="#1d2321" />
      <circle cx="44" cy="52" r="6" fill="#1d2321" />
      <circle cx="20" cy="52" r="2" fill="#f4a52b" />
      <circle cx="44" cy="52" r="2" fill="#f4a52b" />
      {tray && (
        <g>
          <rect x="44" y="30" width="18" height="3" rx="1.5" fill="#c9cfd1" stroke="#1d2321" strokeWidth="1.2" />
          <path d="M46 30 q7 -9 14 0 z" fill="#e8ecee" stroke="#1d2321" strokeWidth="1.2" />
        </g>
      )}
    </g>
  );
}

export function DotPortrait({ mood = "neutral", size = 72, dish = false }: { mood?: Mood; size?: number; dish?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 -4 66 64" role="img" aria-label={`Dot the delivery bot, looking ${mood}`}>
      <DotBot mood={mood} dish={dish} />
    </svg>
  );
}

import type { BotId } from "./types";

export const BOTS: Record<BotId, { name: string; role: string; body: string; screen: string }> = {
  dot: { name: "Dot", role: "delivery bot", body: "#3fb5a3", screen: "#123a33" },
  pip: { name: "Pip", role: "counting bot", body: "#f4a52b", screen: "#3a2a0d" },
  tally: { name: "Tally", role: "announcer bot", body: "#8a5cc7", screen: "#24153a" },
  sunny: { name: "Sunny", role: "weather bot", body: "#f2cf3b", screen: "#3a320d" },
  patch: { name: "Patch", role: "repair bot", body: "#7a8b93", screen: "#1c2427" },
  rook: { name: "Rook", role: "ranger bot", body: "#3f7d58", screen: "#102a1b" },
  paige: { name: "Paige", role: "librarian bot", body: "#2f7fb5", screen: "#0e2536" },
  juno: { name: "Juno", role: "judge bot", body: "#c2477c", screen: "#3a1024" },
  echo: { name: "Echo", role: "help-desk bot", body: "#e2553f", screen: "#3a1410" },
};

export type Slot = "antenna" | "visor" | "paint" | "wheels" | "tray" | "badge";

export const SLOT_LABEL: Record<Slot, string> = {
  antenna: "Antenna", visor: "Visor", paint: "Paint", wheels: "Wheels", tray: "Tray", badge: "Badge",
};

/** Every part a mission can award, and where it goes on your robot. */
export const PARTS: Record<string, { slot: Slot; name: string; color?: string }> = {
  "antenna-dish": { slot: "antenna", name: "Delivery dish" },
  "antenna-umbrella": { slot: "antenna", name: "Umbrella" },
  "antenna-quill": { slot: "antenna", name: "Quill" },
  "visor-reading": { slot: "visor", name: "Reading glasses" },
  "visor-scoreboard": { slot: "visor", name: "Scoreboard" },
  "paint-sunset": { slot: "paint", name: "Sunset", color: "#f08a3c" },
  "paint-chrome": { slot: "paint", name: "Chrome", color: "#b9c4c9" },
  "wheels-offroad": { slot: "wheels", name: "Off-road treads" },
  "tray-griddle": { slot: "tray", name: "Griddle tray" },
  "badge-wrench": { slot: "badge", name: "Wrench" },
  "badge-ranger": { slot: "badge", name: "Ranger star" },
  "badge-gold": { slot: "badge", name: "Gold engineer" },
};

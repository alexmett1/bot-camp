"use client";
import { useSyncExternalStore } from "react";
import { missionById, MISSIONS } from "@/content/missions";
import { useSave } from "@/engine/progress/store";
import { MapScreen } from "./MapScreen";
import { MissionScreen } from "./MissionScreen";

function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
const useHash = () => useSyncExternalStore(subscribeHash, () => location.hash, () => "");

export function App() {
  const save = useSave();
  const hash = useHash();
  if (!save) return <div className="loading">Waking up the camp…</div>;

  const onMap = hash === "#/map";
  const missionMatch = hash.match(/^#\/m\/([\w-]+)/);
  const mission = (missionMatch && missionById(missionMatch[1])) || missionById(save.currentMissionId) || MISSIONS[0];

  return (
    <div className="app">
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <header className="topbar">
        <a href="#/map" className="btn btn-map" aria-current={onMap ? "page" : undefined}>🗺️ Map</a>
        <div className="brand">
          <span className="brand-name">Bot Camp</span>
          {!onMap && <span className="brand-sub">Mission {mission.number}: {mission.title}</span>}
        </div>
        {onMap && <a href={`#/m/${mission.id}`} className="btn btn-primary">Resume ▶</a>}
      </header>
      {onMap ? <MapScreen save={save} /> : <MissionScreen key={mission.id} mission={mission} save={save} />}
    </div>
  );
}

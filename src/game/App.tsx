"use client";
import { useSyncExternalStore } from "react";
import { MISSIONS, missionById } from "@/content/missions";
import { useSave } from "@/engine/progress/store";
import { DispatchScreen } from "./DispatchScreen";
import { isUnlocked, MapScreen } from "./MapScreen";
import { MissionScreen } from "./MissionScreen";
import { WorkshopScreen } from "./WorkshopScreen";

function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}
const useHash = () => useSyncExternalStore(subscribeHash, () => location.hash, () => "");

export function App() {
  const save = useSave();
  const hash = useHash();
  if (!save) return <div className="loading">Waking up the camp…</div>;

  const route = hash === "#/map" ? "map" : hash === "#/workshop" ? "workshop" : hash.startsWith("#/dispatch") ? "dispatch" : "mission";
  const dispatchIndex = hash.match(/^#\/dispatch\/(\d+)/);
  const missionMatch = hash.match(/^#\/m\/([\w-]+)/);
  const asked = missionMatch ? missionById(missionMatch[1]) : undefined;
  const askedOpen = asked && isUnlocked(save, MISSIONS.indexOf(asked));
  // The app opens on the current mission; a locked mission link falls back to it.
  const mission = (askedOpen ? asked : undefined) ?? missionById(save.currentMissionId) ?? MISSIONS[0];

  return (
    <div className="app">
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <header className="topbar">
        <nav className="nav" aria-label="Camp">
          <a href="#/map" className="btn btn-map" aria-current={route === "map" ? "page" : undefined}>🗺️ Map</a>
          <a href="#/dispatch" className="btn btn-map" aria-current={route === "dispatch" ? "page" : undefined}>📬<span className="nav-label"> Dispatch</span></a>
          <a href="#/workshop" className="btn btn-map" aria-current={route === "workshop" ? "page" : undefined}>🔧<span className="nav-label"> Workshop</span></a>
        </nav>
        <div className="brand">
          <span className="brand-name">Bot Camp</span>
          {route === "mission" && <span className="brand-sub">Mission {mission.number}: {mission.title}</span>}
        </div>
        {route !== "mission" && <a href={`#/m/${mission.id}`} className="btn btn-primary">Resume ▶</a>}
      </header>
      {route === "map" ? (
        <MapScreen save={save} />
      ) : route === "workshop" ? (
        <WorkshopScreen save={save} />
      ) : route === "dispatch" ? (
        <DispatchScreen save={save} openIndex={dispatchIndex ? Number(dispatchIndex[1]) : null} />
      ) : (
        <MissionScreen key={mission.id} mission={mission} save={save} />
      )}
    </div>
  );
}

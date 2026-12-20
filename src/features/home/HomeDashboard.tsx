"use client";

import { useState } from "react";
import MiracleTimePanel from "../../components/MiracleTimePanel";
import SunnySundayPanel from "../../components/SunnySundayPanel";
import { useMounted } from "../../lib/useMounted";
import {
  readCharactersStore,
  selectCharactersList,
  writeCharacterOrder,
} from "../characters/model/charactersStore";
import { moveInArray } from "../tools/useCardReorder";
import type { StoredCharacterRecord } from "../characters/model/charactersStore";
import CharactersPanel from "./CharactersPanel";
import HeroBanner from "./HeroBanner";
import PatchNotesPanel from "./PatchNotesPanel";
import { QuickLinkGrid, QuickToolsGrid } from "./QuickLinkGrid";
import { QUICK_GUIDES } from "./quickTools";
import ResetTimersPanel from "./ResetTimersPanel";
import "./HomeDashboard.css";

export default function HomeDashboard() {
  const mounted = useMounted();
  // Memoized so the store is parsed once per mount rather than on every render of
  // this component, and so CharactersPanel keeps a stable array identity.
  const storedCharacters: StoredCharacterRecord[] = mounted ? selectCharactersList(readCharactersStore()) : [];
  // Set by a reorder on the dashboard, so the list updates without re-reading the store.
  const [reordered, setReordered] = useState<StoredCharacterRecord[] | null>(null);
  const characters = reordered ?? storedCharacters;

  // `order` lines up index for index with `characters`: the store parse drops order entries
  // with no record, which is exactly what selectCharactersList skips.
  function reorderCharacters(from: number, to: number) {
    const nextOrder = moveInArray(readCharactersStore().order, from, to);
    const nextList = moveInArray(characters, from, to);
    setReordered(() => {
      writeCharacterOrder(nextOrder);
      return nextList;
    });
  }

  return (
    <>

      <div className="page-content">
        <div className="dashboard-layout">
          <aside className="dashboard-sidebar-left">
            <div className="dash-sec sec-timers">
              <ResetTimersPanel />
            </div>
            <div className="dash-sec sec-miracle">
              <MiracleTimePanel />
            </div>
          </aside>
          <div className="dashboard-main">
            <div className="dash-sec sec-hero">
              <HeroBanner />
            </div>
            <div className="dash-sec sec-tools">
              <QuickToolsGrid />
            </div>
            <div className="dash-sec sec-guides">
              <QuickLinkGrid
                title="Guides"
                allHref="/guides"
                allLabel="All guides →"
                items={QUICK_GUIDES}
                gridClassName="quick-guides-grid"
                columns={QUICK_GUIDES.length}
              />
            </div>
            <div className="dash-sec sec-characters">
              <CharactersPanel characters={characters} onReorder={reorderCharacters} />
            </div>
          </div>
          <aside className="dashboard-sidebar-right">
            <div className="dash-sec sec-sunny">
              <SunnySundayPanel />
            </div>
            <div className="dash-sec sec-patch">
              <PatchNotesPanel />
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

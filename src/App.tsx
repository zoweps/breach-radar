import { CharacterPanel } from './components/CharacterPanel'
import { CombatPanel } from './components/CombatPanel'
import { EventOverlays } from './components/EventOverlays'
import { LoadoutPanel } from './components/LoadoutPanel'
import { RadarCanvas } from './components/RadarCanvas'
import { TopBar } from './components/TopBar'
import { UpgradePanel } from './components/UpgradePanel'

export default function App() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1600px] flex-col gap-3 p-3 lg:h-dvh lg:overflow-hidden lg:p-4">
      <TopBar />

      <main className="grid min-h-0 flex-1 grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_372px] lg:items-stretch">
        <RadarCanvas />

        <div className="flex min-h-0 flex-col gap-3 lg:overflow-y-auto lg:pr-1">
          <div className="shrink-0 lg:sticky lg:top-0 lg:z-10">
            <CharacterPanel />
          </div>
          <CombatPanel />
          <UpgradePanel />
          <LoadoutPanel />
        </div>
      </main>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-[9px] uppercase tracking-[0.22em] text-dim">
        <span>terminal opérateur · phase 02 · noyau rpg</span>
        <span className="hidden sm:inline">
          clic = sonde · clic ICE = combat · auto = 1 hex / cycle
        </span>
      </footer>

      <EventOverlays />
    </div>
  )
}

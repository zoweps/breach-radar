import { RadarCanvas } from './components/RadarCanvas'
import { TopBar } from './components/TopBar'
import { UpgradePanel } from './components/UpgradePanel'

export default function App() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[1500px] flex-col gap-3 p-3 lg:h-dvh lg:overflow-hidden lg:p-4">
      <TopBar />

      <main className="grid min-h-0 flex-1 grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_336px] lg:items-stretch">
        <RadarCanvas />
        <UpgradePanel />
      </main>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-[9px] uppercase tracking-[0.22em] text-dim">
        <span>terminal opérateur · phase 01</span>
        <span className="hidden sm:inline">clic = sonde ciblée · auto = 1 hex / cycle</span>
      </footer>
    </div>
  )
}

import { EventModal } from './components/EventModal'
import { EventOverlays } from './components/EventOverlays'
import { RadarCanvas } from './components/RadarCanvas'
import { SidePanel } from './components/SidePanel'
import { TopBar } from './components/TopBar'
import { VitalsBar } from './components/VitalsBar'

export default function App() {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-[1760px] flex-col gap-2 overflow-hidden p-2 lg:p-2.5">
      <TopBar />
      <VitalsBar />

      <main className="flex min-h-0 flex-1 flex-col gap-2 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_384px]">
        <RadarCanvas />
        <SidePanel />
      </main>

      <EventOverlays />
      <EventModal />
    </div>
  )
}

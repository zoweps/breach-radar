import { useEffect, useState } from 'react'
import { EventModal } from './components/EventModal'
import { EventOverlays } from './components/EventOverlays'
import { RadarCanvas } from './components/RadarCanvas'
import { SaveMenu } from './components/SaveMenu'
import { SidePanel } from './components/SidePanel'
import { SystemModals } from './components/SystemModals'
import { TopBar } from './components/TopBar'
import { VitalsBar } from './components/VitalsBar'
import type { SkillId } from './data/skills'
import { useGameStore } from './store/useGameStore'

const SKILL_KEYS: Record<string, SkillId> = {
  q: 'overcharge',
  w: 'jam',
  e: 'deepscan',
}

export default function App() {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const useSkill = useGameStore((state) => state.useSkill)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
        return
      }
      const skill = SKILL_KEYS[event.key.toLowerCase()]
      if (!skill) return
      event.preventDefault()
      useSkill(skill)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [useSkill])

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[1760px] flex-col gap-2 overflow-hidden p-2 lg:p-2.5">
      <TopBar onOpenSettings={() => setSettingsOpen(true)} />
      <VitalsBar />

      <main className="flex min-h-0 flex-1 flex-col gap-2 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_384px]">
        <RadarCanvas />
        <SidePanel />
      </main>

      <EventOverlays />
      <SystemModals />
      <EventModal />
      <SaveMenu open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}

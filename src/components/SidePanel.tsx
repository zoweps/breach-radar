import { useEffect, useRef, useState } from 'react'
import { Boxes, SlidersHorizontal, Sparkles, Swords, Terminal } from 'lucide-react'
import { CharacterPanel } from './CharacterPanel'
import { CombatPanel } from './CombatPanel'
import { LoadoutPanel } from './LoadoutPanel'
import { UpgradePanel } from './UpgradePanel'
import { useGameStore } from '../store/useGameStore'

type TabId = 'terminal' | 'combat' | 'modules' | 'inventory'

interface TabDefinition {
  id: TabId | 'talents'
  label: string
  icon: typeof Terminal
  disabled?: boolean
}

const TABS: readonly TabDefinition[] = [
  { id: 'terminal', label: 'Terminal', icon: Terminal },
  { id: 'combat', label: 'Combat', icon: Swords },
  { id: 'modules', label: 'Modules', icon: SlidersHorizontal },
  { id: 'inventory', label: 'Inventaire', icon: Boxes },
  { id: 'talents', label: 'Talents', icon: Sparkles, disabled: true },
]

const STORAGE_KEY = 'breach-radar:section'

function loadTab(): TabId {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    const match = TABS.find((entry) => entry.id === stored && !entry.disabled)
    if (match) return match.id as TabId
  } catch {
    // Stockage local indisponible : on garde l'onglet par défaut.
  }
  return 'terminal'
}

interface TabButtonProps {
  definition: TabDefinition
  index: number
  active: boolean
  badge: number
  onSelect: (id: TabId) => void
}

function TabButton({ definition, index, active, badge, onSelect }: TabButtonProps) {
  const Icon = definition.icon
  const disabled = definition.disabled === true

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (!disabled) onSelect(definition.id as TabId)
      }}
      aria-current={active ? 'page' : undefined}
      title={
        disabled
          ? `${definition.label} · bientôt`
          : `${definition.label} · raccourci ${index + 1}`
      }
      className={`relative flex flex-col items-center justify-center gap-1 px-0 py-2 text-[11px] uppercase leading-none tracking-[0.02em] transition-colors sm:text-[12px] ${
        active
          ? 'bg-phos/10 text-phos'
          : disabled
            ? 'cursor-not-allowed bg-panel text-dim'
            : 'bg-panel text-mute hover:bg-panel-2 hover:text-phos'
      }`}
    >
      {active && (
        <span className="absolute inset-x-0 top-0 h-[2px] bg-phos" aria-hidden="true" />
      )}
      <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
      <span className="max-w-full truncate">{definition.label}</span>
      {disabled && (
        <span className="text-[10px] normal-case leading-none tracking-[0.04em] text-dim">
          bientôt
        </span>
      )}
      {badge > 0 && (
        <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ember px-1 text-[10px] font-semibold leading-none text-void">
          {badge > 9 ? '9+' : badge}
        </span>
      )}
    </button>
  )
}

/**
 * Navigation unique de la colonne latérale : un seul panneau à la fois.
 * Barre en haut sur PC, barre fixe en bas de l'écran sur mobile.
 */
export function SidePanel() {
  const snapshot = useGameStore((state) => state.snapshot)
  const [tab, setTab] = useState<TabId>(loadTab)
  const [readSerial, setReadSerial] = useState(0)

  const lastDropSerial = snapshot.character.lastDrop?.serial ?? 0
  const dropSerial = useRef(lastDropSerial)
  dropSerial.current = lastDropSerial

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, tab)
    } catch {
      // Stockage local indisponible : le choix reste valable pour la session.
    }
  }, [tab])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
        return
      }
      const index = Number(event.key)
      if (!Number.isInteger(index) || index < 1 || index > 4) return
      const definition = TABS[index - 1]
      if (!definition || definition.disabled) return
      event.preventDefault()
      const next = definition.id as TabId
      if (next === 'inventory') setReadSerial(dropSerial.current)
      setTab(next)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const selectTab = (next: TabId) => {
    if (next === 'inventory' || tab === 'inventory') setReadSerial(dropSerial.current)
    setTab(next)
  }

  const unread = Math.max(0, lastDropSerial - readSerial)
  const affordable = Object.values(snapshot.upgrades).filter(
    (upgrade) => upgrade.canAfford && !upgrade.maxed,
  ).length
  const inCombat = snapshot.combat.target !== null

  const badgeFor = (id: TabDefinition['id']): number => {
    if (id === 'combat') return tab === 'combat' ? 0 : inCombat ? 1 : 0
    if (id === 'modules') return tab === 'modules' ? 0 : affordable
    if (id === 'inventory') return tab === 'inventory' ? 0 : Math.min(9, unread)
    return 0
  }

  const tabs = TABS.map((definition, index) => (
    <TabButton
      key={definition.id}
      definition={definition}
      index={index}
      active={tab === definition.id}
      badge={badgeFor(definition.id)}
      onSelect={selectTab}
    />
  ))

  return (
    <aside className="panel flex min-h-0 flex-1 flex-col overflow-hidden lg:h-full">
      <nav
        className="hidden shrink-0 grid-cols-5 gap-px border-b border-line bg-line lg:grid"
        aria-label="Sections du terminal"
      >
        {tabs}
      </nav>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {tab === 'terminal' && <CharacterPanel />}
        {tab === 'combat' && <CombatPanel />}
        {tab === 'modules' && <UpgradePanel />}
        {tab === 'inventory' && <LoadoutPanel />}
      </div>

      <nav
        className="safe-bottom shrink-0 border-t border-line bg-panel lg:hidden"
        aria-label="Sections du terminal"
      >
        <div className="grid grid-cols-5 gap-px bg-line">{tabs}</div>
      </nav>
    </aside>
  )
}

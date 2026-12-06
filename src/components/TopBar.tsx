import { Radar, SlidersHorizontal } from 'lucide-react'
import { ringLabel } from '../data/rings'
import { formatDecimal } from '../engine/format'
import { useGameStore } from '../store/useGameStore'

interface ReadoutProps {
  label: string
  value: string
  unit?: string
  highlight?: boolean
  danger?: boolean
}

function Readout({ label, value, unit, highlight = false, danger = false }: ReadoutProps) {
  return (
    <div className="min-w-0 bg-panel px-3 py-1">
      <p className="truncate text-[11px] uppercase leading-tight tracking-[0.12em] text-mute">
        {label}
      </p>
      <p className="mt-0.5 flex items-baseline gap-1 tabular-nums">
        <span
          className={`min-w-0 truncate text-[15px] leading-none sm:text-[17px] ${
            danger ? 'text-danger' : highlight ? 'text-phos' : 'text-ink'
          }`}
        >
          {value}
        </span>
        {unit && (
          <span className="shrink-0 whitespace-nowrap text-[11px] tracking-[0.1em] text-dim">
            {unit}
          </span>
        )}
      </p>
    </div>
  )
}

interface TopBarProps {
  onOpenSettings: () => void
}

export function TopBar({ onOpenSettings }: TopBarProps) {
  const snapshot = useGameStore((state) => state.snapshot)
  const character = snapshot.character
  const active = snapshot.rings.find((ring) => ring.ring === snapshot.activeRing)
  const online = snapshot.perSecond.gt(0)
  const progress =
    snapshot.totalTiles > 0
      ? Math.floor((snapshot.revealedTiles / snapshot.totalTiles) * 100)
      : 0
  const inCombat = snapshot.combat.target !== null
  const malus = snapshot.story.malus
  const iceAlive = active?.iceAlive ?? 0

  return (
    <header className="panel shrink-0">
      <div className="panel-head py-1.5">
        <div className="flex items-center gap-2">
          <Radar className="h-4 w-4 text-phos" strokeWidth={1.6} />
          <span className="text-[12px] font-semibold tracking-[0.26em] text-phos">
            BREACH // RADAR
          </span>
          <span className="hidden text-[11px] text-dim sm:inline">v0.4</span>
          <span className="whitespace-nowrap border border-line px-1.5 py-0.5 text-[10px] leading-none tracking-[0.1em] text-phos-dim tabular-nums">
            PALIER {String(snapshot.prestige.tier).padStart(2, '0')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 ${
              malus || inCombat ? 'bg-ember' : online ? 'bg-phos' : 'bg-phos-dim'
            }`}
            aria-hidden="true"
          />
          <span className={malus ? 'text-ember' : undefined}>
            {malus
              ? `${malus.label} · ${Math.ceil(malus.remaining)}s`
              : inCombat
                ? 'CONFLIT ICE'
                : online
                  ? 'SONDE ACTIVE'
                  : 'SIGNAL FAIBLE'}
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Paramètres et sauvegarde"
            aria-label="Paramètres et sauvegarde"
            className="ml-1 border border-line p-1 text-mute transition-colors hover:border-phos-dim hover:text-phos"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-px bg-line xl:grid-cols-6">
        <Readout label="Télémétrie" value={formatDecimal(snapshot.telemetry)} unit="T" highlight />
        <Readout label="Débit" value={formatDecimal(snapshot.perSecond)} unit="T/S" />
        <Readout
          label="Niveau"
          value={`NIV ${String(character.level).padStart(2, '0')}`}
          unit={`${Math.floor(character.xpProgress * 100)}%`}
        />
        <Readout
          label="Intégrité"
          value={`${character.integrity}/${character.maxIntegrity}`}
          unit="PV"
          danger={character.integrity / Math.max(1, character.maxIntegrity) < 0.3}
        />
        <Readout
          label="Cartographie"
          value={`${snapshot.revealedTiles}/${snapshot.totalTiles}`}
          unit={`${progress}%`}
        />
        <Readout
          label="Objectif"
          value={snapshot.allRevealed ? 'SÉCURISÉ' : ringLabel(snapshot.activeRing)}
          unit={
            active
              ? `${active.revealed}/${active.total}${iceAlive > 0 ? ` · ◭${iceAlive}` : ''}`
              : '—'
          }
        />
      </div>
    </header>
  )
}

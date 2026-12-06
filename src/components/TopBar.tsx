import { Radar } from 'lucide-react'
import { ringLabel } from '../data/rings'
import { formatDecimal } from '../engine/format'
import { useGameStore } from '../store/useGameStore'

interface ReadoutProps {
  label: string
  value: string
  unit?: string
  highlight?: boolean
}

function Readout({ label, value, unit, highlight = false }: ReadoutProps) {
  return (
    <div className="min-w-0 bg-panel px-3 py-2">
      <p className="term-label truncate">{label}</p>
      <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
        <span
          className={`truncate text-[15px] leading-none ${
            highlight ? 'text-phos' : 'text-ink'
          }`}
        >
          {value}
        </span>
        {unit && <span className="text-[9px] tracking-[0.18em] text-dim">{unit}</span>}
      </p>
    </div>
  )
}

export function TopBar() {
  const snapshot = useGameStore((state) => state.snapshot)
  const active = snapshot.rings.find((ring) => ring.ring === snapshot.activeRing)
  const online = snapshot.perSecond.gt(0)
  const progress =
    snapshot.totalTiles > 0
      ? Math.floor((snapshot.revealedTiles / snapshot.totalTiles) * 100)
      : 0

  return (
    <header className="panel shrink-0">
      <div className="panel-head">
        <div className="flex items-center gap-2">
          <Radar className="h-3.5 w-3.5 text-phos" strokeWidth={1.6} />
          <span className="text-[11px] font-semibold tracking-[0.3em] text-phos">
            BREACH // RADAR
          </span>
          <span className="text-dim">v0.1</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 ${online ? 'bg-phos' : 'bg-phos-dim'}`}
            aria-hidden="true"
          />
          <span>{online ? 'SONDE ACTIVE' : 'SIGNAL FAIBLE'}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
        <Readout label="Télémétrie" value={formatDecimal(snapshot.telemetry)} unit="T" highlight />
        <Readout label="Débit" value={formatDecimal(snapshot.perSecond)} unit="T/S" />
        <Readout
          label="Cartographie"
          value={`${snapshot.revealedTiles}/${snapshot.totalTiles}`}
          unit={`${progress}%`}
        />
        <Readout
          label="Objectif"
          value={snapshot.allRevealed ? 'TERMINÉ' : ringLabel(snapshot.activeRing)}
          unit={active ? `${active.revealed}/${active.total}` : '—'}
        />
      </div>
    </header>
  )
}

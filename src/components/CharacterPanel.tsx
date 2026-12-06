import { Cpu, Eye, Gauge, Radio, Shield, Zap } from 'lucide-react'
import { SLOT_DEFINITIONS, MODULE_SLOTS, RARITIES, formatAffix } from '../data/modules'
import { useGameStore } from '../store/useGameStore'

interface StatCellProps {
  icon: typeof Zap
  label: string
  value: string
  hint: string
  danger?: boolean
}

function StatCell({ icon: Icon, label, value, hint, danger = false }: StatCellProps) {
  return (
    <div className="bg-panel px-2 py-1.5">
      <p className="flex items-center gap-1 text-[8px] uppercase tracking-[0.18em] text-dim">
        <Icon className="h-2.5 w-2.5" strokeWidth={1.8} />
        {label}
      </p>
      <p
        className={`mt-0.5 text-[13px] leading-none tabular-nums ${
          danger ? 'text-danger' : 'text-ink'
        }`}
      >
        {value}
      </p>
      <p className="mt-0.5 truncate text-[8px] uppercase tracking-[0.12em] text-dim">{hint}</p>
    </div>
  )
}

/** Fiche permanente du Terminal : niveau, XP, statistiques et 3 slots. */
export function CharacterPanel() {
  const snapshot = useGameStore((state) => state.snapshot)
  const character = snapshot.character
  const stats = character.stats
  const offline = character.offlineRemaining > 0
  const integrityRatio = character.integrity / Math.max(1, character.maxIntegrity)

  return (
    <section className="panel flex flex-col">
      <header className="panel-head">
        <span>
          <span className="text-phos">[</span> TERMINAL <span className="text-phos">]</span>
        </span>
        <span className={`tabular-nums ${offline ? 'text-ember' : 'text-phos-dim'}`}>
          {offline ? `REBOOT ${character.offlineRemaining.toFixed(1)}s` : `NIV ${character.level}`}
        </span>
      </header>

      <div className="px-3 py-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[10px] tracking-[0.16em] text-phos">
            NIV {String(character.level).padStart(2, '0')}
          </span>
          <span className="text-[9px] tabular-nums text-dim">
            {Math.floor(character.xp)} / {character.xpNeed} XP
          </span>
        </div>
        <div className="mt-1 h-[3px] bg-line">
          <div
            className="h-full bg-phos transition-[width] duration-200"
            style={{ width: `${Math.round(character.xpProgress * 100)}%` }}
          />
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-px bg-line">
          <StatCell
            icon={Zap}
            label="Puissance"
            value={stats.puissance.toFixed(1)}
            hint={`${stats.dps.toFixed(1)} dps`}
          />
          <StatCell
            icon={Gauge}
            label="Cadence"
            value={`${stats.cadence.toFixed(2)}/s`}
            hint={`crit ${Math.round(stats.critPct * 100)} %`}
          />
          <StatCell
            icon={Eye}
            label="Furtivité"
            value={stats.furtivite.toFixed(1)}
            hint={`alerte ×${stats.alertSlow.toFixed(2)}`}
          />
          <StatCell
            icon={Shield}
            label="Intégrité"
            value={`${character.integrity}/${character.maxIntegrity}`}
            hint={integrityRatio < 0.3 ? 'critique' : 'points de vie'}
            danger={integrityRatio < 0.3}
          />
        </div>

        <div className="mt-2.5 space-y-1">
          {MODULE_SLOTS.map((slot) => {
            const definition = SLOT_DEFINITIONS[slot]
            const item = character.equipment[slot]
            const color = item ? RARITIES[item.rarity].color : undefined
            const Icon = slot === 'processor' ? Cpu : slot === 'antenna' ? Radio : Shield
            return (
              <div
                key={slot}
                className="flex items-center gap-1.5 border-l-2 bg-panel-2 px-2 py-1"
                style={{ borderLeftColor: color ?? 'var(--color-line)' }}
              >
                <Icon
                  className="h-3 w-3 shrink-0"
                  strokeWidth={1.8}
                  style={{ color: color ?? '#4b6754' }}
                />
                <span className="w-[52px] shrink-0 text-[8px] uppercase tracking-[0.16em] text-dim">
                  {definition.short}
                </span>
                {item ? (
                  <>
                    <span
                      className="min-w-0 flex-1 truncate text-[9px]"
                      style={{ color }}
                      title={item.affixes.map(formatAffix).join(' · ')}
                    >
                      {item.name}
                    </span>
                    <span className="shrink-0 text-[8px] tabular-nums text-dim">◈{item.power}</span>
                  </>
                ) : (
                  <span className="flex-1 text-[9px] text-dim">— slot vide —</span>
                )}
              </div>
            )
          })}
        </div>

        <p className="mt-2 flex items-center justify-between text-[8px] uppercase tracking-[0.14em] text-dim">
          <span>
            crit {Math.round(stats.critPct * 100)} % · ×{stats.critMult.toFixed(2)}
          </span>
          <span className="tabular-nums">{character.kills} ice détruits</span>
        </p>
      </div>
    </section>
  )
}

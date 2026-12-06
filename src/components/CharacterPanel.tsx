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
    <div className="bg-panel px-3 py-2.5">
      <p className="flex items-center gap-1 text-[11px] uppercase tracking-[0.12em] text-mute">
        <Icon className="h-3.5 w-3.5" strokeWidth={1.8} />
        {label}
      </p>
      <p
        className={`mt-1.5 text-[18px] leading-none tabular-nums ${
          danger ? 'text-danger' : 'text-ink'
        }`}
      >
        {value}
      </p>
      <p className="mt-1 truncate text-[11px] uppercase tracking-[0.08em] text-dim">{hint}</p>
    </div>
  )
}

/** Fiche du Terminal : niveau, XP, statistiques et 3 slots. */
export function CharacterPanel() {
  const snapshot = useGameStore((state) => state.snapshot)
  const character = snapshot.character
  const talents = snapshot.talents
  const stats = character.stats
  const offline = character.offlineRemaining > 0
  const integrityRatio = character.integrity / Math.max(1, character.maxIntegrity)

  return (
    <section className="flex flex-1 flex-col">
      <header className="panel-head">
        <span>
          <span className="text-phos">[</span> TERMINAL <span className="text-phos">]</span>
        </span>
        <span className={`tabular-nums ${offline ? 'text-ember' : 'text-phos-dim'}`}>
          {offline ? `REBOOT ${character.offlineRemaining.toFixed(1)}s` : `NIV ${character.level}`}
        </span>
      </header>

      <div className="flex flex-1 flex-col px-3.5 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[14px] tracking-[0.14em] text-phos">
            NIV {String(character.level).padStart(2, '0')}
          </span>
          <span className="text-[12px] tabular-nums text-mute">
            {Math.floor(character.xp)} / {character.xpNeed} XP
          </span>
        </div>
        <div className="mt-1.5 h-[4px] bg-line">
          <div
            className="h-full bg-phos transition-[width] duration-200"
            style={{ width: `${Math.round(character.xpProgress * 100)}%` }}
          />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-px bg-line">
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

        <div className="mt-3 flex flex-1 flex-col gap-1">
          {MODULE_SLOTS.map((slot) => {
            const definition = SLOT_DEFINITIONS[slot]
            const item = character.equipment[slot]
            const color = item ? RARITIES[item.rarity].color : undefined
            const Icon = slot === 'processor' ? Cpu : slot === 'antenna' ? Radio : Shield
            return (
              <div
                key={slot}
                className="flex min-h-[56px] flex-1 items-center gap-2.5 border-l-2 bg-panel-2 px-3 py-2"
                style={{ borderLeftColor: color ?? 'var(--color-line)' }}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.8}
                  style={{ color: color ?? '#7c9887' }}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="w-[96px] shrink-0 text-[11px] uppercase tracking-[0.06em] text-mute">
                      {definition.label}
                    </span>
                    {item ? (
                      <span
                        className="min-w-0 flex-1 truncate text-[12px]"
                        style={{ color }}
                        title={item.affixes.map(formatAffix).join(' · ')}
                      >
                        {item.name}
                      </span>
                    ) : (
                      <span className="flex-1 text-[12px] text-dim">— slot vide —</span>
                    )}
                    {item && (
                      <span className="shrink-0 text-[11px] tabular-nums text-dim">
                        ◈{item.power}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] leading-tight text-dim">
                    {item
                      ? item.affixes.map(formatAffix).join(' · ')
                      : 'aucun module installé'}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        <p className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-[11px] uppercase tracking-[0.08em] text-dim">
          <span>
            crit {Math.round(stats.critPct * 100)} % · ×{stats.critMult.toFixed(2)}
          </span>
          <span className="tabular-nums text-phos-dim">
            {talents.spent} tal. · {talents.points} pt
          </span>
          <span className="tabular-nums">{character.kills} ice</span>
        </p>
      </div>
    </section>
  )
}

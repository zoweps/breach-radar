import {
  MODULE_SPECIALS,
  RARITIES,
  RARITY_ORDER,
  SLOT_DEFINITIONS,
  formatAffix,
  type ModuleItem,
  type Rarity,
} from '../data/modules'
import { computeCharacter, type CharacterStats, type Equipment } from '../data/character'
import { useGameStore } from '../store/useGameStore'

const DELTA_ROWS = [
  { key: 'puissance', label: 'PUI', digits: 1 },
  { key: 'cadence', label: 'CAD', digits: 2 },
  { key: 'furtivite', label: 'FUR', digits: 1 },
  { key: 'integrite', label: 'INT', digits: 0 },
  { key: 'dps', label: 'DPS', digits: 1 },
] as const

interface DeltaRow {
  key: string
  label: string
  digits: number
  delta: number
}

function withItem(equipment: Equipment, item: ModuleItem): Equipment {
  const next: Equipment = { ...equipment }
  next[item.slot] = item
  return next
}

function compare(current: CharacterStats, candidate: CharacterStats): DeltaRow[] {
  const rows: DeltaRow[] = []
  for (const row of DELTA_ROWS) {
    const delta = candidate[row.key] - current[row.key]
    if (Math.abs(delta) < 0.05) continue
    rows.push({ key: row.key, label: row.label, digits: row.digits, delta })
  }
  return rows
}

function RarityDot({ rarity }: { rarity: Rarity }) {
  return (
    <span
      className="inline-block h-2 w-2 shrink-0"
      style={{ backgroundColor: RARITIES[rarity].color }}
      aria-hidden="true"
    />
  )
}

/** Inventaire, comparaison avec l'équipement porté, équiper / jeter. */
export function LoadoutPanel() {
  const snapshot = useGameStore((state) => state.snapshot)
  const equipModule = useGameStore((state) => state.equipModule)
  const scrapModule = useGameStore((state) => state.scrapModule)
  const character = snapshot.character
  const inventory = [...character.inventory].sort(
    (a, b) => RARITIES[b.rarity].rank - RARITIES[a.rarity].rank || b.power - a.power,
  )

  return (
    <section className="flex flex-1 flex-col">
      <header className="panel-head">
        <span>
          <span className="text-phos">[</span> INVENTAIRE <span className="text-phos">]</span>
        </span>
        <span className="tabular-nums">
          {inventory.length} en stock · {character.kills} drops
        </span>
      </header>

      {inventory.length === 0 ? (
        <div className="flex flex-1 flex-col justify-center px-4 py-6">
          <p className="text-[13px] leading-relaxed text-mute">
            Aucun module en réserve. Détruisez un pare-feu ICE pour récupérer un module
            procédural (1 à 4 affixes selon la rareté).
          </p>
          <p className="mt-2 text-[12px] leading-relaxed text-dim">
            Les modules équipés sont visibles dans l'onglet Terminal. Un slot vide
            s'équipe automatiquement au premier drop.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-line">
          {inventory.map((item) => {
            const color = RARITIES[item.rarity].color
            const candidate = computeCharacter(
              character.level,
              withItem(character.equipment, item),
            )
            const deltas = compare(character.stats, candidate)
            return (
              <article
                key={item.id}
                className="border-l-2 px-3.5 py-3"
                style={{ borderLeftColor: color }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5">
                      <RarityDot rarity={item.rarity} />
                      <span className="truncate text-[13px]" style={{ color }}>
                        {item.name}
                      </span>
                    </p>
                    <p className="mt-0.5 text-[11px] uppercase tracking-[0.1em] text-mute">
                      {RARITIES[item.rarity].label} · {SLOT_DEFINITIONS[item.slot].label} · niv{' '}
                      {item.level}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] tabular-nums text-dim">
                    ◈{item.power}
                  </span>
                </div>

                <p className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] text-ink/80">
                  {item.affixes.map((affix) => (
                    <span key={affix.stat}>{formatAffix(affix)}</span>
                  ))}
                </p>

                {item.special && (
                  <p className="mt-1 text-[11px] leading-snug" style={{ color }}>
                    ◈ {MODULE_SPECIALS[item.special].label} ·{' '}
                    <span className="text-mute">{MODULE_SPECIALS[item.special].description}</span>
                  </p>
                )}

                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                  {deltas.length === 0 && <span className="text-dim">≈ équivalent</span>}
                  {item.special && character.equipment[item.slot]?.special !== item.special && (
                    <span className="text-phos">＋ {MODULE_SPECIALS[item.special].label}</span>
                  )}
                  {deltas.map((row) => (
                    <span key={row.key} className={row.delta > 0 ? 'text-phos' : 'text-danger'}>
                      {row.delta > 0 ? '▲' : '▼'} {row.label}{' '}
                      {row.delta > 0 ? '+' : '−'}
                      {Math.abs(row.delta).toFixed(row.digits)}
                    </span>
                  ))}
                </div>

                <div className="mt-2 flex gap-1">
                  <button
                    type="button"
                    className="btn flex-1"
                    onClick={() => equipModule(item.id)}
                  >
                    équiper
                  </button>
                  <button type="button" className="btn" onClick={() => scrapModule(item.id)}>
                    jeter
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <footer className="mt-auto flex flex-wrap items-center gap-2 border-t border-line px-3.5 py-2.5 text-[11px] uppercase tracking-[0.1em]">
        {RARITY_ORDER.map((rarity) => (
          <span key={rarity} style={{ color: RARITIES[rarity].color }}>
            ■ {RARITIES[rarity].label}
          </span>
        ))}
      </footer>
    </section>
  )
}

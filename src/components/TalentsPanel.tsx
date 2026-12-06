import {
  Brain,
  Copy,
  Crosshair,
  Ear,
  Flame,
  Gauge,
  Gem,
  Hammer,
  Radar,
  RefreshCw,
  Rocket,
  ScanLine,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  TrendingUp,
  VolumeX,
  Wind,
  type LucideIcon,
} from 'lucide-react'
import {
  TALENT_BRANCHES,
  TALENT_BRANCH_ORDER,
  TALENTS,
  canBuyTalent,
  formatTalentEffect,
  talentsOfBranch,
  type TalentDefinition,
  type TalentIcon,
  type TalentRanks,
} from '../data/talents'
import { formatDecimal } from '../engine/format'
import { useGameStore } from '../store/useGameStore'

const ICONS: Record<TalentIcon, LucideIcon> = {
  hammer: Hammer,
  crosshair: Crosshair,
  rocket: Rocket,
  flame: Flame,
  skull: Skull,
  gauge: Gauge,
  'volume-x': VolumeX,
  wind: Wind,
  'scan-line': ScanLine,
  ear: Ear,
  shield: Shield,
  snowflake: Snowflake,
  'trending-up': TrendingUp,
  brain: Brain,
  gem: Gem,
  copy: Copy,
  radar: Radar,
  refresh: RefreshCw,
}

function RankPips({ rank, maxRank }: { rank: number; maxRank: number }) {
  return (
    <span className="flex items-center gap-1" aria-label={`rang ${rank} sur ${maxRank}`}>
      {Array.from({ length: maxRank }, (_, index) => (
        <span
          key={index}
          className={`h-[5px] w-5 ${index < rank ? 'bg-phos' : 'bg-line'}`}
        />
      ))}
    </span>
  )
}

interface TalentRowProps {
  definition: TalentDefinition
  rank: number
  ranks: TalentRanks
  points: number
  purchased: boolean
  onBuy: () => void
}

function TalentRow({ definition, rank, ranks, points, purchased, onBuy }: TalentRowProps) {
  const Icon = ICONS[definition.icon]
  const availability = canBuyTalent(ranks, points, definition.id)
  const maxed = availability.reason === 'max'
  const locked = availability.reason === 'locked'
  const current = rank > 0 ? formatTalentEffect(definition, rank)[0] : null
  const perRank = formatTalentEffect(definition, 1)[0]
  const next = formatTalentEffect(definition, Math.min(definition.maxRank, rank + 1))[0]
  const requires = definition.requires ? TALENTS[definition.requires] : null

  return (
    <div
      className={`relative flex items-start gap-2.5 px-3.5 py-3 ${
        purchased ? 'row-flash' : ''
      }`}
    >
      <span
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border bg-panel-2 ${
          rank > 0 ? 'border-phos-dim text-phos' : 'border-line text-dim'
        }`}
      >
        <Icon className="h-4 w-4" strokeWidth={1.7} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={`text-[12px] ${rank > 0 ? 'text-ink' : 'text-mute'}`}>
            {definition.name}
          </p>
          <RankPips rank={rank} maxRank={definition.maxRank} />
        </div>
        <p className="mt-0.5 text-[11px] leading-snug text-dim">{definition.description}</p>
        <p className="mt-0.5 text-[11px] leading-snug tabular-nums text-phos-dim">
          {perRank} / rang
          {current ? ` · actuel ${current}` : ''}
          {!maxed && !locked ? ` · rang ${rank + 1} : ${next}` : ''}
        </p>
        {locked && requires && (
          <p className="mt-0.5 text-[11px] uppercase tracking-[0.06em] text-ember">
            requiert {requires.name} · rang 1
          </p>
        )}

        <button
          type="button"
          onClick={onBuy}
          disabled={!availability.ok}
          className="btn mt-2 w-full px-2 py-1.5 text-[11px] tracking-[0.1em]"
        >
          {maxed
            ? 'niveau max'
            : locked
              ? 'verrouillé'
              : availability.reason === 'points'
                ? 'aucun point disponible'
                : `acheter · rang ${rank + 1} · 1 pt`}
        </button>
      </div>
    </div>
  )
}

/** Arbre de talents : trois branches, points gagnés à chaque niveau. */
export function TalentsPanel() {
  const snapshot = useGameStore((state) => state.snapshot)
  const buyTalent = useGameStore((state) => state.buyTalent)
  const resetTalents = useGameStore((state) => state.resetTalents)
  const talents = snapshot.talents
  const purchase = talents.lastPurchase

  return (
    <section className="flex flex-1 flex-col">
      <header className="panel-head">
        <span>
          <span className="text-phos">[</span> TALENTS <span className="text-phos">]</span>
        </span>
        <span className="tabular-nums">
          {talents.points} PT · {talents.spent} RANG{talents.spent > 1 ? 'S' : ''}
        </span>
      </header>

      {TALENT_BRANCH_ORDER.map((branch) => {
        const definition = TALENT_BRANCHES[branch]
        return (
          <div key={branch} className="border-b border-line">
            <div className="flex items-baseline justify-between gap-2 bg-panel-2 px-3.5 py-2">
              <span className="text-[12px] uppercase tracking-[0.14em] text-phos">
                {definition.label}
              </span>
              <span className="text-[11px] text-dim">{definition.description}</span>
            </div>
            <div className="divide-y divide-line">
              {talentsOfBranch(branch).map((talent) => (
                <TalentRow
                  key={talent.id}
                  definition={talent}
                  rank={talents.ranks[talent.id] ?? 0}
                  ranks={talents.ranks}
                  points={talents.points}
                  purchased={purchase?.id === talent.id}
                  onBuy={() => buyTalent(talent.id)}
                />
              ))}
            </div>
          </div>
        )
      })}

      <footer className="mt-auto border-t border-line px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[12px] text-mute">
              {talents.points > 0
                ? `${talents.points} point${talents.points > 1 ? 's' : ''} à investir`
                : 'Aucun point disponible'}
            </p>
            <p className="text-[11px] text-dim">1 point par niveau du Terminal.</p>
          </div>
          <button
            type="button"
            onClick={resetTalents}
            disabled={!talents.canReset || !talents.canAffordReset}
            className="btn shrink-0 px-2.5 py-2 text-[11px]"
          >
            réinit. · ◈ {formatDecimal(talents.resetCost)}
          </button>
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-dim">
          <Sparkles className="h-3 w-3" strokeWidth={1.8} /> Les bonus sont appliqués
          immédiatement au moteur.
        </p>
      </footer>
    </section>
  )
}

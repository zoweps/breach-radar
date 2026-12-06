import { useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  Boxes,
  Copy,
  Gauge,
  Gem,
  Radar,
  RefreshCw,
  ScanLine,
  Shield,
  Sparkles,
  Terminal,
  TrendingUp,
  Zap,
} from 'lucide-react'
import {
  ROOT_UPGRADES,
  ROOT_UPGRADE_ORDER,
  type RootUpgradeDefinition,
  type RootUpgradeIcon,
} from '../data/prestige'
import { useGameStore } from '../store/useGameStore'

const ICONS: Record<RootUpgradeIcon, LucideIcon> = {
  radar: Radar,
  'trending-up': TrendingUp,
  zap: Zap,
  sparkles: Sparkles,
  boxes: Boxes,
  gem: Gem,
  'scan-line': ScanLine,
  shield: Shield,
  refresh: RefreshCw,
  copy: Copy,
  gauge: Gauge,
  terminal: Terminal,
}

interface RootRowProps {
  definition: RootUpgradeDefinition
  rank: number
  cost: number
  canAfford: boolean
  onBuy: () => void
}

function RootRow({ definition, rank, cost, canAfford, onBuy }: RootRowProps) {
  const Icon = ICONS[definition.icon]
  const maxed = rank >= definition.maxRank
  const next = Math.min(definition.maxRank, rank + 1)

  return (
    <div className="flex items-start gap-2.5 px-3.5 py-3">
      <span
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border bg-panel-2 ${
          rank > 0 ? 'border-phos-dim text-phos' : 'border-line text-dim'
        }`}
      >
        <Icon className="h-4 w-4" strokeWidth={1.7} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={`text-[12px] ${rank > 0 ? 'text-ink' : 'text-mute'}`}>{definition.name}</p>
          <span className="shrink-0 text-[11px] tabular-nums text-dim">
            {rank}/{definition.maxRank}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] leading-snug text-dim">{definition.description}</p>
        <p className="mt-0.5 text-[11px] leading-snug tabular-nums text-phos-dim">
          {rank > 0 ? definition.format(rank) : `rang 1 : ${definition.format(1)}`}
          {!maxed && rank > 0 ? ` · rang ${next} : ${definition.format(next)}` : ''}
        </p>

        <button
          type="button"
          onClick={onBuy}
          disabled={maxed || !canAfford}
          className="btn mt-2 w-full px-2 py-1.5 text-[11px] tracking-[0.1em]"
        >
          {maxed
            ? 'niveau max'
            : canAfford
              ? `acheter · ◈ ${cost}`
              : `◈ ${cost} requis`}
        </button>
      </div>
    </div>
  )
}

/** Prestige : Clés Root, paliers de sécurité et reboot du terminal. */
export function PrestigePanel() {
  const snapshot = useGameStore((state) => state.snapshot)
  const buyRootUpgrade = useGameStore((state) => state.buyRootUpgrade)
  const reboot = useGameStore((state) => state.reboot)
  const [confirming, setConfirming] = useState(false)
  const prestige = snapshot.prestige
  const tier = prestige.tierEffects
  const keys = prestige.rootKeys.toLocaleString('fr-FR')

  return (
    <section className="flex flex-1 flex-col">
      <header className="panel-head">
        <span>
          <span className="text-phos">[</span> PRESTIGE <span className="text-phos">]</span>
        </span>
        <span className="tabular-nums text-phos-dim">
          ◈ {keys} · PALIER {String(prestige.tier).padStart(2, '0')}
        </span>
      </header>

      <div className="border-b border-line px-3.5 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12px] uppercase tracking-[0.14em] text-phos">
            Reboot système
          </span>
          <span className="text-[11px] tabular-nums text-dim">
            run {prestige.runs + 1} · meilleur A{String(prestige.records.bestRing).padStart(2, '0')}
          </span>
        </div>

        {prestige.unlocked ? (
          <>
            <p className="mt-1.5 text-[12px] leading-snug text-mute">
              Le noyau est tombé. Le prochain run repart de zéro, avec des Clés Root en plus
              et un palier de sécurité supérieur.
            </p>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="btn mt-2 w-full px-3 py-2.5 text-[12px]"
            >
              reboot · +{prestige.keysToGain} clés · palier {prestige.tier + 1}
            </button>
          </>
        ) : (
          <p className="mt-1.5 text-[12px] leading-snug text-dim">
            Verrouillé : terminez le noyau du dernier anneau, puis lisez la scène finale
            d’ECHO. Clés acquises dans ce run pour l’instant :{' '}
            <span className="tabular-nums text-phos-dim">{prestige.keysToGain}</span>.
          </p>
        )}

        <p className="mt-1.5 text-[11px] text-dim">
          Formule : anneaux terminés, ICE détruits, niveau atteint et choix d’ECHO.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
        <div className="bg-panel px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.12em] text-mute">ICE · PV</p>
          <p className="mt-0.5 text-[14px] tabular-nums text-ember">
            +{Math.round((tier.hp - 1) * 100)} %
          </p>
        </div>
        <div className="bg-panel px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.12em] text-mute">ICE · riposte</p>
          <p className="mt-0.5 text-[14px] tabular-nums text-ember">
            +{Math.round((tier.damage - 1) * 100)} %
          </p>
        </div>
        <div className="bg-panel px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.12em] text-mute">Rendement</p>
          <p className="mt-0.5 text-[14px] tabular-nums text-phos">
            +{Math.round((tier.yield - 1) * 100)} %
          </p>
        </div>
        <div className="bg-panel px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.12em] text-mute">Butin</p>
          <p className="mt-0.5 text-[14px] tabular-nums text-phos">+{tier.lootPct} %</p>
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2 bg-panel-2 px-3.5 py-2">
        <span className="text-[11px] uppercase tracking-[0.14em] text-phos-dim">
          Boutique permanente
        </span>
        <span className="text-[11px] tabular-nums text-dim">◈ {keys}</span>
      </div>

      <div className="divide-y divide-line">
        {ROOT_UPGRADE_ORDER.map((id) => {
          const view = prestige.shop[id]
          return (
            <RootRow
              key={id}
              definition={ROOT_UPGRADES[id]}
              rank={view.level}
              cost={view.cost}
              canAfford={view.canAfford}
              onBuy={() => buyRootUpgrade(id)}
            />
          )
        })}
      </div>

      <footer className="mt-auto border-t border-line px-3.5 py-3 text-[11px] leading-snug text-dim">
        Les bonus de départ (Télémétrie, niveau, point de talent) s’appliquent au prochain
        reboot ; les autres sont immédiats.
      </footer>

      {confirming && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-void/85 p-3 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmation du reboot"
        >
          <div className="story-in panel w-full max-w-[560px] border-phos/50 bg-panel">
            <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <span className="text-[12px] uppercase tracking-[0.16em] text-phos">
                REBOOT // CONFIRMATION
              </span>
              <span className="text-[11px] tabular-nums text-mute">
                palier {prestige.tier} → {prestige.tier + 1}
              </span>
            </header>

            <div className="max-h-[52vh] space-y-3 overflow-y-auto px-4 py-4 text-[12px] leading-relaxed">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-ember">perdu</p>
                <p className="mt-0.5 text-mute">
                  Grille et cartographie, Télémétrie, améliorations, niveau, XP et talents du
                  Terminal, équipement porté et inventaire.
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-phos">conservé</p>
                <p className="mt-0.5 text-mute">
                  Clés Root et boutique permanente, paliers de sécurité, histoire d’ECHO déjà
                  vue, confiance et meilleurs scores.
                </p>
              </div>
              <div className="border border-phos-faint bg-panel-2 px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-phos-dim">gain</p>
                <p className="mt-0.5 text-[15px] tabular-nums text-phos">
                  ◈ +{prestige.keysToGain} Clés Root
                </p>
                <p className="text-[11px] text-dim">
                  Les ICE du palier {prestige.tier + 1} auront plus de PV et frapperont plus
                  fort, mais le rendement et le butin augmentent.
                </p>
              </div>
            </div>

            <footer className="flex items-center justify-end gap-2 border-t border-line px-4 py-3">
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="btn px-3 py-2 text-[11px]"
              >
                annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirming(false)
                  reboot()
                }}
                disabled={!prestige.unlocked}
                className="btn px-3 py-2 text-[11px]"
              >
                confirmer le reboot
              </button>
            </footer>
          </div>
        </div>
      )}
    </section>
  )
}

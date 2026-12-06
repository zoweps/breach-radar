import { useEffect, useRef, useState } from 'react'
import {
  UPGRADES,
  UPGRADE_ORDER,
  productionMultiplier,
  type UpgradeId,
} from '../data/upgrades'
import { formatDecimal } from '../engine/format'
import { useGameStore } from '../store/useGameStore'

interface PurchaseFloat {
  id: UpgradeId
  cost: string
  key: number
}

export function UpgradePanel() {
  const snapshot = useGameStore((state) => state.snapshot)
  const buyUpgrade = useGameStore((state) => state.buyUpgrade)
  const [purchase, setPurchase] = useState<PurchaseFloat | null>(null)
  const seenPurchase = useRef(0)

  useEffect(() => {
    const event = snapshot.lastPurchase
    if (!event || event.serial === seenPurchase.current) return
    seenPurchase.current = event.serial
    setPurchase({ id: event.id, cost: formatDecimal(event.cost), key: event.serial })
    const timeout = setTimeout(() => setPurchase(null), 1100)
    return () => clearTimeout(timeout)
  }, [snapshot.lastPurchase])

  const multiplier = productionMultiplier(snapshot.upgradeLevels.bandwidth)

  return (
    <aside className="panel flex max-h-full min-h-0 flex-col overflow-y-auto lg:self-start">
      <header className="panel-head">
        <span>
          <span className="text-phos">[</span> MODULES NOYAU <span className="text-phos">]</span>
        </span>
        <span>PHASE 01</span>
      </header>

      <div className="grid grid-cols-2 gap-px border-b border-line bg-line">
        <div className="bg-panel px-3 py-2">
          <p className="term-label">Débit</p>
          <p className="mt-1 text-[13px] tabular-nums text-phos">
            {formatDecimal(snapshot.perSecond)}
            <span className="ml-1 text-[9px] text-dim">T/S</span>
          </p>
        </div>
        <div className="bg-panel px-3 py-2">
          <p className="term-label">Multiplicateur</p>
          <p className="mt-1 text-[13px] tabular-nums text-ink">
            ×{formatDecimal(multiplier)}
          </p>
        </div>
      </div>

      <div className="divide-y divide-line">
        {UPGRADE_ORDER.map((id, index) => {
          const definition = UPGRADES[id]
          const state = snapshot.upgrades[id]
          const progress = state.maxed
            ? 1
            : Math.min(1, snapshot.telemetry.div(state.cost).toNumber())

          return (
            <div
              key={id}
              className={`relative px-3 py-3 ${purchase?.id === id ? 'row-flash' : ''}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-[11px] tracking-[0.18em] text-ink">
                  <span className="text-phos-dim">[0{index + 1}]</span>{' '}
                  {definition.name.toUpperCase()}
                </h3>
                <span className="shrink-0 text-[9px] tracking-[0.14em] text-dim">
                  NIV {state.level}
                  {state.maxed ? ' · MAX' : `/${definition.maxLevel}`}
                </span>
              </div>

              <p className="mt-1 text-[10px] leading-snug text-mute">{definition.description}</p>

              <div className="mt-1.5 flex items-baseline justify-between gap-2 text-[10px]">
                <span className="tabular-nums text-phos-dim">
                  {definition.effectLabel(state.level)}
                  {!state.maxed && (
                    <span className="text-dim"> → {definition.effectLabel(state.level + 1)}</span>
                  )}
                </span>
                {!state.maxed && (
                  <span
                    className={`shrink-0 tabular-nums ${
                      state.canAfford ? 'text-phos' : 'text-dim'
                    }`}
                  >
                    ◈ {formatDecimal(state.cost)}
                  </span>
                )}
              </div>

              <div className="mt-1.5 h-[2px] bg-line">
                <div
                  className="h-full bg-phos-dim"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>

              <button
                type="button"
                onClick={() => buyUpgrade(id)}
                disabled={!state.canAfford || state.maxed}
                className="btn mt-2 w-full"
              >
                {state.maxed
                  ? 'niveau max'
                  : state.canAfford
                    ? 'acheter'
                    : 'fonds insuffisants'}
              </button>

              {purchase?.id === id && (
                <span key={purchase.key} className="purchase-float">
                  −◈ {purchase.cost}
                </span>
              )}
            </div>
          )
        })}
      </div>

      <footer className="mt-auto border-t border-line px-3 py-2 text-[10px] leading-relaxed text-dim">
        Auto : {snapshot.autoRevealCount} hex / cycle · Ciblée :{' '}
        {snapshot.targetedRevealCount} hex / clic.
      </footer>
    </aside>
  )
}

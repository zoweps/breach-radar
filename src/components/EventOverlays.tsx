import { useEffect, useRef, useState } from 'react'
import { RARITIES, formatAffix } from '../data/modules'
import type { DropEvent, LevelUpEvent } from '../engine/GameEngine'
import { useGameStore } from '../store/useGameStore'

/**
 * Bannières éphémères : montée de niveau et butin remarquable.
 * Épique et Légendaire déclenchent une bannière, les raretés basses restent
 * dans le journal pour ne pas saturer l'écran.
 */
export function EventOverlays() {
  const snapshot = useGameStore((state) => state.snapshot)
  const [levelUp, setLevelUp] = useState<LevelUpEvent | null>(null)
  const [drop, setDrop] = useState<DropEvent | null>(null)
  const seenLevel = useRef(0)
  const seenDrop = useRef(0)

  useEffect(() => {
    const event = snapshot.character.lastLevelUp
    if (!event || event.serial === seenLevel.current) return
    seenLevel.current = event.serial
    setLevelUp(event)
    const timeout = setTimeout(() => setLevelUp(null), 2600)
    return () => clearTimeout(timeout)
  }, [snapshot.character.lastLevelUp])

  useEffect(() => {
    const event = snapshot.character.lastDrop
    if (!event || event.serial === seenDrop.current) return
    seenDrop.current = event.serial
    if (RARITIES[event.module.rarity].rank < 2) return
    setDrop(event)
    const timeout = setTimeout(() => setDrop(null), 3200)
    return () => clearTimeout(timeout)
  }, [snapshot.character.lastDrop])

  if (!levelUp && !drop) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-3 lg:bottom-6">
      {drop && (
        <div
          key={`drop-${drop.serial}`}
          className="drop-banner max-w-[92vw] border bg-void/95 px-4 py-2 text-center"
          style={{ borderColor: RARITIES[drop.module.rarity].color }}
        >
          <p
            className="text-[10px] uppercase tracking-[0.24em]"
            style={{ color: RARITIES[drop.module.rarity].color }}
          >
            {RARITIES[drop.module.rarity].label} ·{' '}
            {drop.autoEquipped ? 'module équipé' : 'module récupéré'}
          </p>
          <p
            className="mt-0.5 text-[15px] leading-tight"
            style={{ color: RARITIES[drop.module.rarity].color }}
          >
            {drop.module.name}
          </p>
          <p className="mt-0.5 text-[11px] tracking-[0.06em] text-mute">
            {drop.module.affixes.map(formatAffix).join(' · ')}
          </p>
        </div>
      )}

      {levelUp && (
        <div
          key={`level-${levelUp.serial}`}
          className="levelup-card border border-phos bg-void/95 px-6 py-2 text-center"
        >
          <p className="text-[10px] uppercase tracking-[0.24em] text-dim">niveau supérieur</p>
          <p className="text-[22px] leading-tight text-phos">NIV {levelUp.level}</p>
          <p className="text-[10px] uppercase tracking-[0.14em] text-mute">
            {levelUp.gained > 1 ? `+${levelUp.gained} niveaux` : 'stats renforcées'} · pui{' '}
            {levelUp.stats.puissance.toFixed(0)} · int {levelUp.stats.integrite}
          </p>
        </div>
      )}
    </div>
  )
}

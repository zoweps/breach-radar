import { useGameStore } from '../store/useGameStore'

/**
 * Bandeau permanent sous la barre du haut : l'Intégrité et l'Alerte restent
 * visibles quel que soit l'onglet sélectionné.
 */
export function VitalsBar() {
  const snapshot = useGameStore((state) => state.snapshot)
  const { character, combat } = snapshot
  const target = combat.target
  const integrityRatio = character.integrity / Math.max(1, character.maxIntegrity)
  const low = integrityRatio < 0.3
  const offline = character.offlineRemaining > 0
  const alert = target ? target.alert : 0

  return (
    <div className="panel grid shrink-0 grid-cols-2 gap-px bg-line">
      <div className="min-w-0 bg-panel px-3 py-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="term-label min-w-0 truncate">Intégrité</span>
          <span
            className={`shrink-0 whitespace-nowrap text-[13px] leading-none tabular-nums ${low ? 'text-danger' : 'text-ink'}`}
          >
            {character.integrity}
            <span className="whitespace-nowrap text-[11px] text-dim"> / {character.maxIntegrity}</span>
          </span>
        </div>
        <div className="mt-1 h-[4px] bg-line">
          <div
            className={`h-full transition-[width] duration-150 ${low ? 'bg-danger' : 'bg-phos'}`}
            style={{ width: `${Math.round(integrityRatio * 100)}%` }}
          />
        </div>
      </div>

      <div className="min-w-0 bg-panel px-3 py-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="term-label truncate">
            {target ? `Alerte · ${target.name}` : 'Alerte ICE'}
          </span>
          <span className="shrink-0 text-[13px] leading-none tabular-nums text-ember">
            {offline ? `REBOOT ${character.offlineRemaining.toFixed(1)}s` : target ? `${Math.round(alert * 100)} %` : '—'}
          </span>
        </div>
        <div className="mt-1 h-[4px] bg-line">
          <div
            className="h-full bg-ember transition-[width] duration-150"
            style={{ width: `${target && !offline ? Math.round(alert * 100) : 0}%` }}
          />
        </div>
      </div>
    </div>
  )
}

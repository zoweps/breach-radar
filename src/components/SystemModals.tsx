import { formatDuration } from '../data/prestige'
import { CACHE_REWARDS, NODE_DEFINITIONS } from '../data/nodes'
import { formatDecimal } from '../engine/format'
import { useGameStore } from '../store/useGameStore'

/**
 * Modales système :
 * - choix instantané d'une Cache de données ;
 * - rapport de reconnexion après une absence (gains hors-ligne) ;
 * - avertissement de sauvegarde illisible (secours conservé, run neuf).
 */
export function SystemModals() {
  const reconnect = useGameStore((state) => state.snapshot.reconnect)
  const cache = useGameStore((state) => state.snapshot.cache)
  const save = useGameStore((state) => state.snapshot.save)
  const resolveCache = useGameStore((state) => state.resolveCache)
  const dismissReconnect = useGameStore((state) => state.dismissReconnect)
  const acknowledgeSaveStatus = useGameStore((state) => state.acknowledgeSaveStatus)

  return (
    <>
      {cache && (
        <div
          key={cache.serial}
          className="fixed inset-0 z-[80] flex items-end justify-center bg-void/85 p-3 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Cache de données"
        >
          <div className="story-in panel w-full max-w-[560px] border-phos/50 bg-panel">
            <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <span className="text-[12px] uppercase tracking-[0.16em] text-phos">
                {NODE_DEFINITIONS.cache.label.toUpperCase()}
              </span>
              <span className="text-[11px] tabular-nums text-mute">
                {NODE_DEFINITIONS.cache.code} · annexe {cache.ring}
              </span>
            </header>

            <div className="space-y-2 px-4 py-4 text-[12px] leading-relaxed">
              <p className="text-mute">
                Le coffre est ouvert. Trois pistes, un seul choix : le reste du contenu
                s’efface avec la clé.
              </p>
              <div className="grid gap-1">
                {CACHE_REWARDS.map((reward) => (
                  <button
                    key={reward.id}
                    type="button"
                    onClick={() => resolveCache(reward.id)}
                    className="group flex items-baseline justify-between gap-3 border border-phos-faint px-3 py-2 text-left transition-colors hover:border-phos hover:bg-phos/10"
                  >
                    <span>
                      <span className="text-[13px] uppercase tracking-[0.1em] text-phos">
                        {reward.label}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-mute">{reward.detail}</span>
                    </span>
                    <span className="shrink-0 text-[11px] uppercase tracking-[0.12em] text-dim group-hover:text-phos">
                      extraire ›
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {!cache && reconnect && (
        <div
          className="fixed inset-0 z-[78] flex items-end justify-center bg-void/85 p-3 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Rapport de reconnexion"
        >
          <div className="story-in panel w-full max-w-[560px] border-phos/50 bg-panel">
            <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <span className="text-[12px] uppercase tracking-[0.16em] text-phos">
                RAPPORT DE RECONNEXION
              </span>
              <span className="text-[11px] tabular-nums text-mute">
                {formatDuration(reconnect.seconds)}
              </span>
            </header>

            <div className="space-y-2 px-4 py-4 text-[12px] leading-relaxed">
              <p className="text-mute">
                Le terminal a continué de capter en veille, sans combat ni événement.
              </p>
              <div className="grid grid-cols-2 gap-px bg-line">
                <div className="bg-panel px-3 py-2">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-mute">absence</p>
                  <p className="mt-0.5 text-[15px] tabular-nums text-ink">
                    {formatDuration(reconnect.realSeconds)}
                    {reconnect.capped ? ' → 8 h' : ''}
                  </p>
                </div>
                <div className="bg-panel px-3 py-2">
                  <p className="text-[10px] uppercase tracking-[0.12em] text-mute">gains</p>
                  <p className="mt-0.5 text-[15px] tabular-nums text-phos">
                    +{formatDecimal(reconnect.gain)} T
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-dim">
                Rendement hors-ligne : {Math.round(reconnect.efficiency * 100)} % du débit
                actif{reconnect.capped ? ', plafonné à 8 heures' : ''}.
              </p>
            </div>

            <footer className="flex justify-end border-t border-line px-4 py-3">
              <button
                type="button"
                onClick={dismissReconnect}
                className="btn px-3 py-2 text-[11px]"
              >
                reprendre
              </button>
            </footer>
          </div>
        </div>
      )}

      {save.status === 'corrupt' && (
        <div
          className="fixed inset-0 z-[78] flex items-end justify-center bg-void/85 p-3 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Sauvegarde illisible"
        >
          <div className="story-in panel w-full max-w-[560px] border-ember/50 bg-panel">
            <header className="border-b border-line px-4 py-2.5">
              <span className="text-[12px] uppercase tracking-[0.16em] text-ember">
                SAUVEGARDE ILLISIBLE
              </span>
            </header>

            <div className="space-y-2 px-4 py-4 text-[12px] leading-relaxed">
              <p className="text-mute">
                Le terminal n’a pas pu relire la sauvegarde locale
                {save.message ? ` (${save.message})` : ''}.
              </p>
              <p className="text-mute">
                L’ancienne sauvegarde a été conservée dans la clé de secours. La partie
                repart de zéro, sans écraser ce fichier.
              </p>
              <p className="text-[11px] text-dim">
                Une nouvelle sauvegarde sera écrite automatiquement dans 10 secondes.
              </p>
            </div>

            <footer className="flex justify-end border-t border-line px-4 py-3">
              <button
                type="button"
                onClick={acknowledgeSaveStatus}
                className="btn px-3 py-2 text-[11px]"
              >
                repartir de zéro
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  )
}

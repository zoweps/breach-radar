import { useEffect, useRef, useState } from 'react'
import { CircleDashed } from 'lucide-react'
import { useGameStore } from '../store/useGameStore'

/**
 * Encart d'histoire : fragments d'ECHO, événements à choix et scène finale.
 * Le texte s'écrit lettre par lettre ; les choix n'apparaissent qu'une fois
 * la transmission terminée. La simulation est en pause pendant l'affichage.
 */
export function EventModal() {
  const modal = useGameStore((state) => state.snapshot.story.modal)
  const resolveStoryChoice = useGameStore((state) => state.resolveStoryChoice)
  const dismissStory = useGameStore((state) => state.dismissStory)
  const [revealed, setRevealed] = useState(0)
  const skipRef = useRef(false)
  const frameRef = useRef(0)

  const fullText = modal ? modal.lines.join('\n\n') : ''

  const skip = () => {
    skipRef.current = true
    cancelAnimationFrame(frameRef.current)
    setRevealed(fullText.length)
  }

  useEffect(() => {
    if (!modal) {
      setRevealed(0)
      return
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRevealed(fullText.length)
      return
    }

    setRevealed(0)
    skipRef.current = false
    const start = performance.now()
    const tick = (now: number) => {
      if (skipRef.current) return
      const count = Math.floor(((now - start) / 1000) * 48)
      if (count >= fullText.length) {
        setRevealed(fullText.length)
        return
      }
      setRevealed(count)
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameRef.current)
  }, [modal, fullText])

  if (!modal) return null

  const done = revealed >= fullText.length
  const shown = fullText.slice(0, revealed)
  const trustLabel = modal.trust === 0 ? '0' : modal.trust > 0 ? `+${modal.trust}` : `${modal.trust}`
  const isFinal = modal.kind === 'final'

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-void/85 p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={modal.title}
    >
      <div className="story-in panel w-full max-w-[640px] border-phos/50 bg-panel">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <span className="flex items-center gap-2 text-[12px] uppercase tracking-[0.16em] text-phos">
            <CircleDashed className="h-3.5 w-3.5" strokeWidth={1.6} />
            {modal.title}
          </span>
          <span className="text-[11px] uppercase tracking-[0.12em] text-mute">
            confiance <span className="tabular-nums text-ink">{trustLabel}</span>
          </span>
        </header>

        <div className="max-h-[46vh] overflow-y-auto px-4 py-4 sm:max-h-[52vh]">
          <p className="whitespace-pre-line text-[14px] leading-relaxed text-ink">
            {shown}
            {!done && <span className="animate-pulse text-phos">▍</span>}
          </p>
        </div>

        <footer className="border-t border-line px-4 py-3">
          {modal.choices.length > 0 ? (
            done ? (
              <div className="flex flex-col gap-2">
                {modal.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => resolveStoryChoice(choice.id)}
                    className="btn w-full px-3 py-2.5 text-left normal-case tracking-normal"
                  >
                    <span className="block text-[12px]">{choice.label}</span>
                    <span className="mt-0.5 block text-[11px] tracking-[0.02em] text-dim">
                      {choice.detail}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] uppercase tracking-[0.14em] text-dim">
                  transmission…
                </span>
                <button
                  type="button"
                  className="text-[11px] uppercase tracking-[0.12em] text-mute underline decoration-line-bright underline-offset-4 hover:text-phos"
                  onClick={skip}
                >
                  passer
                </button>
              </div>
            )
          ) : (
            <div className="flex items-center justify-between gap-3">
              {modal.epilogue && done ? (
                <span className="text-[11px] uppercase tracking-[0.12em] text-phos-dim">
                  {modal.epilogue}
                </span>
              ) : (
                <span className="text-[11px] uppercase tracking-[0.12em] text-dim">
                  {done ? 'fin de transmission' : 'transmission…'}
                </span>
              )}
              <div className="flex items-center gap-3">
                {!done && (
                  <button
                    type="button"
                    className="text-[11px] uppercase tracking-[0.12em] text-mute underline decoration-line-bright underline-offset-4 hover:text-phos"
                    onClick={skip}
                  >
                    passer
                  </button>
                )}
                <button
                  type="button"
                  className="btn px-3 py-2 text-[11px]"
                  onClick={dismissStory}
                  disabled={!done}
                >
                  {isFinal ? 'terminer' : 'continuer'}
                </button>
              </div>
            </div>
          )}
        </footer>
      </div>
    </div>
  )
}

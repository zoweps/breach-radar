import { useState } from 'react'
import { Copy, RefreshCw } from 'lucide-react'
import { useGameStore } from '../store/useGameStore'

interface SaveMenuProps {
  open: boolean
  onClose: () => void
}

type Mode = 'idle' | 'export' | 'import' | 'delete'

const STATUS_LABEL: Record<string, string> = {
  fresh: 'aucune sauvegarde locale',
  restored: 'sauvegarde chargée au démarrage',
  corrupt: 'sauvegarde illisible — secours conservé',
  imported: 'sauvegarde importée',
  deleted: 'sauvegarde locale supprimée',
}

/** Paramètres : sauvegarde manuelle, export texte, import et suppression. */
export function SaveMenu({ open, onClose }: SaveMenuProps) {
  const save = useGameStore((state) => state.snapshot.save)
  const saveNow = useGameStore((state) => state.saveNow)
  const exportSave = useGameStore((state) => state.exportSave)
  const importSave = useGameStore((state) => state.importSave)
  const deleteSave = useGameStore((state) => state.deleteSave)

  const [mode, setMode] = useState<Mode>('idle')
  const [exported, setExported] = useState('')
  const [importText, setImportText] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  if (!open) return null

  const lastSaved =
    save.lastSavedAt > 0
      ? new Date(save.lastSavedAt).toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : null

  const startExport = () => {
    setExported(exportSave())
    setCopied(false)
    setMessage(null)
    setMode('export')
  }

  const copyExport = async () => {
    try {
      await navigator.clipboard.writeText(exported)
      setCopied(true)
    } catch {
      setCopied(false)
      setMessage('copie refusée par le navigateur — sélectionnez le texte.')
    }
  }

  const runImport = () => {
    if (!importText.trim()) return
    if (importSave(importText)) {
      setMessage('sauvegarde importée et réécrite.')
      setImportText('')
      setMode('idle')
    } else {
      setMessage('import refusé : JSON illisible, version ou données invalides.')
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-void/85 p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Paramètres et sauvegarde"
    >
      <div className="story-in panel max-h-[90vh] w-full max-w-[620px] overflow-y-auto border-phos/50 bg-panel">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <span className="text-[12px] uppercase tracking-[0.16em] text-phos">
            [ PARAMÈTRES ] · SAUVEGARDE
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-[12px] uppercase tracking-[0.12em] text-mute underline decoration-line-bright underline-offset-4 hover:text-phos"
          >
            fermer
          </button>
        </header>

        <div className="px-4 py-3">
          <p className="text-[12px] text-mute">
            {STATUS_LABEL[save.status] ?? save.status}
            {lastSaved ? ` · dernière écriture ${lastSaved}` : ''}
            {save.backedUp ? ' · secours disponible' : ''}
          </p>
          <p className="mt-1 text-[11px] text-dim">
            Sauvegarde automatique toutes les 10 secondes et à la fermeture de la page.
          </p>
          {save.status === 'corrupt' && save.message && (
            <p className="mt-1 text-[11px] text-ember">motif : {save.message}</p>
          )}
          {message && <p className="mt-2 text-[11px] text-phos">{message}</p>}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                const ok = saveNow()
                setMessage(ok ? 'sauvegarde écrite.' : 'écriture impossible (stockage bloqué).')
              }}
              className="btn flex items-center justify-center gap-2 px-2 py-2 text-[11px]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.8} /> sauvegarder
            </button>
            <button
              type="button"
              onClick={startExport}
              className="btn px-2 py-2 text-[11px]"
            >
              exporter
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('import')
                setMessage(null)
              }}
              className="btn px-2 py-2 text-[11px]"
            >
              importer
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('delete')
                setMessage(null)
              }}
              className="btn border-ember/40 px-2 py-2 text-[11px] text-ember hover:border-ember hover:bg-ember hover:text-void"
            >
              supprimer
            </button>
          </div>

          {mode === 'export' && (
            <div className="mt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-[0.12em] text-phos-dim">
                  sauvegarde exportée
                </span>
                <button
                  type="button"
                  onClick={copyExport}
                  className="btn flex items-center gap-1.5 px-2 py-1 text-[10px]"
                >
                  <Copy className="h-3 w-3" strokeWidth={1.8} /> {copied ? 'copié' : 'copier'}
                </button>
              </div>
              <textarea
                readOnly
                value={exported}
                onFocus={(event) => event.currentTarget.select()}
                className="mt-1.5 h-32 w-full resize-none border border-line bg-void px-2 py-1.5 text-[10px] leading-snug text-mute outline-none focus:border-phos-dim"
                spellCheck={false}
              />
            </div>
          )}

          {mode === 'import' && (
            <div className="mt-3">
              <span className="text-[11px] uppercase tracking-[0.12em] text-phos-dim">
                coller une sauvegarde
              </span>
              <textarea
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
                placeholder='{"version":1,"savedAt":…,"data":…}'
                className="mt-1.5 h-32 w-full resize-none border border-line bg-void px-2 py-1.5 text-[10px] leading-snug text-ink outline-none placeholder:text-dim focus:border-phos-dim"
                spellCheck={false}
              />
              <div className="mt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMode('idle')}
                  className="btn px-2.5 py-1.5 text-[10px]"
                >
                  annuler
                </button>
                <button
                  type="button"
                  onClick={runImport}
                  disabled={!importText.trim()}
                  className="btn px-2.5 py-1.5 text-[10px]"
                >
                  importer
                </button>
              </div>
            </div>
          )}

          {mode === 'delete' && (
            <div className="mt-3 border border-ember/40 px-3 py-2.5">
              <p className="text-[12px] text-ember">Supprimer la sauvegarde locale ?</p>
              <p className="mt-1 text-[11px] leading-snug text-dim">
                Le run en cours continue, mais plus rien ne sera restauré au prochain
                chargement. La clé de secours éventuelle n’est pas touchée.
              </p>
              <div className="mt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMode('idle')}
                  className="btn px-2.5 py-1.5 text-[10px]"
                >
                  annuler
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteSave()
                    setMode('idle')
                    setMessage('sauvegarde locale supprimée.')
                  }}
                  className="btn border-ember/50 px-2.5 py-1.5 text-[10px] text-ember hover:bg-ember hover:text-void"
                >
                  confirmer la suppression
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

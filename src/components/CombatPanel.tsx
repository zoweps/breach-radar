import { ICE_DEFINITIONS } from '../data/enemies'
import type { CombatLogKind } from '../engine/GameEngine'
import { useGameStore } from '../store/useGameStore'

const LOG_TONE: Record<CombatLogKind, string> = {
  player: 'text-phos-dim',
  enemy: 'text-ember',
  system: 'text-mute',
  loot: 'text-phos',
  level: 'text-phos',
}

function Bar({ ratio, tone }: { ratio: number; tone: string }) {
  return (
    <div className="h-[3px] bg-line">
      <div className={`h-full ${tone}`} style={{ width: `${Math.round(ratio * 100)}%` }} />
    </div>
  )
}

/** Combat en cours, intégrité du Terminal et journal coup par coup. */
export function CombatPanel() {
  const snapshot = useGameStore((state) => state.snapshot)
  const probeIce = useGameStore((state) => state.probeIce)
  const { combat, character } = snapshot
  const target = combat.target
  const offline = character.offlineRemaining > 0
  const integrityRatio = character.integrity / Math.max(1, character.maxIntegrity)
  const hpRatio = target ? target.hp / Math.max(1, target.maxHp) : 0

  return (
    <section className="panel flex flex-col">
      <header className="panel-head">
        <span>
          <span className="text-phos">[</span> PARE-FEU <span className="text-phos">]</span>
        </span>
        <span className={offline ? 'text-ember' : target ? 'text-ember' : 'text-phos-dim'}>
          {offline ? `HORS LIGNE ${character.offlineRemaining.toFixed(1)}s` : target ? 'CONFLIT' : 'VEILLE'}
        </span>
      </header>

      <div className="border-b border-line px-3 py-2">
        <div className="flex items-baseline justify-between text-[8px] uppercase tracking-[0.2em]">
          <span className="text-dim">intégrité terminal</span>
          <span
            className={`tabular-nums ${integrityRatio < 0.3 ? 'text-danger' : 'text-ink'}`}
          >
            {character.integrity} / {character.maxIntegrity}
          </span>
        </div>
        <div className="mt-1">
          <Bar ratio={integrityRatio} tone={integrityRatio < 0.3 ? 'bg-danger' : 'bg-phos'} />
        </div>
      </div>

      {target ? (
        <div className="px-3 py-2">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 flex-1 truncate text-[11px] text-ember">{target.name}</p>
            <span className="shrink-0 text-[8px] uppercase tracking-[0.14em] text-ember">
              {target.boss ? 'boss' : ICE_DEFINITIONS[target.kind].label} · niv {target.level}
            </span>
          </div>

          <div className="mt-1 flex items-baseline justify-between text-[9px] tabular-nums text-dim">
            <span>PV</span>
            <span>
              {target.hp} / {target.maxHp}
            </span>
          </div>
          <div className="mt-1 h-1.5 bg-line">
            <div
              className="h-full bg-ember transition-[width] duration-150"
              style={{ width: `${Math.round(hpRatio * 100)}%` }}
            />
          </div>

          <div className="mt-2 flex items-baseline justify-between text-[8px] uppercase tracking-[0.16em]">
            <span className="text-dim">alerte</span>
            <span className="tabular-nums text-ember">{Math.round(target.alert * 100)} %</span>
          </div>
          <div className="mt-1">
            <Bar ratio={target.alert} tone="bg-ember" />
          </div>

          <div className="mt-2 flex items-baseline justify-between text-[8px] uppercase tracking-[0.12em] text-dim">
            <span>
              riposte {target.damage} · +{target.xp} xp
            </span>
            <span className="tabular-nums text-phos-dim">{combat.dps.toFixed(1)} dps</span>
          </div>

          <button
            type="button"
            className="btn mt-2 w-full"
            onClick={() => probeIce(target.key)}
            disabled={!combat.probeReady}
          >
            {offline
              ? 'terminal hors ligne'
              : combat.probeReady
                ? 'sonde offensive'
                : `recharge ${combat.probeCooldown.toFixed(1)}s`}
          </button>
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[8px] uppercase tracking-[0.14em] text-dim">tir auto</span>
            <div className="h-[2px] flex-1 bg-line">
              <div
                className="h-full bg-phos-dim"
                style={{ width: `${Math.round(combat.playerProgress * 100)}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="px-3 py-2">
          <p className="text-[10px] leading-relaxed text-mute">
            {offline
              ? 'Reboot du terminal en cours. La sonde reprendra automatiquement.'
              : combat.blocked > 0
                ? `${combat.blocked} hex du front sont verrouillés par des pare-feux. Cliquez un ICE pour lancer le combat.`
                : 'Aucun pare-feu ciblé. Sondez le front : un ICE détecté est pris pour cible automatiquement.'}
          </p>
        </div>
      )}

      <div className="mt-auto border-t border-line px-3 py-2">
        <p className="term-label mb-1">journal</p>
        <ul className="max-h-[88px] space-y-px overflow-y-auto pr-1 text-[9px] leading-snug">
          {combat.log.map((entry) => (
            <li key={entry.serial} className={`truncate ${LOG_TONE[entry.kind]}`}>
              <span className="text-dim">›</span> {entry.text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

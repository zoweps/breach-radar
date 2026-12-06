import {
  Crosshair,
  HeartPulse,
  Lock,
  Shield,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { ICE_DEFINITIONS, type IceIcon } from '../data/enemies'
import type { CombatLogKind } from '../engine/GameEngine'
import { useGameStore } from '../store/useGameStore'
import { SkillBar } from './SkillBar'

const LOG_TONE: Record<CombatLogKind, string> = {
  player: 'text-phos-dim',
  enemy: 'text-ember',
  system: 'text-mute',
  loot: 'text-phos',
  level: 'text-phos',
}

const ICE_ICONS: Record<IceIcon, LucideIcon> = {
  shield: Shield,
  burst: Zap,
  target: Crosshair,
  regen: HeartPulse,
  lock: Lock,
  swarm: Users,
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

  const targetDefinition = target ? ICE_DEFINITIONS[target.kind] : null
  const TargetIcon = targetDefinition ? ICE_ICONS[targetDefinition.icon] : null
  const lockedOut = combat.skillLock > 0

  return (
    <section className="flex flex-1 flex-col">
      <header className="panel-head">
        <span>
          <span className="text-phos">[</span> PARE-FEU <span className="text-phos">]</span>
        </span>
        <span className={offline ? 'text-ember' : target ? 'text-ember' : 'text-phos-dim'}>
          {offline ? `HORS LIGNE ${character.offlineRemaining.toFixed(1)}s` : target ? 'CONFLIT' : 'VEILLE'}
        </span>
      </header>

      <div className="border-b border-line px-3.5 py-2.5">
        <div className="flex items-baseline justify-between text-[11px] uppercase tracking-[0.14em]">
          <span className="text-mute">intégrité terminal</span>
          <span
            className={`text-[13px] leading-none tabular-nums ${
              integrityRatio < 0.3 ? 'text-danger' : 'text-ink'
            }`}
          >
            {character.integrity} / {character.maxIntegrity}
          </span>
        </div>
        <div className="mt-1.5">
          <Bar ratio={integrityRatio} tone={integrityRatio < 0.3 ? 'bg-danger' : 'bg-phos'} />
        </div>
        {lockedOut && (
          <p className="mt-1.5 text-[11px] uppercase tracking-[0.1em] text-danger">
            verrou ▸ compétences indisponibles {combat.skillLock.toFixed(1)}s
          </p>
        )}
      </div>

      {target && targetDefinition && TargetIcon ? (
        <div className="px-3.5 py-3">
          <div className="flex items-start justify-between gap-2">
            <p className="flex min-w-0 flex-1 items-center gap-1.5">
              <TargetIcon
                className="h-4 w-4 shrink-0"
                style={{ color: targetDefinition.color }}
                strokeWidth={1.9}
              />
              <span className="truncate text-[15px]" style={{ color: targetDefinition.color }}>
                {target.name}
              </span>
            </p>
            <span className="shrink-0 text-[11px] uppercase tracking-[0.1em] text-ember">
              {target.boss ? 'boss' : targetDefinition.label} · niv {target.level}
            </span>
          </div>

          <p className="mt-1 text-[11px] leading-snug text-mute">
            {targetDefinition.trait}
            {target.boss ? (
              <span className={target.phase > 1 ? 'text-danger' : 'text-phos-dim'}>
                {' '}
                · phase {target.phase}
              </span>
            ) : null}
          </p>

          <div className="mt-2 flex items-baseline justify-between text-[11px] tabular-nums text-mute">
            <span>PV</span>
            <span className="text-[13px] text-ink">
              {target.hp} / {target.maxHp}
            </span>
          </div>
          <div className="mt-1 h-2 bg-line">
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${Math.round(hpRatio * 100)}%`,
                backgroundColor: targetDefinition.color,
              }}
            />
          </div>

          <div className="mt-2.5 flex items-baseline justify-between text-[11px] uppercase tracking-[0.12em]">
            <span className="text-mute">alerte</span>
            <span className="text-[13px] leading-none tabular-nums text-ember">
              {Math.round(target.alert * 100)} %
            </span>
          </div>
          <div className="mt-1.5">
            <Bar ratio={target.alert} tone="bg-ember" />
          </div>

          <div className="mt-2.5 flex items-baseline justify-between text-[11px] uppercase tracking-[0.08em] text-mute">
            <span>
              riposte {target.damage} · +{target.xp} xp
            </span>
            <span className="tabular-nums text-phos-dim">{combat.dps.toFixed(1)} dps</span>
          </div>

          <button
            type="button"
            className="btn mt-2.5 w-full"
            onClick={() => probeIce(target.key)}
            disabled={!combat.probeReady}
          >
            {offline
              ? 'terminal hors ligne'
              : combat.probeReady
                ? 'sonde offensive'
                : `recharge ${combat.probeCooldown.toFixed(1)}s`}
          </button>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-[0.1em] text-mute">tir auto</span>
            <div className="h-[3px] flex-1 bg-line">
              <div
                className="h-full bg-phos-dim"
                style={{ width: `${Math.round(combat.playerProgress * 100)}%` }}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="px-3.5 py-3">
          <p className="text-[13px] leading-relaxed text-mute">
            {offline
              ? 'Reboot du terminal en cours. La sonde reprendra automatiquement.'
              : combat.blocked > 0
                ? `${combat.blocked} hex du front sont verrouillés par des pare-feux. Cliquez un ICE pour lancer le combat.`
                : 'Aucun pare-feu ciblé. Sondez le front : un ICE détecté est pris pour cible automatiquement.'}
          </p>
        </div>
      )}

      <SkillBar />

      <div className="mt-3 flex flex-1 flex-col border-t border-line px-3.5 py-2.5">
        <p className="term-label mb-1.5">journal</p>
        <ul className="min-h-[80px] flex-1 space-y-1 overflow-y-auto pr-1 text-[11px] leading-snug">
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

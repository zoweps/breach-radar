import { EyeOff, Lock, Radar, Zap, type LucideIcon } from 'lucide-react'
import { SKILL_ORDER, type SkillIcon } from '../data/skills'
import type { SkillView } from '../engine/GameEngine'
import { useGameStore } from '../store/useGameStore'

const ICONS: Record<SkillIcon, LucideIcon> = {
  zap: Zap,
  'eye-off': EyeOff,
  radar: Radar,
}

const RING_RADIUS = 15
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

interface SkillButtonProps {
  skill: SkillView
  compact: boolean
  lockedOut: boolean
  onUse: () => void
}

function SkillButton({ skill, compact, lockedOut, onUse }: SkillButtonProps) {
  const Icon = ICONS[skill.icon]
  const active = skill.active
  const progress =
    skill.duration > 0 ? Math.max(0, Math.min(1, skill.remaining / skill.duration)) : 0
  const tone = !skill.unlocked
    ? 'text-dim'
    : skill.blockedBy === 'lock' || lockedOut
      ? 'text-danger'
      : active
        ? 'text-cyan'
        : skill.ready
          ? 'text-cyan'
          : 'text-mute'

  const status = !skill.unlocked
    ? `niv ${skill.unlockLevel}`
    : lockedOut
      ? 'verrouillé'
      : skill.blockedBy === 'cooldown'
        ? `${skill.remaining.toFixed(skill.remaining < 10 ? 1 : 0)}s`
        : skill.blockedBy === 'cost'
          ? 'fonds'
          : active
            ? `${Math.ceil(skill.activeRemaining)}s`
            : 'prêt'

  return (
    <button
      type="button"
      onClick={onUse}
      disabled={!skill.ready || lockedOut}
      title={`${skill.name} (${skill.hotkey}) · ${skill.detail} · coût ${skill.costLabel}`}
      aria-label={`${skill.name} ${skill.hotkey} · ${status}`}
      className={`group relative flex min-w-0 flex-1 items-center gap-2 border px-2 py-1.5 text-left transition-colors ${
        active
          ? 'border-cyan bg-cyan/15'
          : skill.ready && !lockedOut
            ? 'border-cyan/35 bg-panel-2 hover:border-cyan hover:bg-cyan/10'
            : 'border-line bg-panel'
      } ${compact ? '' : 'sm:px-2.5'}`}
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center">
        <svg viewBox="0 0 36 36" className="absolute inset-0 h-9 w-9 -rotate-90">
          <circle cx="18" cy="18" r={RING_RADIUS} fill="none" className="stroke-line" strokeWidth="2" />
          <circle
            cx="18"
            cy="18"
            r={RING_RADIUS}
            fill="none"
            stroke={active ? '#5fd9e8' : skill.ready ? 'rgba(95, 217, 232, 0.75)' : '#93b3a8'}
            strokeWidth="2"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * progress}
            strokeLinecap="butt"
          />
        </svg>
        {skill.unlocked ? (
          <Icon className={`h-4 w-4 ${tone}`} strokeWidth={1.8} />
        ) : (
          <Lock className="h-3.5 w-3.5 text-dim" strokeWidth={1.8} />
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-1">
          <span className={`truncate text-[11px] uppercase tracking-[0.08em] ${tone}`}>
            {skill.name}
          </span>
          <span className="shrink-0 text-[10px] tabular-nums text-dim">{status}</span>
        </span>
        <span className="mt-0.5 flex items-baseline justify-between gap-1 text-[10px] text-mute">
          <span className="truncate">{skill.costLabel}</span>
          <span className="shrink-0 border border-cyan/35 px-1 leading-tight text-cyan-dim">
            {skill.hotkey}
          </span>
        </span>
      </span>
    </button>
  )
}

/** Trois compétences actives, sous le radar et dans l'onglet Combat. */
export function SkillBar({ compact = false }: { compact?: boolean }) {
  const skills = useGameStore((state) => state.snapshot.skills)
  const skillLock = useGameStore((state) => state.snapshot.combat.skillLock)
  const useSkill = useGameStore((state) => state.useSkill)
  const lockedOut = skillLock > 0

  return (
    <div className={`shrink-0 border-t border-line bg-panel px-2 ${compact ? 'py-1.5' : 'px-3.5 py-2'}`}>
      <div className="mb-1 flex items-baseline justify-between text-[10px] uppercase tracking-[0.14em] text-mute">
        <span>compétences</span>
        <span className={lockedOut ? 'text-danger' : 'text-dim'}>
          {lockedOut ? `verrou ${skillLock.toFixed(1)}s` : 'q · w · e'}
        </span>
      </div>
      <div className="flex gap-1">
        {SKILL_ORDER.map((id) => {
          const skill = skills[id]
          return (
            <SkillButton
              key={id}
              skill={skill}
              compact={compact}
              lockedOut={lockedOut}
              onUse={() => useSkill(id)}
            />
          )
        })}
      </div>
    </div>
  )
}

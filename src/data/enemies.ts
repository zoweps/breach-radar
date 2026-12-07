/**
 * Pare-feux ICE : archétypes, mise à l'échelle par anneau et état d'un ennemi.
 * Les valeurs de combat restent des `number` bornés (pas de progression
 * exponentielle) ; seule l'économie passe par break_eternity.js.
 */

export type IceKind =
  | 'sentinelle'
  | 'brouilleur'
  | 'traceur'
  | 'regenerateur'
  | 'verrouilleur'
  | 'essaimeur'

export const ICE_KIND_ORDER: readonly IceKind[] = [
  'sentinelle',
  'brouilleur',
  'traceur',
  'regenerateur',
  'verrouilleur',
  'essaimeur',
]

/** Icône logique traduite en composant côté interface. */
export type IceIcon = 'shield' | 'burst' | 'target' | 'regen' | 'lock' | 'swarm'

export interface IceDefinition {
  kind: IceKind
  label: string
  code: string
  trait: string
  /** Ligne de journal explicite quand la mécanique se déclenche. */
  tell: string
  icon: IceIcon
  color: string
  /** Multiplicateurs appliqués aux valeurs de base de l'anneau. */
  hp: number
  damage: number
  /** Secondes pour que l'alerte atteigne 100 % (une riposte). */
  alertSeconds: number
  xp: number
}

export const ICE_DEFINITIONS: Record<IceKind, IceDefinition> = {
  sentinelle: {
    kind: 'sentinelle',
    label: 'Sentinelle',
    code: 'SNT',
    trait: 'Blindée · riposte lente mais lourde',
    tell: 'Blindage compact : encaisse sans broncher.',
    icon: 'shield',
    color: '#ffb454',
    hp: 1.25,
    damage: 1,
    alertSeconds: 4.4,
    xp: 1.15,
  },
  brouilleur: {
    kind: 'brouilleur',
    label: 'Brouilleur',
    code: 'BRL',
    trait: 'Fragile · alerte très rapide',
    tell: 'Émission instable : l’alerte monte vite.',
    icon: 'burst',
    color: '#ffd06b',
    hp: 0.8,
    damage: 0.72,
    alertSeconds: 2.6,
    xp: 1,
  },
  traceur: {
    kind: 'traceur',
    label: 'Traceur',
    code: 'TRC',
    trait: 'Furtif · frappe fort, alerte lente',
    tell: 'Signature furtive : la riposte fait mal.',
    icon: 'target',
    color: '#f2a65a',
    hp: 0.7,
    damage: 1.6,
    alertSeconds: 5.2,
    xp: 1.3,
  },
  regenerateur: {
    kind: 'regenerateur',
    label: 'Régénérateur',
    code: 'RGN',
    trait: 'Se répare s’il n’est pas fini vite',
    tell: 'RÉGÉNÉRATION ▸ se répare si vous ralentissez.',
    icon: 'regen',
    color: '#ffc247',
    hp: 1.1,
    damage: 0.9,
    alertSeconds: 3.8,
    xp: 1.25,
  },
  verrouilleur: {
    kind: 'verrouilleur',
    label: 'Verrouilleur',
    code: 'VRL',
    trait: 'Verrouille les compétences actives',
    tell: 'VERROU ▸ contre-mesure : compétences bloquées.',
    icon: 'lock',
    color: '#e8a13c',
    hp: 1,
    damage: 0.85,
    alertSeconds: 3.4,
    xp: 1.45,
  },
  essaimeur: {
    kind: 'essaimeur',
    label: 'Essaimeur',
    code: 'ESM',
    trait: 'Invoque des renforts',
    tell: 'ESSAIM ▸ un renfort se déploie sur un hex adjacent.',
    icon: 'swarm',
    color: '#ffbe6b',
    hp: 1.35,
    damage: 0.8,
    alertSeconds: 4,
    xp: 1.4,
  },
}

export interface IceState {
  kind: IceKind
  boss: boolean
  name: string
  code: string
  level: number
  hp: number
  maxHp: number
  damage: number
  alertSeconds: number
  xp: number
  /** Phase de combat : 1, puis 2 à mi-vie pour les noyaux. */
  phase: number
  /** Secondes écoulées depuis le dernier dégât subi (Régénérateur). */
  regenIdle: number
  /** Compte à rebours de la mécanique spéciale (invocation, verrou). */
  abilityTimer: number
}

const ICE_HP_BASE = 46
const ICE_HP_PER_RING = 1.62
const ICE_DAMAGE_BASE = 5
const ICE_DAMAGE_PER_RING = 1.42
const ICE_XP_BASE = 26
const ICE_XP_PER_RING = 1.5

const BOSS_HP_MULTIPLIER = 3.6
const BOSS_DAMAGE_MULTIPLIER = 2
const BOSS_XP_MULTIPLIER = 9

/** Délai d’invocation d’un Essaimeur (secondes). */
export const SPAWN_INTERVAL = 8
/** Délai entre deux verrous d’un Verrouilleur (secondes). */
export const VERROU_INTERVAL = 9
/** Intervalle entre deux réparations d’un Régénérateur (secondes). */
export const REGEN_INTERVAL_SECONDS = 3
/** Fraction de PV maximaux réparée à chaque pulsation. */
export const REGEN_FRACTION = 0.06

const NAMES: Record<IceKind, readonly string[]> = {
  sentinelle: ['Sentinelle', 'Gardien', 'Vigie', 'Égide'],
  brouilleur: ['Brouilleur', 'Grésilleur', 'Parasite', 'Cacophonie'],
  traceur: ['Traceur', 'Traqueur', 'Limier', 'Éclaireur'],
  regenerateur: ['Régénérateur', 'Souche', 'Mycose', 'Réplique'],
  verrouilleur: ['Verrouilleur', 'Geôlier', 'Cadenas', 'Étau'],
  essaimeur: ['Essaimeur', 'Ruche', 'Grouillement', 'Nid'],
}

const BOSS_NAMES: readonly string[] = [
  'NOYAU SENTINELLE',
  'ARCHONTE',
  'CERBÈRE',
  'GOUFFRE',
]

/**
 * Nombre de pare-feux par anneau. Le dernier anneau est le secteur du Boss :
 * il conserve quelques ICE classiques puis un noyau nettement plus coriace.
 */
export function iceCountForRing(
  ring: number,
  maxRing: number,
): { normals: number; boss: boolean } {
  if (ring <= 0) return { normals: 0, boss: false }
  if (ring >= maxRing) {
    return { normals: Math.max(2, Math.min(5, maxRing - 2)), boss: true }
  }
  return { normals: Math.min(4, 1 + Math.floor((ring - 1) * 0.8)), boss: false }
}

export function createIceState(
  ring: number,
  kind: IceKind,
  boss: boolean,
  variant: number,
  maxRing: number,
  securityTier = 1,
): IceState {
  const definition = ICE_DEFINITIONS[kind]
  const tierStep = Math.max(0, Math.floor(securityTier) - 1)
  const hp = Math.round(
    ICE_HP_BASE *
      Math.pow(ICE_HP_PER_RING, ring - 1) *
      (boss ? ICE_DEFINITIONS.sentinelle.hp : definition.hp) *
      (boss ? BOSS_HP_MULTIPLIER : 1) *
      (1 + tierStep * 0.6),
  )
  const damage = Math.round(
    ICE_DAMAGE_BASE *
      Math.pow(ICE_DAMAGE_PER_RING, ring - 1) *
      (boss ? ICE_DEFINITIONS.sentinelle.damage : definition.damage) *
      (boss ? BOSS_DAMAGE_MULTIPLIER : 1) *
      (1 + tierStep * 0.45),
  )
  const xp = Math.round(
    ICE_XP_BASE *
      Math.pow(ICE_XP_PER_RING, ring - 1) *
      definition.xp *
      (boss ? BOSS_XP_MULTIPLIER : 1) *
      (1 + tierStep * 0.2),
  )

  const pool = boss ? BOSS_NAMES : NAMES[kind]
  const name = pool[variant % pool.length]
  const code = boss
    ? `ICE-${String(ring).padStart(2, '0')}-NX`
    : `${definition.code}-${String(ring).padStart(2, '0')}${String(variant + 1).padStart(2, '0')}`

  return {
    kind: boss ? 'sentinelle' : kind,
    boss,
    name: name ?? 'ICE',
    code,
    level: ring >= maxRing && boss ? ring + 1 : ring,
    hp,
    maxHp: hp,
    damage,
    alertSeconds: definition.alertSeconds * (boss ? 1.1 : 1),
    xp,
    phase: 1,
    regenIdle: 0,
    abilityTimer:
      kind === 'essaimeur' ? SPAWN_INTERVAL : kind === 'verrouilleur' ? VERROU_INTERVAL : 0,
  }
}

export function isIceKind(value: unknown): value is IceKind {
  return typeof value === 'string' && (ICE_KIND_ORDER as readonly string[]).includes(value)
}

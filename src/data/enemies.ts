/**
 * Pare-feux ICE : archétypes, mise à l'échelle par anneau et état d'un ennemi.
 * Les valeurs de combat restent des `number` bornés (pas de progression
 * exponentielle) ; seule l'économie passe par break_eternity.js.
 */

export type IceKind = 'sentinelle' | 'brouilleur' | 'traceur'

export const ICE_KIND_ORDER: readonly IceKind[] = ['sentinelle', 'brouilleur', 'traceur']

export interface IceDefinition {
  kind: IceKind
  label: string
  code: string
  trait: string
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
    hp: 0.7,
    damage: 1.6,
    alertSeconds: 5.2,
    xp: 1.3,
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

const NAMES: Record<IceKind, readonly string[]> = {
  sentinelle: ['Sentinelle', 'Gardien', 'Vigie', 'Égide'],
  brouilleur: ['Brouilleur', 'Grésilleur', 'Parasite', 'Cacophonie'],
  traceur: ['Traceur', 'Traqueur', 'Limier', 'Éclaireur'],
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
    alertSeconds:
      definition.alertSeconds * (boss ? 1.1 : 1),
    xp,
  }
}

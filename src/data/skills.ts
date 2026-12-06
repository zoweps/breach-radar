/**
 * Compétences actives du Terminal : trois outils à recharge, débloqués par le
 * niveau et améliorés par des talents. Données pures : aucune dépendance React.
 */

export type SkillId = 'overcharge' | 'jam' | 'deepscan'

export type SkillIcon = 'zap' | 'eye-off' | 'radar'

export type SkillCostKind = 'telemetry' | 'integrity'

export interface SkillDefinition {
  id: SkillId
  name: string
  code: string
  icon: SkillIcon
  /** Touche clavier (Q, W, E). */
  hotkey: string
  /** Niveau du personnage qui débloque la compétence. */
  unlockLevel: number
  /** Recharge de base, en secondes. */
  cooldown: number
  costKind: SkillCostKind
  /**
   * Coût : Télémétrie de base à l'anneau 1 (mise à l'échelle du rendement
   * d'anneau), ou fraction de l'intégrité maximale.
   */
  costBase: number
  description: string
  detail: string
}

export const SKILLS: Record<SkillId, SkillDefinition> = {
  overcharge: {
    id: 'overcharge',
    name: 'Surcharge',
    code: 'OVR',
    icon: 'zap',
    hotkey: 'Q',
    unlockLevel: 3,
    cooldown: 16,
    costKind: 'telemetry',
    costBase: 14,
    description: 'Charge un tir critique garanti.',
    detail: 'Le prochain tir frappe ×2,6 et critique à coup sûr.',
  },
  jam: {
    id: 'jam',
    name: 'Brouillage',
    code: 'BRG',
    icon: 'eye-off',
    hotkey: 'W',
    unlockLevel: 5,
    cooldown: 22,
    costKind: 'integrity',
    costBase: 0.12,
    description: 'Fige la montée d’alerte des ICE.',
    detail: 'L’alerte de la cible ne monte plus pendant 6 s.',
  },
  deepscan: {
    id: 'deepscan',
    name: 'Scan profond',
    code: 'SCP',
    icon: 'radar',
    hotkey: 'E',
    unlockLevel: 8,
    cooldown: 14,
    costKind: 'telemetry',
    costBase: 26,
    description: 'Balayage large du front, types d’ICE exposés.',
    detail: 'Révèle 4 hex du front et affiche le type des ICE pendant 14 s.',
  },
}

export const SKILL_ORDER: readonly SkillId[] = ['overcharge', 'jam', 'deepscan']

/** Durée de base du brouillage (secondes). */
export const JAM_SECONDS = 6
/** Durée d’exposition des types d’ICE après un scan profond (secondes). */
export const DEEP_SCAN_SECONDS = 14
/** Hexagones révélés par un scan profond, avant bonus de talent. */
export const DEEP_SCAN_HEXES = 4
/** Multiplicateur du tir chargé par SURCHARGE, avant bonus de talent. */
export const OVERCHARGE_MULTIPLIER = 2.6
/** Durée du verrou imposé par un Verrouilleur ou un noyau en phase 2. */
export const SKILL_LOCK_SECONDS = 5

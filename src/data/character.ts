import {
  MODULE_SLOTS,
  type AffixStat,
  type ModuleItem,
  type ModuleSlot,
} from './modules'
import { ZERO_TALENT_BONUSES, type TalentBonuses } from './talents'

/** Statistiques du Terminal au niveau 1. */
export const BASE_STATS = {
  puissance: 14,
  cadence: 1,
  furtivite: 0,
  integrite: 100,
} as const

/** Gain de statistiques par niveau. */
export const LEVEL_GROWTH = {
  puissance: 2.6,
  cadence: 0.012,
  furtivite: 0.5,
  integrite: 14,
} as const

export const CRIT_BASE = 0.12
export const CRIT_MULT_BASE = 2.1

/** XP nécessaire pour passer du niveau courant au suivant. */
export function levelXpCost(level: number): number {
  return Math.round(60 * Math.pow(1.42, level - 1))
}

export type Equipment = Record<ModuleSlot, ModuleItem | null>

export function emptyEquipment(): Equipment {
  return { processor: null, antenna: null, firewall: null }
}

/** Bonus permanents du prestige (appliqués à tous les calculs du Terminal). */
export interface PermanentBonuses {
  puissancePct: number
  cadencePct: number
  integrityPct: number
}

export const ZERO_PERMANENT_BONUSES: PermanentBonuses = {
  puissancePct: 0,
  cadencePct: 0,
  integrityPct: 0,
}

export interface CharacterStats {
  puissance: number
  cadence: number
  furtivite: number
  integrite: number
  /** Probabilité de coup critique (0 → 1). */
  critPct: number
  /** Multiplicateur appliqué aux coups critiques. */
  critMult: number
  /** Bonus de Télémétrie apporté par l'équipement, en %. */
  telemetryPct: number
  /** Dégâts par seconde théoriques, critiques inclus. */
  dps: number
  /** Multiplicateur appliqué à la vitesse de remplissage de l'alerte ICE. */
  alertSlow: number
}

function round(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals)
  return Math.round(value * factor) / factor
}

/**
 * Fusionne les affixes équipés, la progression de niveau et les talents.
 * Fonction pure : le moteur peut la rappeler à chaque équipement ou niveau.
 */
export function computeCharacter(
  level: number,
  equipment: Equipment,
  talents: TalentBonuses = ZERO_TALENT_BONUSES,
  permanent: PermanentBonuses = ZERO_PERMANENT_BONUSES,
): CharacterStats {
  const bonuses: Record<AffixStat, number> = {
    puissance: 0,
    puissancePct: 0,
    cadencePct: 0,
    furtivite: 0,
    integrite: 0,
    critPct: 0,
    critDamagePct: 0,
    telemetryPct: 0,
  }

  for (const slot of MODULE_SLOTS) {
    const item = equipment[slot]
    if (!item) continue
    for (const affix of item.affixes) {
      bonuses[affix.stat] += affix.value
    }
  }

  const steps = Math.max(0, level - 1)
  const puissance =
    (BASE_STATS.puissance + LEVEL_GROWTH.puissance * steps + bonuses.puissance) *
    (1 + bonuses.puissancePct / 100) *
    (1 + talents.puissancePct / 100) *
    (1 + permanent.puissancePct / 100)
  const cadence =
    (BASE_STATS.cadence + LEVEL_GROWTH.cadence * steps) *
    (1 + bonuses.cadencePct / 100) *
    (1 + talents.cadencePct / 100) *
    (1 + permanent.cadencePct / 100)
  const furtivite = BASE_STATS.furtivite + LEVEL_GROWTH.furtivite * steps + bonuses.furtivite
  const integrite = Math.round(
    (BASE_STATS.integrite + LEVEL_GROWTH.integrite * steps + bonuses.integrite) *
      (1 + talents.integrityPct / 100) *
      (1 + permanent.integrityPct / 100),
  )
  const critPct = Math.min(0.75, CRIT_BASE + bonuses.critPct / 100 + talents.critPct)
  const critMult = CRIT_MULT_BASE + bonuses.critDamagePct / 100 + talents.critDamagePct / 100
  const dps = puissance * cadence * (1 + critPct * (critMult - 1))

  return {
    puissance: round(puissance, 1),
    cadence: round(cadence, 3),
    furtivite: round(furtivite, 2),
    integrite,
    critPct: round(critPct, 4),
    critMult: round(critMult, 2),
    telemetryPct: round(bonuses.telemetryPct + talents.telemetryPct, 1),
    dps: round(dps, 1),
    alertSlow: 1 / ((1 + furtivite / 12) * (1 + talents.alertSlownessPct / 100)),
  }
}

import Decimal from 'break_eternity.js'

/** Améliorations incrémentales de base (Phase 1). */
export type UpgradeId = 'frequency' | 'signal' | 'bandwidth'

export interface UpgradeDefinition {
  id: UpgradeId
  name: string
  tagline: string
  description: string
  baseCost: Decimal
  costGrowth: Decimal
  maxLevel: number
  effectLabel: (level: number) => string
}

/** Intervalle (secondes) entre deux impulsions automatiques. */
export function autoPulseInterval(level: number): number {
  return Math.max(3.5, 9 * Math.pow(0.95, level))
}

/** L'auto-impulsion ne révèle qu'un hexagone à la fois : le clic reste roi. */
export const AUTO_REVEAL_COUNT = 1

/** Hexagones bonus révélés en plus de la cible par une sonde ciblée. */
export function targetedBonusCount(level: number): number {
  return 1 + level
}

/** Multiplicateur global de production (linéaire : coût exponentiel en face). */
export function productionMultiplier(level: number): Decimal {
  return new Decimal(1).add(level * 0.35)
}

export function upgradeCost(definition: UpgradeDefinition, level: number): Decimal {
  return definition.baseCost.mul(definition.costGrowth.pow(level))
}

export const UPGRADES: Record<UpgradeId, UpgradeDefinition> = {
  frequency: {
    id: 'frequency',
    name: 'Fréquence',
    tagline: 'Cadence de sonde',
    description: 'Réduit l’intervalle entre deux impulsions automatiques.',
    baseCost: new Decimal(60),
    costGrowth: new Decimal(1.35),
    maxLevel: 25,
    effectLabel: (level) => `auto ${autoPulseInterval(level).toFixed(2)} s`,
  },
  signal: {
    id: 'signal',
    name: 'Signal',
    tagline: 'Largeur de sonde',
    description: 'La sonde ciblée couvre davantage d’hexagones du front.',
    baseCost: new Decimal(400),
    costGrowth: new Decimal(2.5),
    maxLevel: 7,
    effectLabel: (level) => `${1 + targetedBonusCount(level)} hex par sonde`,
  },
  bandwidth: {
    id: 'bandwidth',
    name: 'Bande passante',
    tagline: 'Débit du terminal',
    description: 'Multiplie la Télémétrie/s de tous les nœuds déjà révélés.',
    baseCost: new Decimal(150),
    costGrowth: new Decimal(1.42),
    maxLevel: 100,
    effectLabel: (level) => `×${productionMultiplier(level).toStringWithDecimalPlaces(1)}`,
  },
}

export const UPGRADE_ORDER: readonly UpgradeId[] = ['frequency', 'signal', 'bandwidth']

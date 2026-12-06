/**
 * Prestige : REBOOT SYSTÈME.
 * Clés Root gagnées à chaque run, boutique permanente et paliers de sécurité
 * (New Game+). Données pures : aucun import React ni moteur.
 */

export type RootUpgradeId =
  | 'seed'
  | 'xp'
  | 'power'
  | 'talent'
  | 'yield'
  | 'loot'
  | 'scan'
  | 'integrity'
  | 'offline'
  | 'keys'
  | 'cadence'
  | 'start'

export type RootUpgradeIcon =
  | 'radar'
  | 'trending-up'
  | 'zap'
  | 'sparkles'
  | 'boxes'
  | 'gem'
  | 'scan-line'
  | 'shield'
  | 'refresh'
  | 'copy'
  | 'gauge'
  | 'terminal'

/** Bonus permanents achetés avec les Clés Root. */
export interface RootBonuses {
  /** Télémétrie offerte au début d'un run. */
  startTelemetry: number
  /** Niveau de départ du Terminal (en plus du niveau 1). */
  startLevel: number
  /** Points de talent accordés au début d'un run. */
  talentPoints: number
  xpPct: number
  powerPct: number
  cadencePct: number
  integrityPct: number
  nodeYieldPct: number
  lootLuckPct: number
  scanCostPct: number
  offlinePct: number
  keyPct: number
}

export const ZERO_ROOT_BONUSES: RootBonuses = {
  startTelemetry: 0,
  startLevel: 0,
  talentPoints: 0,
  xpPct: 0,
  powerPct: 0,
  cadencePct: 0,
  integrityPct: 0,
  nodeYieldPct: 0,
  lootLuckPct: 0,
  scanCostPct: 0,
  offlinePct: 0,
  keyPct: 0,
}

export type RootUpgradeRanks = Partial<Record<RootUpgradeId, number>>

export interface RootUpgradeDefinition {
  id: RootUpgradeId
  name: string
  icon: RootUpgradeIcon
  description: string
  maxRank: number
  baseCost: number
  costGrowth: number
  perRank: Partial<RootBonuses>
  /** Effet chiffré cumulé pour un rang donné. */
  format: (rank: number) => string
}

const pct = (value: number): string => `${Math.round(value * 10) / 10} %`

export const ROOT_UPGRADES: Record<RootUpgradeId, RootUpgradeDefinition> = {
  seed: {
    id: 'seed',
    name: 'Capital de départ',
    icon: 'radar',
    description: 'Le prochain terminal démarre avec de la Télémétrie en cache.',
    maxRank: 5,
    baseCost: 4,
    costGrowth: 1.7,
    perRank: { startTelemetry: 400 },
    format: (rank) => `+${(400 * rank).toLocaleString('fr-FR')} T au départ`,
  },
  xp: {
    id: 'xp',
    name: 'Courbe d’apprentissage',
    icon: 'trending-up',
    description: 'Chaque intrusion laisse une trace plus exploitable.',
    maxRank: 5,
    baseCost: 5,
    costGrowth: 1.7,
    perRank: { xpPct: 12 },
    format: (rank) => `+${pct(12 * rank)} XP`,
  },
  power: {
    id: 'power',
    name: 'Noyau endurci',
    icon: 'zap',
    description: 'La puissance de base du Terminal est recalibrée.',
    maxRank: 5,
    baseCost: 7,
    costGrowth: 1.7,
    perRank: { powerPct: 8 },
    format: (rank) => `+${pct(8 * rank)} puissance de base`,
  },
  talent: {
    id: 'talent',
    name: 'Slot de talent',
    icon: 'sparkles',
    description: 'Un point de talent supplémentaire, avant même le premier niveau.',
    maxRank: 2,
    baseCost: 22,
    costGrowth: 2,
    perRank: { talentPoints: 1 },
    format: (rank) => `+${rank} point${rank > 1 ? 's' : ''} de talent au départ`,
  },
  yield: {
    id: 'yield',
    name: 'Rendement des nœuds',
    icon: 'boxes',
    description: 'Chaque relais cartographié rapporte davantage.',
    maxRank: 5,
    baseCost: 8,
    costGrowth: 1.7,
    perRank: { nodeYieldPct: 10 },
    format: (rank) => `+${pct(10 * rank)} rendement des nœuds`,
  },
  loot: {
    id: 'loot',
    name: 'Œil du fractal',
    icon: 'gem',
    description: 'Les modules rares se laissent plus facilement repérer.',
    maxRank: 4,
    baseCost: 9,
    costGrowth: 1.7,
    perRank: { lootLuckPct: 10 },
    format: (rank) => `+${pct(10 * rank)} rareté du butin`,
  },
  scan: {
    id: 'scan',
    name: 'Sonde allégée',
    icon: 'scan-line',
    description: 'Le balayage consomme moins de Télémétrie.',
    maxRank: 4,
    baseCost: 7,
    costGrowth: 1.7,
    perRank: { scanCostPct: 6 },
    format: (rank) => `−${pct(6 * rank)} coût des sondes`,
  },
  integrity: {
    id: 'integrity',
    name: 'Châssis renforcé',
    icon: 'shield',
    description: 'L’enveloppe du terminal encaisse mieux les ripostes.',
    maxRank: 4,
    baseCost: 6,
    costGrowth: 1.7,
    perRank: { integrityPct: 8 },
    format: (rank) => `+${pct(8 * rank)} intégrité`,
  },
  offline: {
    id: 'offline',
    name: 'Veille profonde',
    icon: 'refresh',
    description: 'Le terminal continue de collecter quand vous n’êtes pas là.',
    maxRank: 4,
    baseCost: 6,
    costGrowth: 1.7,
    perRank: { offlinePct: 6 },
    format: (rank) => `+${pct(6 * rank)} rendement hors-ligne`,
  },
  keys: {
    id: 'keys',
    name: 'Lecture des clés',
    icon: 'copy',
    description: 'Chaque reboot rapporte un peu plus de Clés Root.',
    maxRank: 3,
    baseCost: 12,
    costGrowth: 1.9,
    perRank: { keyPct: 8 },
    format: (rank) => `+${pct(8 * rank)} Clés Root`,
  },
  cadence: {
    id: 'cadence',
    name: 'Horloge fracturée',
    icon: 'gauge',
    description: 'Le Terminal frappe plus vite, dès la remise à zéro.',
    maxRank: 4,
    baseCost: 8,
    costGrowth: 1.7,
    perRank: { cadencePct: 4 },
    format: (rank) => `+${pct(4 * rank)} cadence`,
  },
  start: {
    id: 'start',
    name: 'Amorce de niveau',
    icon: 'terminal',
    description: 'Le prochain run commence avec un Terminal déjà éprouvé.',
    maxRank: 3,
    baseCost: 18,
    costGrowth: 2,
    perRank: { startLevel: 1 },
    format: (rank) => `niveau de départ ${1 + rank}`,
  },
}

export const ROOT_UPGRADE_ORDER: readonly RootUpgradeId[] = [
  'seed',
  'xp',
  'power',
  'talent',
  'yield',
  'loot',
  'scan',
  'integrity',
  'offline',
  'keys',
  'cadence',
  'start',
]

export function computeRootBonuses(ranks: RootUpgradeRanks): RootBonuses {
  const bonuses: RootBonuses = { ...ZERO_ROOT_BONUSES }
  for (const id of ROOT_UPGRADE_ORDER) {
    const rank = Math.max(0, Math.min(ROOT_UPGRADES[id].maxRank, ranks[id] ?? 0))
    if (rank <= 0) continue
    const perRank = ROOT_UPGRADES[id].perRank
    for (const key of Object.keys(perRank) as (keyof RootBonuses)[]) {
      bonuses[key] += (perRank[key] ?? 0) * rank
    }
  }
  return bonuses
}

export function rootUpgradeCost(id: RootUpgradeId, rank: number): number {
  const definition = ROOT_UPGRADES[id]
  return Math.round(definition.baseCost * Math.pow(definition.costGrowth, Math.max(0, rank)))
}

export interface RootUpgradeAvailability {
  ok: boolean
  reason: 'max' | 'keys' | null
}

export function canBuyRootUpgrade(
  ranks: RootUpgradeRanks,
  keys: number,
  id: RootUpgradeId,
): RootUpgradeAvailability {
  const definition = ROOT_UPGRADES[id]
  const rank = ranks[id] ?? 0
  if (rank >= definition.maxRank) return { ok: false, reason: 'max' }
  if (keys < rootUpgradeCost(id, rank)) return { ok: false, reason: 'keys' }
  return { ok: true, reason: null }
}

/** Paliers de sécurité : plus dur, mais plus rentable. */
export interface SecurityTierEffects {
  hp: number
  damage: number
  xp: number
  yield: number
  lootPct: number
}

export function securityTierEffects(tier: number): SecurityTierEffects {
  const step = Math.max(0, Math.floor(tier) - 1)
  return {
    hp: 1 + step * 0.6,
    damage: 1 + step * 0.45,
    xp: 1 + step * 0.2,
    yield: 1 + step * 0.5,
    lootPct: step * 10,
  }
}

export interface PrestigeRunStats {
  /** Anneaux entièrement terminés. */
  rings: number
  iceKilled: number
  level: number
  /** Choix d’événements mémorisés pendant le run. */
  choices: number
  trust: number
}

/**
 * Formule des Clés Root. Un premier run complet (7 anneaux, ~20 ICE,
 * niveau ~28, trois choix) rapporte une trentaine de clés.
 */
export function rootKeysForRun(stats: PrestigeRunStats): number {
  const raw =
    stats.rings * 2.2 +
    stats.iceKilled * 0.22 +
    Math.max(0, stats.level - 1) * 0.45 +
    stats.choices * 1.2 +
    Math.max(0, stats.trust) * 0.5
  return Math.max(0, Math.floor(raw))
}

/** « 2 h 13 min », « 47 s », « 8 h 00 (plafond) ». */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')} min`
  if (minutes > 0) return `${minutes} min ${String(total % 60).padStart(2, '0')} s`
  return `${total} s`
}

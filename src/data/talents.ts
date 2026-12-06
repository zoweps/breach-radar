import Decimal from 'break_eternity.js'

/**
 * Arbre de talents : trois branches de six talents, trois rangs chacun.
 * Les données sont pures (aucun composant React) : l'icône est une clé que
 * l'interface traduit en composant lucide-react.
 */

export type TalentBranch = 'brute' | 'furtif' | 'poly'

export type TalentIcon =
  | 'hammer'
  | 'crosshair'
  | 'rocket'
  | 'flame'
  | 'skull'
  | 'gauge'
  | 'volume-x'
  | 'wind'
  | 'scan-line'
  | 'ear'
  | 'shield'
  | 'snowflake'
  | 'trending-up'
  | 'brain'
  | 'gem'
  | 'copy'
  | 'radar'
  | 'refresh'

export type TalentId =
  | 'brute_impacts'
  | 'brute_crit'
  | 'brute_probe'
  | 'brute_amplification'
  | 'brute_breche'
  | 'brute_cadence'
  | 'furtif_silence'
  | 'furtif_esquive'
  | 'furtif_sonde'
  | 'furtif_ecoute'
  | 'furtif_coque'
  | 'furtif_sangfroid'
  | 'poly_rendement'
  | 'poly_assimilation'
  | 'poly_butin'
  | 'poly_mimetisme'
  | 'poly_sonde'
  | 'poly_recyclage'
  | 'brute_surcharge'
  | 'brute_recharge'
  | 'furtif_brouillage'
  | 'furtif_etouffoir'
  | 'poly_scan_profond'
  | 'poly_scan_eco'

/** Bonus cumulés apportés par les talents. Tous les champs sont numériques. */
export interface TalentBonuses {
  /** Dégâts supplémentaires, en %. */
  puissancePct: number
  /** Points de critique ajoutés (0,025 = +2,5 points). */
  critPct: number
  critDamagePct: number
  cadencePct: number
  probeDamagePct: number
  bossDamagePct: number
  probeCooldownPct: number
  /** Ralentissement du remplissage d'alerte ICE, en %. */
  alertSlownessPct: number
  /** Probabilité d'esquiver une riposte (0 → 1). */
  dodgePct: number
  /** Réduction du coût des sondes, en %. */
  scanCostPct: number
  /** Télémétrie bonus quand l'alerte est sous 50 %, en %. */
  lowAlertTelemetryPct: number
  integrityPct: number
  /** Réduction des dégâts de riposte subis, en %. */
  enemyDamagePct: number
  telemetryPct: number
  xpPct: number
  /** Bonus de chance sur la rareté du butin, en %. */
  lootLuckPct: number
  /** Dégâts bonus contre les types d'ICE déjà vaincus, en %. */
  mimeticPct: number
  /** Hexagones supplémentaires révélés par une sonde ciblée. */
  scanBonus: number
  /** Dégâts supplémentaires du tir chargé par SURCHARGE, en %. */
  surgePowerPct: number
  /** Réduction de la recharge de toutes les compétences, en %. */
  skillCooldownPct: number
  /** Secondes ajoutées à la durée de BROUILLAGE. */
  jamDurationBonus: number
  /** Réduction du coût en intégrité de BROUILLAGE, en %. */
  jamIntegrityCostPct: number
  /** Hexagones supplémentaires révélés par SCAN PROFOND. */
  deepScanBonus: number
  /** Réduction du coût en Télémétrie de SCAN PROFOND, en %. */
  deepScanCostPct: number
}

export const ZERO_TALENT_BONUSES: TalentBonuses = {
  puissancePct: 0,
  critPct: 0,
  critDamagePct: 0,
  cadencePct: 0,
  probeDamagePct: 0,
  bossDamagePct: 0,
  probeCooldownPct: 0,
  alertSlownessPct: 0,
  dodgePct: 0,
  scanCostPct: 0,
  lowAlertTelemetryPct: 0,
  integrityPct: 0,
  enemyDamagePct: 0,
  telemetryPct: 0,
  xpPct: 0,
  lootLuckPct: 0,
  mimeticPct: 0,
  scanBonus: 0,
  surgePowerPct: 0,
  skillCooldownPct: 0,
  jamDurationBonus: 0,
  jamIntegrityCostPct: 0,
  deepScanBonus: 0,
  deepScanCostPct: 0,
}

export type TalentRanks = Partial<Record<TalentId, number>>

export interface TalentDefinition {
  id: TalentId
  branch: TalentBranch
  name: string
  icon: TalentIcon
  /** Courte phrase de contexte, sans chiffre. */
  description: string
  maxRank: number
  /** Talent à débloquer (rang 1) avant de pouvoir investir ici. */
  requires: TalentId | null
  perRank: Partial<TalentBonuses>
}

export interface TalentBranchDefinition {
  id: TalentBranch
  label: string
  code: string
  description: string
}

export const TALENT_BRANCHES: Record<TalentBranch, TalentBranchDefinition> = {
  brute: {
    id: 'brute',
    label: 'Brute-force',
    code: 'BRT',
    description: 'Dégâts, critiques, noyaux.',
  },
  furtif: {
    id: 'furtif',
    label: 'Furtif',
    code: 'FRT',
    description: 'Discrétion, sondes, survie.',
  },
  poly: {
    id: 'poly',
    label: 'Polymorphe',
    code: 'PLY',
    description: 'Rendement, XP, butin, mimétisme.',
  },
}

export const TALENT_BRANCH_ORDER: readonly TalentBranch[] = ['brute', 'furtif', 'poly']

const BRUTE_TALENTS: readonly TalentDefinition[] = [
  {
    id: 'brute_impacts',
    branch: 'brute',
    name: 'Impacts lourds',
    icon: 'hammer',
    description: 'Chaque impact est calculé au poids.',
    maxRank: 3,
    requires: null,
    perRank: { puissancePct: 7 },
  },
  {
    id: 'brute_crit',
    branch: 'brute',
    name: 'Visée de jointure',
    icon: 'crosshair',
    description: 'Vous frappez là où le pare-feu se plie.',
    maxRank: 3,
    requires: 'brute_impacts',
    perRank: { critPct: 0.025 },
  },
  {
    id: 'brute_probe',
    branch: 'brute',
    name: 'Sonde perforante',
    icon: 'rocket',
    description: 'La sonde offensive n’est plus un outil de mesure.',
    maxRank: 3,
    requires: 'brute_crit',
    perRank: { probeDamagePct: 22 },
  },
  {
    id: 'brute_amplification',
    branch: 'brute',
    name: 'Amplification',
    icon: 'flame',
    description: 'Un critique ouvre une brèche, la suivante l’élargit.',
    maxRank: 3,
    requires: 'brute_probe',
    perRank: { critDamagePct: 14 },
  },
  {
    id: 'brute_breche',
    branch: 'brute',
    name: 'Brise-noyau',
    icon: 'skull',
    description: 'Protocole lourd, réservé aux noyaux de secteur.',
    maxRank: 3,
    requires: 'brute_amplification',
    perRank: { bossDamagePct: 18 },
  },
  {
    id: 'brute_cadence',
    branch: 'brute',
    name: 'Cadence forcée',
    icon: 'gauge',
    description: 'Le terminal frappe sans reprendre son souffle.',
    maxRank: 3,
    requires: 'brute_breche',
    perRank: { cadencePct: 6 },
  },
  {
    id: 'brute_surcharge',
    branch: 'brute',
    name: 'Condensateur lourd',
    icon: 'flame',
    description: 'La Surcharge stocke plus de charge avant de lâcher.',
    maxRank: 3,
    requires: 'brute_impacts',
    perRank: { surgePowerPct: 18 },
  },
  {
    id: 'brute_recharge',
    branch: 'brute',
    name: 'Boucle de retour',
    icon: 'refresh',
    description: 'Les compétences reviennent plus vite en ligne.',
    maxRank: 3,
    requires: 'brute_surcharge',
    perRank: { skillCooldownPct: 8 },
  },
]

const FURTIF_TALENTS: readonly TalentDefinition[] = [
  {
    id: 'furtif_silence',
    branch: 'furtif',
    name: 'Silence radio',
    icon: 'volume-x',
    description: 'L’ICE met plus de temps à vous localiser.',
    maxRank: 3,
    requires: null,
    perRank: { alertSlownessPct: 7 },
  },
  {
    id: 'furtif_esquive',
    branch: 'furtif',
    name: 'Esquive',
    icon: 'wind',
    description: 'Une riposte peut se perdre dans le bruit.',
    maxRank: 3,
    requires: 'furtif_silence',
    perRank: { dodgePct: 0.06 },
  },
  {
    id: 'furtif_sonde',
    branch: 'furtif',
    name: 'Sonde discrète',
    icon: 'scan-line',
    description: 'Sonder sans laisser de trace coûte moins cher.',
    maxRank: 3,
    requires: 'furtif_esquive',
    perRank: { scanCostPct: 6 },
  },
  {
    id: 'furtif_ecoute',
    branch: 'furtif',
    name: 'Écoute passive',
    icon: 'ear',
    description: 'Quand l’alerte est basse, le réseau parle plus fort.',
    maxRank: 3,
    requires: 'furtif_sonde',
    perRank: { lowAlertTelemetryPct: 10 },
  },
  {
    id: 'furtif_coque',
    branch: 'furtif',
    name: 'Coque furtive',
    icon: 'shield',
    description: 'Une enveloppe plus discrète, et plus solide.',
    maxRank: 3,
    requires: 'furtif_ecoute',
    perRank: { integrityPct: 5 },
  },
  {
    id: 'furtif_sangfroid',
    branch: 'furtif',
    name: 'Sang-froid',
    icon: 'snowflake',
    description: 'Vous encaissez la riposte sans broncher.',
    maxRank: 3,
    requires: 'furtif_coque',
    perRank: { enemyDamagePct: 8 },
  },
  {
    id: 'furtif_brouillage',
    branch: 'furtif',
    name: 'Brouilleur longue portée',
    icon: 'volume-x',
    description: 'Le Brouillage tient plus longtemps.',
    maxRank: 3,
    requires: 'furtif_silence',
    perRank: { jamDurationBonus: 1.2 },
  },
  {
    id: 'furtif_etouffoir',
    branch: 'furtif',
    name: 'Étouffoir',
    icon: 'snowflake',
    description: 'Brouiller coûte moins d’intégrité au Terminal.',
    maxRank: 3,
    requires: 'furtif_brouillage',
    perRank: { jamIntegrityCostPct: 15 },
  },
]

const POLY_TALENTS: readonly TalentDefinition[] = [
  {
    id: 'poly_rendement',
    branch: 'poly',
    name: 'Rendement adaptatif',
    icon: 'trending-up',
    description: 'Chaque octet intercepté est réinvesti.',
    maxRank: 3,
    requires: null,
    perRank: { telemetryPct: 7 },
  },
  {
    id: 'poly_assimilation',
    branch: 'poly',
    name: 'Assimilation',
    icon: 'brain',
    description: 'Le réseau vous apprend malgré lui.',
    maxRank: 3,
    requires: 'poly_rendement',
    perRank: { xpPct: 10 },
  },
  {
    id: 'poly_butin',
    branch: 'poly',
    name: 'Œil du collectionneur',
    icon: 'gem',
    description: 'Vous repérez les modules qui valent la peine.',
    maxRank: 3,
    requires: 'poly_assimilation',
    perRank: { lootLuckPct: 9 },
  },
  {
    id: 'poly_mimetisme',
    branch: 'poly',
    name: 'Mimétisme',
    icon: 'copy',
    description: 'Un type d’ICE déjà vaincu ne vous surprend plus.',
    maxRank: 3,
    requires: 'poly_butin',
    perRank: { mimeticPct: 9 },
  },
  {
    id: 'poly_sonde',
    branch: 'poly',
    name: 'Balayage étendu',
    icon: 'radar',
    description: 'La sonde ciblée couvre un hexagone de plus par rang.',
    maxRank: 3,
    requires: 'poly_mimetisme',
    perRank: { scanBonus: 1 },
  },
  {
    id: 'poly_recyclage',
    branch: 'poly',
    name: 'Sonde recyclée',
    icon: 'refresh',
    description: 'La sonde offensive se recharge plus vite.',
    maxRank: 3,
    requires: 'poly_sonde',
    perRank: { probeCooldownPct: 7 },
  },
  {
    id: 'poly_scan_profond',
    branch: 'poly',
    name: 'Balayage profond',
    icon: 'scan-line',
    description: 'Le Scan profond couvre un hexagone de plus par rang.',
    maxRank: 3,
    requires: 'poly_rendement',
    perRank: { deepScanBonus: 1 },
  },
  {
    id: 'poly_scan_eco',
    branch: 'poly',
    name: 'Balayage économe',
    icon: 'radar',
    description: 'Le Scan profond consomme moins de Télémétrie.',
    maxRank: 3,
    requires: 'poly_scan_profond',
    perRank: { deepScanCostPct: 12 },
  },
]

export const TALENT_ORDER: readonly TalentId[] = [
  ...BRUTE_TALENTS.map((talent) => talent.id),
  ...FURTIF_TALENTS.map((talent) => talent.id),
  ...POLY_TALENTS.map((talent) => talent.id),
]

export const TALENTS: Record<TalentId, TalentDefinition> = Object.fromEntries(
  [...BRUTE_TALENTS, ...FURTIF_TALENTS, ...POLY_TALENTS].map((talent) => [talent.id, talent]),
) as Record<TalentId, TalentDefinition>

export function talentsOfBranch(branch: TalentBranch): readonly TalentDefinition[] {
  return TALENT_ORDER.map((id) => TALENTS[id]).filter((talent) => talent.branch === branch)
}

const round = (value: number, decimals = 0): number => {
  const factor = Math.pow(10, decimals)
  return Math.round(value * factor) / factor
}

/** Libellé chiffré d’un bonus cumulé (une entrée par statistique du talent). */
const EFFECT_FORMAT: Record<keyof TalentBonuses, (value: number) => string> = {
  puissancePct: (value) => `+${round(value)} % dégâts`,
  critPct: (value) => `+${round(value * 100, 1)} pts critique`,
  critDamagePct: (value) => `+${round(value)} % dégâts critiques`,
  cadencePct: (value) => `+${round(value)} % cadence`,
  probeDamagePct: (value) => `+${round(value)} % dégâts de sonde`,
  bossDamagePct: (value) => `+${round(value)} % contre les noyaux`,
  probeCooldownPct: (value) => `−${round(value)} % recharge sonde`,
  alertSlownessPct: (value) => `+${round(value)} % délai d’alerte`,
  dodgePct: (value) => `${round(value * 100)} % esquive`,
  scanCostPct: (value) => `−${round(value)} % coût des sondes`,
  lowAlertTelemetryPct: (value) => `+${round(value)} % Télémétrie sous 50 % d’alerte`,
  integrityPct: (value) => `+${round(value)} % intégrité`,
  enemyDamagePct: (value) => `−${round(value)} % ripostes subies`,
  telemetryPct: (value) => `+${round(value)} % Télémétrie`,
  xpPct: (value) => `+${round(value)} % XP`,
  lootLuckPct: (value) => `+${round(value)} % rareté du butin`,
  mimeticPct: (value) => `+${round(value)} % contre les ICE déjà vaincus`,
  scanBonus: (value) => `+${round(value)} hex par sonde`,
  surgePowerPct: (value) => `+${round(value)} % dégâts de surcharge`,
  skillCooldownPct: (value) => `−${round(value)} % recharge des compétences`,
  jamDurationBonus: (value) => `+${round(value, 1)} s de brouillage`,
  jamIntegrityCostPct: (value) => `−${round(value)} % coût intégrité du brouillage`,
  deepScanBonus: (value) => `+${round(value)} hex au scan profond`,
  deepScanCostPct: (value) => `−${round(value)} % coût du scan profond`,
}

/** Effets cumulés d’un talent à un rang donné, en clair. */
export function formatTalentEffect(definition: TalentDefinition, rank: number): string[] {
  const keys = Object.keys(definition.perRank) as (keyof TalentBonuses)[]
  return keys.map((key) => EFFECT_FORMAT[key]((definition.perRank[key] ?? 0) * rank))
}

export function computeTalentBonuses(ranks: TalentRanks): TalentBonuses {
  const bonuses: TalentBonuses = { ...ZERO_TALENT_BONUSES }
  for (const id of TALENT_ORDER) {
    const rank = ranks[id] ?? 0
    if (rank <= 0) continue
    const perRank = TALENTS[id].perRank
    for (const key of Object.keys(perRank) as (keyof TalentBonuses)[]) {
      bonuses[key] += (perRank[key] ?? 0) * rank
    }
  }
  bonuses.dodgePct = Math.min(0.75, bonuses.dodgePct)
  bonuses.critPct = Math.min(0.4, bonuses.critPct)
  bonuses.scanCostPct = Math.min(70, bonuses.scanCostPct)
  bonuses.lootLuckPct = Math.min(300, bonuses.lootLuckPct)
  bonuses.skillCooldownPct = Math.min(45, bonuses.skillCooldownPct)
  bonuses.jamIntegrityCostPct = Math.min(60, bonuses.jamIntegrityCostPct)
  bonuses.deepScanCostPct = Math.min(60, bonuses.deepScanCostPct)
  return bonuses
}

export function talentPointsSpent(ranks: TalentRanks): number {
  let total = 0
  for (const id of TALENT_ORDER) total += Math.max(0, ranks[id] ?? 0)
  return total
}

export interface TalentAvailability {
  ok: boolean
  reason: 'max' | 'locked' | 'points' | null
}

/** Vérifie l’achat d’un rang : plafond, prérequis puis points disponibles. */
export function canBuyTalent(
  ranks: TalentRanks,
  points: number,
  id: TalentId,
): TalentAvailability {
  const definition = TALENTS[id]
  const rank = ranks[id] ?? 0
  if (rank >= definition.maxRank) return { ok: false, reason: 'max' }
  if (definition.requires && (ranks[definition.requires] ?? 0) < 1) {
    return { ok: false, reason: 'locked' }
  }
  if (points < 1) return { ok: false, reason: 'points' }
  return { ok: true, reason: null }
}

/** Coût de la réinitialisation complète, croissant à chaque fois. */
export function talentResetCost(resets: number): Decimal {
  return new Decimal(600).mul(Decimal.pow(2.4, Math.max(0, resets)))
}

export interface TalentPurchaseEvent {
  serial: number
  id: TalentId
  rank: number
}

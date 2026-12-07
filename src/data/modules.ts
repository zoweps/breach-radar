/**
 * Modules procéduraux : slots d'équipement, raretés, affixes et noms générés.
 * Aucune dépendance React ni au moteur : uniquement des données et des types.
 */

export type ModuleSlot = 'processor' | 'antenna' | 'firewall'

export const MODULE_SLOTS: readonly ModuleSlot[] = ['processor', 'antenna', 'firewall']

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'

export type AffixStat =
  | 'puissance'
  | 'puissancePct'
  | 'cadencePct'
  | 'furtivite'
  | 'integrite'
  | 'critPct'
  | 'critDamagePct'
  | 'telemetryPct'

export interface AffixDefinition {
  stat: AffixStat
  label: string
  short: string
  /** Valeur minimale et maximale à rareté Commun et niveau 1. */
  min: number
  max: number
  decimals: number
  percent: boolean
}

export const AFFIXES: Record<AffixStat, AffixDefinition> = {
  puissance: {
    stat: 'puissance',
    label: 'Puissance',
    short: 'PUI',
    min: 3,
    max: 7,
    decimals: 0,
    percent: false,
  },
  puissancePct: {
    stat: 'puissancePct',
    label: 'Puissance',
    short: 'PUI',
    min: 6,
    max: 14,
    decimals: 1,
    percent: true,
  },
  cadencePct: {
    stat: 'cadencePct',
    label: 'Cadence',
    short: 'CAD',
    min: 4,
    max: 9,
    decimals: 1,
    percent: true,
  },
  furtivite: {
    stat: 'furtivite',
    label: 'Furtivité',
    short: 'FUR',
    min: 0.6,
    max: 1.6,
    decimals: 1,
    percent: false,
  },
  integrite: {
    stat: 'integrite',
    label: 'Intégrité',
    short: 'INT',
    min: 8,
    max: 20,
    decimals: 0,
    percent: false,
  },
  critPct: {
    stat: 'critPct',
    label: 'Critique',
    short: 'CRI',
    min: 1.2,
    max: 3.2,
    decimals: 1,
    percent: true,
  },
  critDamagePct: {
    stat: 'critDamagePct',
    label: 'Dégâts critiques',
    short: 'DÉG',
    min: 8,
    max: 20,
    decimals: 0,
    percent: true,
  },
  telemetryPct: {
    stat: 'telemetryPct',
    label: 'Télémétrie',
    short: 'TÉL',
    min: 4,
    max: 12,
    decimals: 1,
    percent: true,
  },
}

export const AFFIX_ORDER: readonly AffixStat[] = [
  'puissance',
  'puissancePct',
  'cadencePct',
  'furtivite',
  'integrite',
  'critPct',
  'critDamagePct',
  'telemetryPct',
]

/** Poids de chaque statistique pour le score de puissance d'un module. */
export const AFFIX_WEIGHT: Record<AffixStat, number> = {
  puissance: 2.2,
  puissancePct: 1.4,
  cadencePct: 2.2,
  furtivite: 3.4,
  integrite: 0.55,
  critPct: 3.2,
  critDamagePct: 0.9,
  telemetryPct: 0.9,
}

export interface SlotDefinition {
  slot: ModuleSlot
  label: string
  code: string
  short: string
  gender: 'm' | 'f'
  description: string
  /** Statistiques favorisées par le slot (tirées en priorité). */
  affinity: readonly AffixStat[]
}

export const SLOT_DEFINITIONS: Record<ModuleSlot, SlotDefinition> = {
  processor: {
    slot: 'processor',
    label: 'Processeur',
    code: 'PRC',
    short: 'PRC',
    gender: 'm',
    description: 'Cœur de calcul du Terminal. Dégâts et coups critiques.',
    affinity: ['puissance', 'puissancePct', 'critPct', 'critDamagePct', 'cadencePct'],
  },
  antenna: {
    slot: 'antenna',
    label: 'Antenne',
    code: 'ANT',
    short: 'ANT',
    gender: 'f',
    description: 'Capte les flux résiduels. Télémétrie et discrétion.',
    affinity: ['telemetryPct', 'furtivite', 'cadencePct', 'critPct'],
  },
  firewall: {
    slot: 'firewall',
    label: 'Pare-feu',
    code: 'PRF',
    short: 'PRF',
    gender: 'm',
    description: 'Enveloppe défensive. Intégrité et absorption des ripostes.',
    affinity: ['integrite', 'furtivite', 'puissancePct', 'cadencePct'],
  },
}

export interface RarityDefinition {
  id: Rarity
  label: string
  /** Couleur d'accent utilisée par l'interface (la rareté prime sur le phosphore). */
  color: string
  rank: number
  affixCount: number
  potency: number
}

export const RARITIES: Record<Rarity, RarityDefinition> = {
  common: {
    id: 'common',
    label: 'Commun',
    color: 'var(--color-common)',
    rank: 0,
    affixCount: 1,
    potency: 1,
  },
  rare: {
    id: 'rare',
    label: 'Rare',
    color: 'var(--color-rare)',
    rank: 1,
    affixCount: 2,
    potency: 1.45,
  },
  epic: {
    id: 'epic',
    label: 'Épique',
    color: 'var(--color-epic)',
    rank: 2,
    affixCount: 3,
    potency: 2,
  },
  legendary: {
    id: 'legendary',
    label: 'Légendaire',
    color: 'var(--color-legendary)',
    rank: 3,
    affixCount: 4,
    potency: 2.8,
  },
}

export const RARITY_ORDER: readonly Rarity[] = ['common', 'rare', 'epic', 'legendary']

export interface ModuleAffix {
  stat: AffixStat
  value: number
}

export type ModuleSpecial = 'leech' | 'recharge' | 'freescan'

export interface ModuleSpecialDefinition {
  id: ModuleSpecial
  label: string
  code: string
  description: string
  /** Chances par module équipé, selon la rareté. */
  epicChance: number
  legendaryChance: number
}

/**
 * Effets spéciaux réservés aux modules Épiques et Légendaires.
 * Les chances se cumulent entre les modules équipés.
 */
export const MODULE_SPECIALS: Record<ModuleSpecial, ModuleSpecialDefinition> = {
  leech: {
    id: 'leech',
    label: 'Siphon',
    code: 'SIP',
    description: 'Chance de récupérer de l’intégrité à chaque ICE détruit.',
    epicChance: 0.22,
    legendaryChance: 0.32,
  },
  recharge: {
    id: 'recharge',
    label: 'Relance',
    code: 'REL',
    description: 'Chance de relancer une compétence en recharge à chaque ICE détruit.',
    epicChance: 0.18,
    legendaryChance: 0.26,
  },
  freescan: {
    id: 'freescan',
    label: 'Sonde libre',
    code: 'SLB',
    description: 'Chance qu’une sonde ciblée ne coûte aucune Télémétrie.',
    epicChance: 0.2,
    legendaryChance: 0.28,
  },
}

export const MODULE_SPECIAL_ORDER: readonly ModuleSpecial[] = ['leech', 'recharge', 'freescan']

export function isModuleSpecial(value: unknown): value is ModuleSpecial {
  return typeof value === 'string' && (MODULE_SPECIAL_ORDER as readonly string[]).includes(value)
}

export interface ModuleItem {
  id: string
  name: string
  slot: ModuleSlot
  rarity: Rarity
  level: number
  affixes: ModuleAffix[]
  /** Effet spécial (Épique / Légendaire uniquement). */
  special: ModuleSpecial | null
  /** Score de comparaison rapide, purement indicatif. */
  power: number
}

export const MODULE_BASES: Record<ModuleSlot, readonly string[]> = {
  processor: ['Processeur', 'Coprocesseur', 'Calculateur', 'Cœur logique'],
  antenna: ['Antenne', 'Balise', 'Interface', 'Liaison'],
  firewall: ['Pare-feu', 'Bouclier', 'Rempart', 'Sas'],
}

interface GenderedWord {
  m: string
  f: string
}

export const MODULE_QUALIFIERS: readonly GenderedWord[] = [
  { m: 'Quantique', f: 'Quantique' },
  { m: 'Neural', f: 'Neurale' },
  { m: 'Spectral', f: 'Spectrale' },
  { m: 'Cryogénique', f: 'Cryogénique' },
  { m: 'Orbital', f: 'Orbitale' },
  { m: 'Mimétique', f: 'Mimétique' },
  { m: 'Fractal', f: 'Fractale' },
  { m: 'Tachyonique', f: 'Tachyonique' },
]

export const MODULE_STATES: readonly GenderedWord[] = [
  { m: 'Rouillé', f: 'Rouillée' },
  { m: 'Fissuré', f: 'Fissurée' },
  { m: 'Instable', f: 'Instable' },
  { m: 'Corrompu', f: 'Corrompue' },
  { m: 'Scellé', f: 'Scellée' },
  { m: 'Bricolé', f: 'Bricolée' },
  { m: 'Renforcé', f: 'Renforcée' },
  { m: 'Fantôme', f: 'Fantôme' },
]

export const LEGENDARY_MODEL_TAGS: readonly string[] = [
  'MK.IV',
  'MK.VII',
  'PROTO-9',
  'ZÉRO',
  'SÉRIE-Ω',
]

/** "+12.4 % PUI" ou "+18 INT". */
export function formatAffixValue(stat: AffixStat, value: number): string {
  const definition = AFFIXES[stat]
  const text = definition.decimals === 0 ? Math.round(value).toString() : value.toFixed(definition.decimals)
  return definition.percent ? `${text} %` : text
}

export function formatAffix(affix: ModuleAffix): string {
  return `+${formatAffixValue(affix.stat, affix.value)} ${AFFIXES[affix.stat].short}`
}

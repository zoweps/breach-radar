import {
  AFFIXES,
  AFFIX_ORDER,
  AFFIX_WEIGHT,
  LEGENDARY_MODEL_TAGS,
  MODULE_BASES,
  MODULE_QUALIFIERS,
  MODULE_SPECIAL_ORDER,
  MODULE_STATES,
  RARITIES,
  SLOT_DEFINITIONS,
  type AffixStat,
  type ModuleAffix,
  type ModuleItem,
  type ModuleSlot,
  type ModuleSpecial,
  type Rarity,
} from '../data/modules'

export interface LootOptions {
  /** Identifiant unique fourni par le moteur. */
  id: string
  /** Niveau de l'ICE vaincu : pilote l'échelle des affixes. */
  level: number
  /** Anneau d'origine : pilote les chances de rareté. */
  ring: number
  boss: boolean
  rng: () => number
  /** Chance supplémentaire de rareté, en % (talent Polymorphe). */
  luckPct?: number
  /** Rareté imposée par un événement scénarisé. */
  forcedRarity?: Rarity
}

/** Poids [commun, rare, épique, légendaire] pour un anneau donné. */
export function rarityWeights(ring: number): [number, number, number, number] {
  const shift = Math.min(6, Math.max(0, ring - 1))
  return [
    Math.max(8, 70 - shift * 9),
    22 + shift * 2,
    6 + shift * 5,
    1 + shift * 2,
  ]
}

export function rollRarity(
  ring: number,
  boss: boolean,
  rng: () => number,
  luckPct = 0,
): Rarity {
  const boost = 1 + Math.max(0, luckPct) / 100
  if (boss) {
    // Un Boss lâche toujours au moins de l'Épique.
    return rng() < Math.min(0.85, 0.35 * boost) ? 'legendary' : 'epic'
  }

  const weights = rarityWeights(ring)
  weights[1] *= boost
  weights[2] *= boost
  weights[3] *= boost
  const total = weights[0] + weights[1] + weights[2] + weights[3]
  let roll = rng() * total
  for (let index = 0; index < weights.length; index++) {
    roll -= weights[index]
    if (roll <= 0) return (['common', 'rare', 'epic', 'legendary'] as const)[index]
  }
  return 'common'
}

function shuffled<T>(source: readonly T[], rng: () => number): T[] {
  const copy = [...source]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const a = copy[i]
    const b = copy[j]
    if (a === undefined || b === undefined) continue
    copy[i] = b
    copy[j] = a
  }
  return copy
}

/** Tirage d'affixes distincts, avec priorité aux statistiques du slot. */
function pickAffixes(slot: ModuleSlot, count: number, rng: () => number): AffixStat[] {
  const affinity = SLOT_DEFINITIONS[slot].affinity
  const preferred = shuffled(affinity, rng)
  const rest = shuffled(
    AFFIX_ORDER.filter((stat) => !affinity.includes(stat)),
    rng,
  )
  return [...preferred, ...rest].slice(0, count)
}

function rollAffix(stat: AffixStat, rarity: Rarity, level: number, rng: () => number): ModuleAffix {
  const definition = AFFIXES[stat]
  const potency = RARITIES[rarity].potency
  const levelScale = definition.percent
    ? 1 + 0.035 * (level - 1)
    : 1 + 0.11 * (level - 1)
  const raw =
    (definition.min + (definition.max - definition.min) * rng()) * potency * levelScale
  const factor = Math.pow(10, definition.decimals)
  return { stat, value: Math.round(raw * factor) / factor }
}

function buildName(slot: ModuleSlot, rarity: Rarity, rng: () => number): string {
  const definition = SLOT_DEFINITIONS[slot]
  const base = MODULE_BASES[slot][Math.floor(rng() * MODULE_BASES[slot].length)] ?? definition.label
  const gender = definition.gender
  const state = MODULE_STATES[Math.floor(rng() * MODULE_STATES.length)]
  const qualifier = MODULE_QUALIFIERS[Math.floor(rng() * MODULE_QUALIFIERS.length)]

  if (!state || !qualifier) return base
  if (rarity === 'common') return `${base} ${state[gender]}`

  const core = `${base} ${qualifier[gender]} ${state[gender]}`
  if (rarity === 'legendary') {
    const tag = LEGENDARY_MODEL_TAGS[Math.floor(rng() * LEGENDARY_MODEL_TAGS.length)]
    return tag ? `${core} ${tag}` : core
  }
  return core
}

/** Effet spécial : garanti sur Épique et Légendaire, interdit en dessous. */
function rollSpecial(rarity: Rarity, rng: () => number): ModuleSpecial | null {
  if (rarity !== 'epic' && rarity !== 'legendary') return null
  return MODULE_SPECIAL_ORDER[Math.floor(rng() * MODULE_SPECIAL_ORDER.length)] ?? null
}

export function modulePower(item: ModuleItem): number {
  let power = 0
  for (const affix of item.affixes) {
    power += affix.value * AFFIX_WEIGHT[affix.stat]
  }
  return Math.round(power)
}

export function generateModule(options: LootOptions): ModuleItem {
  const { id, level, ring, boss, rng } = options
  const rarity = options.forcedRarity ?? rollRarity(ring, boss, rng, options.luckPct ?? 0)
  const rarityDefinition = RARITIES[rarity]

  // Tirage uniforme du slot : n'importe quel ICE peut lâcher n'importe quel module.
  const slotRoll = Math.floor(rng() * 3)
  const slot: ModuleSlot = (['processor', 'antenna', 'firewall'] as const)[slotRoll] ?? 'processor'

  const stats = pickAffixes(slot, rarityDefinition.affixCount, rng)
  const item: ModuleItem = {
    id,
    name: buildName(slot, rarity, rng),
    slot,
    rarity,
    level,
    affixes: stats.map((stat) => rollAffix(stat, rarity, level, rng)),
    special: rollSpecial(rarity, rng),
    power: 0,
  }
  item.power = modulePower(item)
  return item
}

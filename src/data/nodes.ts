import Decimal from 'break_eternity.js'
import { ringYieldMultiplier } from './rings'

/** Types de nœuds cartographiables : relais, serveurs et caches rares. */
export type NodeKind = 'relay' | 'datacore' | 'cache'

export interface NodeDefinition {
  kind: NodeKind
  label: string
  code: string
  description: string
  /** Production de base au rendement d'anneau 1, en Télémétrie/seconde. */
  baseProduction: Decimal
}

export const NODE_DEFINITIONS: Record<NodeKind, NodeDefinition> = {
  relay: {
    kind: 'relay',
    label: 'Relais',
    code: 'RLY-01',
    description: 'Antenne relais compromise. Relaie un flux de télémétrie brut.',
    baseProduction: new Decimal(0.25),
  },
  datacore: {
    kind: 'datacore',
    label: 'Serveur de données',
    code: 'SRV-DB',
    description: 'Grappe de stockage exposée. Débit massif, signature instable.',
    baseProduction: new Decimal(1.2),
  },
  cache: {
    kind: 'cache',
    label: 'Cache de données',
    code: 'CCH-X',
    description: 'Coffre chiffré abandonné. Ne produit rien : il paie une fois, à l’ouverture.',
    baseProduction: new Decimal(0),
  },
}

/** Télémétrie/seconde d'un nœud, rendement d'anneau compris. */
export function nodeProduction(kind: NodeKind, ring: number): Decimal {
  return NODE_DEFINITIONS[kind].baseProduction.mul(ringYieldMultiplier(ring))
}

/** Bonus de rendement par nœud adjacent du même type (grappe). */
export const CLUSTER_BONUS_PER_NEIGHBOR = 0.18
/** Plafond de voisins comptés, pour éviter les grappes aberrantes. */
export const CLUSTER_MAX_NEIGHBORS = 4

export type CacheRewardId = 'telemetry' | 'xp' | 'module'

export interface CacheReward {
  id: CacheRewardId
  label: string
  detail: string
}

/** Choix instantané offert par une Cache de données. */
export const CACHE_REWARDS: readonly CacheReward[] = [
  {
    id: 'telemetry',
    label: 'Télémétrie',
    detail: 'Un versement immédiat, indexé sur l’anneau du coffre.',
  },
  {
    id: 'xp',
    label: 'XP',
    detail: 'De l’expérience brute, sans combat.',
  },
  {
    id: 'module',
    label: 'Module',
    detail: 'Un module procédural garanti, au moins Rare.',
  },
]

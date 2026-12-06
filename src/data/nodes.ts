import Decimal from 'break_eternity.js'
import { ringYieldMultiplier } from './rings'

/** Types de nœuds cartographiables en Phase 1 (ICE et Boss = Phase 2). */
export type NodeKind = 'relay' | 'datacore'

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
}

/** Télémétrie/seconde d'un nœud, rendement d'anneau compris. */
export function nodeProduction(kind: NodeKind, ring: number): Decimal {
  return NODE_DEFINITIONS[kind].baseProduction.mul(ringYieldMultiplier(ring))
}

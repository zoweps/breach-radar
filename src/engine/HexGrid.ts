import type { NodeKind } from '../data/nodes'
import { GRID_RADIUS } from '../data/rings'

/** Coordonnées axiales : deux axes à 60°, sans décalage de ligne. */
export interface AxialCoord {
  q: number
  r: number
}

export interface HexTile extends AxialCoord {
  key: string
  /** Anneau auquel appartient la cellule (0 = centre). */
  ring: number
  kind: NodeKind | null
  revealed: boolean
}

/** Les six directions axiales, dans le sens horaire. */
export const AXIAL_DIRECTIONS: readonly AxialCoord[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

const SQRT3 = Math.sqrt(3)
const ORIGIN: AxialCoord = { q: 0, r: 0 }

export interface RingCount {
  ring: number
  total: number
  revealed: number
}

export function hexKey(q: number, r: number): string {
  return `${q}:${r}`
}

/** Distance hexagonale (nombre de pas = numéro d'anneau). */
export function axialDistance(a: AxialCoord, b: AxialCoord): number {
  const dq = a.q - b.q
  const dr = a.r - b.r
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2
}

export function axialNeighbors(coord: AxialCoord): AxialCoord[] {
  return AXIAL_DIRECTIONS.map((direction) => ({
    q: coord.q + direction.q,
    r: coord.r + direction.r,
  }))
}

export function hexesInRange(center: AxialCoord, range: number): AxialCoord[] {
  const coords: AxialCoord[] = []
  for (let dq = -range; dq <= range; dq++) {
    const minDr = Math.max(-range, -dq - range)
    const maxDr = Math.min(range, -dq + range)
    for (let dr = minDr; dr <= maxDr; dr++) {
      coords.push({ q: center.q + dq, r: center.r + dr })
    }
  }
  return coords
}

/** Centre d'un hexagone à sommet haut (pointy-top) en pixels SVG. */
export function axialToPixel(coord: AxialCoord, size: number): { x: number; y: number } {
  return {
    x: size * SQRT3 * (coord.q + coord.r / 2),
    y: size * 1.5 * coord.r,
  }
}

/** Sommets d'un hexagone à sommet haut, centré sur (0, 0). */
export function hexPolygonPoints(size: number, gap = 0): string {
  const radius = Math.max(1, size - gap)
  const points: string[] = []
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 90)
    points.push(`${(radius * Math.cos(angle)).toFixed(2)},${(radius * Math.sin(angle)).toFixed(2)}`)
  }
  return points.join(' ')
}

export interface GridBounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
  width: number
  height: number
}

/** Boîte englobante en pixels de toute la grille, hexagones compris. */
export function gridPixelBounds(radius: number, size: number): GridBounds {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity

  for (const coord of hexesInRange(ORIGIN, radius)) {
    const { x, y } = axialToPixel(coord, size)
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
  }

  const halfWidth = (size * SQRT3) / 2
  const halfHeight = size

  return {
    minX: minX - halfWidth,
    maxX: maxX + halfWidth,
    minY: minY - halfHeight,
    maxY: maxY + halfHeight,
    width: maxX - minX + halfWidth * 2,
    height: maxY - minY + halfHeight * 2,
  }
}

/** Générateur pseudo-aléatoire déterministe (32 bits). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Hachage 2D stable : la même coordonnée produit toujours le même contenu. */
function hash2d(q: number, r: number, seed: number): number {
  let h = seed | 0
  h = Math.imul(h ^ (q + 0x9e3779b9), 0x85ebca6b)
  h = Math.imul(h ^ (r + 0x7f4a7c15), 0xc2b2ae35)
  h ^= h >>> 15
  h = Math.imul(h, 0x2545f491)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

const EMPTY_ZONE_RATIO = 0.14
const RELAY_RATIO = 0.82

function rollNodeKind(roll: number): NodeKind | null {
  if (roll < EMPTY_ZONE_RATIO) return null
  if (roll < RELAY_RATIO) return 'relay'
  return 'datacore'
}

/**
 * Grille hexagonale procédurale organisée en anneaux, avec brouillard de guerre.
 * Le centre (anneau 0) est toujours un serveur de données.
 */
export class HexGrid {
  readonly radius: number
  readonly seed: number
  readonly tiles: Map<string, HexTile>

  constructor(radius: number = GRID_RADIUS, seed = 1337) {
    this.radius = radius
    this.seed = seed
    this.tiles = new Map()

    for (const coord of hexesInRange(ORIGIN, radius)) {
      const ring = axialDistance(coord, ORIGIN)
      const kind: NodeKind | null = ring === 0 ? 'datacore' : rollNodeKind(hash2d(coord.q, coord.r, seed))
      const key = hexKey(coord.q, coord.r)
      this.tiles.set(key, {
        key,
        q: coord.q,
        r: coord.r,
        ring,
        kind,
        revealed: false,
      })
    }
  }

  get(key: string): HexTile | undefined {
    return this.tiles.get(key)
  }

  getAt(q: number, r: number): HexTile | undefined {
    return this.tiles.get(hexKey(q, r))
  }

  list(): HexTile[] {
    return Array.from(this.tiles.values())
  }

  neighborsOf(tile: AxialCoord): HexTile[] {
    const neighbors: HexTile[] = []
    for (const coord of axialNeighbors(tile)) {
      const neighbor = this.getAt(coord.q, coord.r)
      if (neighbor) neighbors.push(neighbor)
    }
    return neighbors
  }

  /** Révèle une cellule et indique si elle vient de l'être. */
  reveal(key: string): HexTile | null {
    const tile = this.tiles.get(key)
    if (!tile || tile.revealed) return null
    tile.revealed = true
    return tile
  }

  revealedTiles(): HexTile[] {
    return this.list().filter((tile) => tile.revealed)
  }

  /**
   * Cellules cachées adjacentes au front déjà cartographié.
   * Le filtre `ring` restreint le front à l'anneau actif.
   */
  frontier(ring?: number): HexTile[] {
    const found = new Map<string, HexTile>()
    for (const tile of this.tiles.values()) {
      if (!tile.revealed) continue
      for (const neighbor of this.neighborsOf(tile)) {
        if (neighbor.revealed) continue
        if (ring !== undefined && neighbor.ring !== ring) continue
        found.set(neighbor.key, neighbor)
      }
    }
    return Array.from(found.values())
  }

  /** Total et progression par anneau, du centre vers l'extérieur. */
  ringCounts(): RingCount[] {
    const counts = new Map<number, RingCount>()
    for (const tile of this.tiles.values()) {
      let entry = counts.get(tile.ring)
      if (!entry) {
        entry = { ring: tile.ring, total: 0, revealed: 0 }
        counts.set(tile.ring, entry)
      }
      entry.total++
      if (tile.revealed) entry.revealed++
    }
    return Array.from(counts.values()).sort((a, b) => a.ring - b.ring)
  }

  countRevealed(): number {
    let count = 0
    for (const tile of this.tiles.values()) {
      if (tile.revealed) count++
    }
    return count
  }
}

import type { HexGrid, HexTile } from './HexGrid'

export interface PulseResult {
  /** Numéro d'impulsion, sert de clé d'animation côté UI. */
  id: number
  /** Vrai pour une sonde ciblée déclenchée par le joueur. */
  manual: boolean
  /** Anneau visé. */
  ring: number
  /** Clés des cellules fraîchement révélées. */
  revealed: string[]
  nodesFound: number
  exhausted: boolean
}

function emptyResult(id: number, manual: boolean, ring: number, exhausted: boolean): PulseResult {
  return { id, manual, ring, revealed: [], nodesFound: 0, exhausted }
}

/** Tirage sans doublons dans le front. */
function sampleFrontier(frontier: HexTile[], count: number, rng: () => number): HexTile[] {
  const target = Math.min(count, frontier.length)
  if (target <= 0) return []

  const chosen = new Map<string, HexTile>()
  let attempts = 0
  while (chosen.size < target && attempts < target * 10) {
    attempts++
    const tile = frontier[Math.floor(rng() * frontier.length)]
    if (tile) chosen.set(tile.key, tile)
  }
  // Filet de sécurité si le tirage pioche toujours les mêmes cellules.
  for (const tile of frontier) {
    if (chosen.size >= target) break
    chosen.set(tile.key, tile)
  }
  return Array.from(chosen.values())
}

function revealAll(
  grid: HexGrid,
  tiles: HexTile[],
  id: number,
  manual: boolean,
  ring: number,
): PulseResult {
  const revealed: string[] = []
  let nodesFound = 0

  for (const tile of tiles) {
    const newlyRevealed = grid.reveal(tile.key)
    if (!newlyRevealed) continue
    revealed.push(newlyRevealed.key)
    if (newlyRevealed.kind) nodesFound++
  }

  return {
    id,
    manual,
    ring,
    revealed,
    nodesFound,
    exhausted: revealed.length === 0 && tiles.length === 0,
  }
}

/**
 * Impulsion automatique : ne touche que le front de l'anneau actif.
 * Elle est gratuite mais lente.
 */
export function autoPulse(
  grid: HexGrid,
  ring: number,
  reveals: number,
  rng: () => number,
  id: number,
): PulseResult {
  const frontier = grid.frontier(ring)
  if (frontier.length === 0) return emptyResult(id, false, ring, true)

  // Priorité aux cellules les plus proches du centre pour une expansion lisible.
  frontier.sort((a, b) => a.ring - b.ring || a.key.localeCompare(b.key))
  return revealAll(grid, sampleFrontier(frontier, reveals, rng), id, false, ring)
}

/**
 * Sonde ciblée : révèle l'hexagone choisi puis des bonus sur le même front.
 * Plus puissante que l'auto mais payante (coût géré par le moteur).
 */
export function targetedScan(
  grid: HexGrid,
  ring: number,
  targetKey: string,
  bonus: number,
  rng: () => number,
  id: number,
): PulseResult {
  const target = grid.get(targetKey)
  if (!target || target.revealed || target.ring !== ring) {
    return emptyResult(id, true, ring, false)
  }

  const frontier = grid.frontier(ring).filter((tile) => tile.key !== targetKey)
  const extras = sampleFrontier(frontier, bonus, rng)
  return revealAll(grid, [target, ...extras], id, true, ring)
}

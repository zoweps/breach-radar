import Decimal from 'break_eternity.js'

/** Rayon de la grille : le centre + 7 anneaux = 169 hexagones. */
export const GRID_RADIUS = 7
export const MAX_RING = GRID_RADIUS

/**
 * Coût en Télémétrie d'une sonde ciblée.
 * - L'anneau 1 est gratuit pour amorcer la boucle.
 * - Chaque anneau coûte 4× plus cher que le précédent.
 * - À l'intérieur d'un anneau, le coût monte de 12 % tous les deux hexagones
 *   révélés : sonder tôt est bien plus rentable que finir au clic.
 */
export function ringRevealCost(ring: number, revealedInRing = 0): Decimal {
  if (ring <= 1) return new Decimal(0)
  const base = new Decimal(50).mul(Decimal.pow(4.5, ring - 2))
  const steps = Math.floor(revealedInRing / 2)
  return base.mul(Decimal.pow(1.14, steps))
}

/**
 * Rendement de Télémétrie des nœuds d'un anneau.
 * Les anneaux extérieurs sont plus chers à sonder mais bien plus rentables.
 */
export function ringYieldMultiplier(ring: number): Decimal {
  if (ring <= 1) return new Decimal(1)
  return Decimal.pow(1.7, ring - 1)
}

export function ringLabel(ring: number): string {
  return `A${String(ring).padStart(2, '0')}`
}

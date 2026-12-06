import Decimal from 'break_eternity.js'
import { GRID_RADIUS, MAX_RING, ringRevealCost, ringYieldMultiplier } from '../data/rings'
import { HexGrid, mulberry32 } from './HexGrid'
import { autoPulse, targetedScan, type PulseResult } from './CombatAndScan'
import { nodeProduction, type NodeKind } from '../data/nodes'
import {
  UPGRADES,
  UPGRADE_ORDER,
  AUTO_REVEAL_COUNT,
  autoPulseInterval,
  productionMultiplier,
  targetedBonusCount,
  upgradeCost,
  type UpgradeId,
} from '../data/upgrades'

/** Cadence de simulation de la boucle principale. */
export const TICK_MS = 50
/** L'UI est notifiée une fois sur deux ticks (10 Hz), la simulation reste à 20 Hz. */
const EMIT_INTERVAL_TICKS = 2
/** Délai minimal entre deux sondes ciblées (secondes). */
export const TARGETED_SCAN_COOLDOWN = 1.2
/** Garde-fou contre les delta time géants (onglet en arrière-plan). */
const MAX_FRAME_DELTA = 1

const ZERO = new Decimal(0)

export interface TileView {
  key: string
  q: number
  r: number
  ring: number
  revealed: boolean
  /** Masqué tant que la cellule n'est pas révélée (pas de fuite du brouillard). */
  kind: NodeKind | null
  production: Decimal
  /** Caché, dans l'anneau actif et adjacent au front connu. */
  frontier: boolean
}

export interface UpgradeView {
  id: UpgradeId
  level: number
  cost: Decimal
  canAfford: boolean
  maxed: boolean
}

export interface RingView {
  ring: number
  total: number
  revealed: number
  complete: boolean
  unlocked: boolean
  revealCost: Decimal
  yieldMultiplier: Decimal
}

export interface PurchaseEvent {
  serial: number
  id: UpgradeId
  level: number
  cost: Decimal
}

export interface RingClearEvent {
  serial: number
  ring: number
}

/** Vue immuable consommée par Zustand et les composants React. */
export interface EngineSnapshot {
  telemetry: Decimal
  lifetimeTelemetry: Decimal
  perSecond: Decimal
  revealedTiles: number
  revealedNodes: number
  totalTiles: number
  gridRadius: number
  maxRing: number
  activeRing: number
  allRevealed: boolean
  rings: RingView[]
  frontierCount: number
  scanCost: Decimal
  scanAffordable: boolean
  canScan: boolean
  scanCooldownRemaining: number
  scanCooldownDuration: number
  autoRevealCount: number
  targetedRevealCount: number
  pulsesSent: number
  pulseInterval: number
  autoProgress: number
  productionMultiplier: Decimal
  upgradeLevels: Record<UpgradeId, number>
  upgrades: Record<UpgradeId, UpgradeView>
  tiles: TileView[]
  lastPulse: PulseResult | null
  lastPurchase: PurchaseEvent | null
  lastRingClear: RingClearEvent | null
  elapsed: number
}

type EngineListener = (snapshot: EngineSnapshot) => void

export interface EngineOptions {
  radius?: number
  seed?: number
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

/**
 * Moteur de simulation pur : aucun import React / DOM.
 * Toute la progression passe par break_eternity.js (Decimal).
 */
export class GameEngine {
  private readonly grid: HexGrid
  private readonly rng: () => number
  private readonly listeners = new Set<EngineListener>()

  private telemetry = new Decimal(0)
  private lifetimeTelemetry = new Decimal(0)
  private perSecond = new Decimal(0)
  private multiplier = new Decimal(1)
  private levels: Record<UpgradeId, number> = { frequency: 0, signal: 0, bandwidth: 0 }
  private readonly tileProduction = new Map<string, Decimal>()
  private readonly frontierKeys = new Set<string>()
  private revealedNodes = 0
  private pulsesSent = 0
  private pulseInterval = autoPulseInterval(0)
  private activeRing = 1
  private autoTimer = 0
  private manualTimer = 0
  private elapsed = 0
  private lastPulse: PulseResult | null = null
  private lastPurchase: PurchaseEvent | null = null
  private purchaseSerial = 0
  private lastRingClear: RingClearEvent | null = null
  private ringClearSerial = 0
  private timer: ReturnType<typeof setInterval> | null = null
  private lastFrame = 0
  private frameCount = 0

  constructor(options: EngineOptions = {}) {
    const seed = options.seed ?? Math.floor(Math.random() * 0x7fffffff)
    this.grid = new HexGrid(options.radius ?? GRID_RADIUS, seed)
    this.rng = mulberry32(seed ^ 0x9e3779b9)

    // Seul le centre est connu au départ : tout le reste est dans le brouillard.
    const center = this.grid.getAt(0, 0)
    if (center) this.grid.reveal(center.key)

    this.activeRing = 1
    this.refreshDerived()
    this.recomputeProduction()
    this.recomputeFrontier()
  }

  get snapshot(): EngineSnapshot {
    const counts = this.grid.ringCounts()
    const countByRing = new Map(counts.map((count) => [count.ring, count]))

    const rings: RingView[] = []
    let totalTiles = 0
    let revealedTiles = 0
    for (let ring = 0; ring <= MAX_RING; ring++) {
      const count = countByRing.get(ring) ?? { ring, total: 0, revealed: 0 }
      totalTiles += count.total
      revealedTiles += count.revealed
      rings.push({
        ring,
        total: count.total,
        revealed: count.revealed,
        complete: count.total > 0 && count.revealed === count.total,
        unlocked: ring <= this.activeRing,
        revealCost: ringRevealCost(ring, count.revealed),
        yieldMultiplier: ringYieldMultiplier(ring),
      })
    }

    const tiles: TileView[] = []
    for (const tile of this.grid.list()) {
      const revealed = tile.revealed
      tiles.push({
        key: tile.key,
        q: tile.q,
        r: tile.r,
        ring: tile.ring,
        revealed,
        kind: revealed ? tile.kind : null,
        production: revealed ? (this.tileProduction.get(tile.key) ?? ZERO) : ZERO,
        frontier: !revealed && this.frontierKeys.has(tile.key),
      })
    }

    const upgrades = {} as Record<UpgradeId, UpgradeView>
    for (const id of UPGRADE_ORDER) {
      const definition = UPGRADES[id]
      const level = this.levels[id]
      const maxed = level >= definition.maxLevel
      const cost = maxed ? ZERO : upgradeCost(definition, level)
      upgrades[id] = {
        id,
        level,
        cost,
        maxed,
        canAfford: !maxed && this.telemetry.gte(cost),
      }
    }

    const allRevealed = this.activeRing > MAX_RING
    const activeRingCount = countByRing.get(this.activeRing)
    const scanCost = ringRevealCost(
      Math.min(this.activeRing, MAX_RING),
      activeRingCount?.revealed ?? 0,
    )
    const scanAffordable = !allRevealed && this.frontierKeys.size > 0 && this.telemetry.gte(scanCost)

    return {
      telemetry: this.telemetry,
      lifetimeTelemetry: this.lifetimeTelemetry,
      perSecond: this.perSecond,
      revealedTiles,
      revealedNodes: this.revealedNodes,
      totalTiles,
      gridRadius: this.grid.radius,
      maxRing: MAX_RING,
      activeRing: this.activeRing,
      allRevealed,
      rings,
      frontierCount: this.frontierKeys.size,
      scanCost,
      scanAffordable,
      canScan: scanAffordable && this.manualTimer <= 0,
      scanCooldownRemaining: this.manualTimer,
      scanCooldownDuration: TARGETED_SCAN_COOLDOWN,
      autoRevealCount: AUTO_REVEAL_COUNT,
      targetedRevealCount: 1 + targetedBonusCount(this.levels.signal),
      pulsesSent: this.pulsesSent,
      pulseInterval: this.pulseInterval,
      autoProgress:
        this.pulseInterval > 0 ? Math.min(1, this.autoTimer / this.pulseInterval) : 0,
      productionMultiplier: this.multiplier,
      upgradeLevels: { ...this.levels },
      upgrades,
      tiles,
      lastPulse: this.lastPulse,
      lastPurchase: this.lastPurchase,
      lastRingClear: this.lastRingClear,
      elapsed: this.elapsed,
    }
  }

  /** Abonnement à la vue d'état ; renvoie la fonction de désabonnement. */
  subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
   * Sonde ciblée sur un hexagone du front actif.
   * Coûte la Télémétrie de l'anneau et révèle la cible + des bonus.
   */
  scanTile(key: string): boolean {
    if (this.manualTimer > 0) return false
    if (this.activeRing > MAX_RING) return false
    if (!this.frontierKeys.has(key)) return false

    const count = this.grid
      .ringCounts()
      .find((entry) => entry.ring === this.activeRing)
    const cost = ringRevealCost(this.activeRing, count?.revealed ?? 0)
    if (this.telemetry.lt(cost)) return false

    this.telemetry = this.telemetry.sub(cost)
    this.manualTimer = TARGETED_SCAN_COOLDOWN

    const result = targetedScan(
      this.grid,
      this.activeRing,
      key,
      targetedBonusCount(this.levels.signal),
      this.rng,
      this.pulsesSent + 1,
    )
    if (result.revealed.length === 0) {
      // Cellule invalide : on rembourse pour ne pas pénaliser le clic.
      this.telemetry = this.telemetry.add(cost)
      return false
    }

    this.registerPulse(result)
    this.emit()
    return true
  }

  /** Achète un niveau d'amélioration si la Télémétrie suffit. */
  buyUpgrade(id: UpgradeId): boolean {
    const definition = UPGRADES[id]
    const level = this.levels[id]
    if (level >= definition.maxLevel) return false

    const cost = upgradeCost(definition, level)
    if (this.telemetry.lt(cost)) return false

    this.telemetry = this.telemetry.sub(cost)
    this.levels = { ...this.levels, [id]: level + 1 }
    this.purchaseSerial += 1
    this.lastPurchase = {
      serial: this.purchaseSerial,
      id,
      level: level + 1,
      cost,
    }
    this.refreshDerived()
    this.recomputeProduction()
    this.emit()
    return true
  }

  start(): void {
    if (this.timer !== null) return
    this.lastFrame = now()
    this.timer = setInterval(() => this.frame(), TICK_MS)
  }

  stop(): void {
    if (this.timer === null) return
    clearInterval(this.timer)
    this.timer = null
  }

  private frame(): void {
    const timestamp = now()
    const delta = Math.min(
      MAX_FRAME_DELTA,
      Math.max(0, (timestamp - this.lastFrame) / 1000),
    )
    this.lastFrame = timestamp

    this.update(delta)
    this.frameCount++
    if (this.frameCount % EMIT_INTERVAL_TICKS === 0) this.emit()
  }

  /** Pas de simulation à delta time explicite. */
  private update(delta: number): void {
    if (delta <= 0) return

    this.elapsed += delta
    const gain = this.perSecond.mul(delta)
    this.telemetry = this.telemetry.add(gain)
    this.lifetimeTelemetry = this.lifetimeTelemetry.add(gain)

    if (this.manualTimer > 0) {
      this.manualTimer = Math.max(0, this.manualTimer - delta)
    }

    this.autoTimer += delta
    if (this.autoTimer >= this.pulseInterval) {
      this.autoTimer = 0
      this.fireAutoPulse()
    }
  }

  private fireAutoPulse(): void {
    if (this.activeRing > MAX_RING) return
    if (this.frontierKeys.size === 0) return

    const result = autoPulse(
      this.grid,
      this.activeRing,
      AUTO_REVEAL_COUNT,
      this.rng,
      this.pulsesSent + 1,
    )
    if (result.revealed.length === 0) return
    this.registerPulse(result)
  }

  /** Applique une impulsion : production, déverrouillage d'anneau, front. */
  private registerPulse(result: PulseResult): void {
    this.pulsesSent = result.id
    this.lastPulse = result

    this.recomputeProduction()

    const nextRing = this.computeActiveRing()
    if (nextRing !== this.activeRing) {
      this.activeRing = nextRing
      this.ringClearSerial += 1
      this.lastRingClear = { serial: this.ringClearSerial, ring: nextRing }
    }

    this.recomputeFrontier()
  }

  /** Premier anneau incomplet, ou MAX_RING + 1 si la grille est terminée. */
  private computeActiveRing(): number {
    const counts = this.grid.ringCounts()
    for (let ring = 1; ring <= MAX_RING; ring++) {
      const count = counts.find((entry) => entry.ring === ring)
      if (!count || count.revealed < count.total) return ring
    }
    return MAX_RING + 1
  }

  private refreshDerived(): void {
    this.pulseInterval = autoPulseInterval(this.levels.frequency)
    this.multiplier = productionMultiplier(this.levels.bandwidth)
  }

  private recomputeProduction(): void {
    this.tileProduction.clear()
    let total = new Decimal(0)
    let nodes = 0

    for (const tile of this.grid.list()) {
      if (!tile.revealed || !tile.kind) continue
      const production = nodeProduction(tile.kind, tile.ring).mul(this.multiplier)
      this.tileProduction.set(tile.key, production)
      total = total.add(production)
      nodes++
    }

    this.perSecond = total
    this.revealedNodes = nodes
  }

  private recomputeFrontier(): void {
    this.frontierKeys.clear()
    if (this.activeRing > MAX_RING) return
    for (const tile of this.grid.frontier(this.activeRing)) {
      this.frontierKeys.add(tile.key)
    }
  }

  private emit(): void {
    const snapshot = this.snapshot
    for (const listener of this.listeners) listener(snapshot)
  }
}

import Decimal from 'break_eternity.js'
import { GRID_RADIUS, MAX_RING, ringRevealCost, ringYieldMultiplier } from '../data/rings'
import { HexGrid, mulberry32, type HexTile } from './HexGrid'
import { autoPulse, targetedScan, type PulseResult } from './CombatAndScan'
import { nodeProduction, type NodeKind } from '../data/nodes'
import { generateModule } from './LootGenerator'
import {
  computeCharacter,
  emptyEquipment,
  levelXpCost,
  type CharacterStats,
  type Equipment,
} from '../data/character'
import type { IceKind } from '../data/enemies'
import { RARITIES, type ModuleItem } from '../data/modules'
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
/** Délai entre deux sondes offensives sur un ICE (secondes). */
export const PROBE_COOLDOWN = 0.9
/** Une sonde offensive frappe plus fort qu'un tir automatique. */
const PROBE_MULTIPLIER = 1.55
/** Durée du reboot après une intégrité à zéro. */
const OFFLINE_SECONDS = 4.5
/** Délai sans dégâts avant régénération (secondes). */
const REGEN_DELAY = 3
/** Régénération hors combat, en fraction de l'intégrité max par seconde. */
const REGEN_RATE = 0.025
/** Garde-fou contre les delta time géants (onglet en arrière-plan). */
const MAX_FRAME_DELTA = 1
const LOG_LIMIT = 9

const ZERO = new Decimal(0)

export interface TileView {
  key: string
  q: number
  r: number
  ring: number
  revealed: boolean
  /** Masqué tant que la cellule n'est pas révélée ou qu'un ICE la verrouille. */
  kind: NodeKind | null
  production: Decimal
  /** Caché, dans l'anneau actif et adjacent au front connu. */
  frontier: boolean
  /** Pare-feu vivant sur la cellule (uniquement si révélée). */
  ice: IceView | null
  /** Alerte : un ICE se cache derrière cette cellule de front. */
  iceAhead: boolean
}

export interface IceView {
  key: string
  kind: IceKind
  boss: boolean
  name: string
  code: string
  level: number
  hp: number
  maxHp: number
  damage: number
  xp: number
  /** Remplissage de l'alerte de riposte (0 → 1). */
  alert: number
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
  iceTotal: number
  iceAlive: number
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

export type CombatLogKind = 'player' | 'enemy' | 'system' | 'loot' | 'level'

export interface CombatLogEntry {
  serial: number
  kind: CombatLogKind
  text: string
}

export interface HitEvent {
  serial: number
  key: string
  amount: number
  crit: boolean
  source: 'auto' | 'probe' | 'enemy'
}

export interface DropEvent {
  serial: number
  module: ModuleItem
  autoEquipped: boolean
}

export interface LevelUpEvent {
  serial: number
  level: number
  gained: number
  stats: CharacterStats
}

export interface CharacterView {
  level: number
  xp: number
  xpNeed: number
  xpProgress: number
  stats: CharacterStats
  equipment: Equipment
  inventory: ModuleItem[]
  kills: number
  lastDrop: DropEvent | null
  lastLevelUp: LevelUpEvent | null
  integrity: number
  maxIntegrity: number
  online: boolean
  offlineRemaining: number
}

export interface CombatView {
  target: IceView | null
  log: CombatLogEntry[]
  lastHit: HitEvent | null
  dps: number
  /** Charge du prochain tir automatique (0 → 1). */
  playerProgress: number
  /** Remplissage de l'alerte de l'ICE ciblé (0 → 1). */
  enemyProgress: number
  probeReady: boolean
  probeCooldown: number
  /** Hexagones du front verrouillés par un pare-feu. */
  blocked: number
  kills: number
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
  character: CharacterView
  combat: CombatView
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
 * L'économie passe par break_eternity.js (Decimal), le combat RPG reste en
 * nombres bornés pour garder des barres de vie lisibles.
 */
export class GameEngine {
  private readonly grid: HexGrid
  private readonly rng: () => number
  private readonly lootRng: () => number
  private readonly combatRng: () => number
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

  // --- Couche RPG -----------------------------------------------------------
  private level = 1
  private xp = 0
  private equipment: Equipment = emptyEquipment()
  private inventory: ModuleItem[] = []
  private stats: CharacterStats = computeCharacter(1, emptyEquipment())
  private integrity = this.stats.integrite
  private regenDelay = 0
  private offlineTimer = 0
  private kills = 0
  private targetKey: string | null = null
  private playerTimer = 0
  private enemyTimer = 0
  private probeTimer = 0
  private hitSerial = 0
  private logSerial = 0
  private dropSerial = 0
  private moduleSerial = 0
  private levelUpSerial = 0
  private lastHit: HitEvent | null = null
  private lastDrop: DropEvent | null = null
  private lastLevelUp: LevelUpEvent | null = null
  private log: CombatLogEntry[] = []

  constructor(options: EngineOptions = {}) {
    const seed = options.seed ?? Math.floor(Math.random() * 0x7fffffff)
    this.grid = new HexGrid(options.radius ?? GRID_RADIUS, seed)
    this.rng = mulberry32(seed ^ 0x9e3779b9)
    this.lootRng = mulberry32(seed ^ 0x85ebca6b)
    this.combatRng = mulberry32(seed ^ 0xc2b2ae35)

    // Seul le centre est connu au départ : tout le reste est dans le brouillard.
    const center = this.grid.getAt(0, 0)
    if (center) this.grid.reveal(center.key)

    this.activeRing = 1
    this.refreshDerived()
    this.recomputeProduction()
    this.recomputeFrontier()
    this.pushLog('TERMINAL EN LIGNE ▸ SONDE CALIBRÉE', 'system')
  }

  get snapshot(): EngineSnapshot {
    const counts = this.grid.ringCounts()
    const countByRing = new Map(counts.map((count) => [count.ring, count]))
    const iceByRing = this.grid.iceCounts()

    const rings: RingView[] = []
    let totalTiles = 0
    let revealedTiles = 0
    for (let ring = 0; ring <= MAX_RING; ring++) {
      const count = countByRing.get(ring) ?? { ring, total: 0, revealed: 0 }
      const ice = iceByRing.get(ring) ?? { total: 0, alive: 0 }
      totalTiles += count.total
      revealedTiles += count.revealed
      rings.push({
        ring,
        total: count.total,
        revealed: count.revealed,
        iceTotal: ice.total,
        iceAlive: ice.alive,
        complete: count.total > 0 && count.revealed === count.total && ice.alive === 0,
        unlocked: ring <= this.activeRing,
        revealCost: ringRevealCost(ring, count.revealed),
        yieldMultiplier: ringYieldMultiplier(ring),
      })
    }

    const targetTile = this.targetTile
    const targetKey = targetTile?.key ?? null
    const target = targetTile?.ice
      ? this.iceView(targetTile, targetTile.ice, true)
      : null

    const tiles: TileView[] = []
    for (const tile of this.grid.list()) {
      const revealed = tile.revealed
      const iceAlive = tile.ice !== null && tile.ice.hp > 0
      tiles.push({
        key: tile.key,
        q: tile.q,
        r: tile.r,
        ring: tile.ring,
        revealed,
        kind: revealed && !iceAlive ? tile.kind : null,
        production:
          revealed && !iceAlive ? (this.tileProduction.get(tile.key) ?? ZERO) : ZERO,
        frontier: !revealed && this.frontierKeys.has(tile.key),
        ice:
          revealed && tile.ice && tile.ice.hp > 0
            ? this.iceView(tile, tile.ice, tile.key === targetKey)
            : null,
        iceAhead: !revealed && this.frontierKeys.has(tile.key) && tile.ice !== null,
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
    const xpNeed = levelXpCost(this.level)
    const maxIntegrity = this.stats.integrite
    const blocked = this.grid.blocked(this.activeRing).length

    const character: CharacterView = {
      level: this.level,
      xp: this.xp,
      xpNeed,
      xpProgress: xpNeed > 0 ? Math.min(1, this.xp / xpNeed) : 0,
      stats: this.stats,
      equipment: this.equipment,
      inventory: this.inventory,
      kills: this.kills,
      lastDrop: this.lastDrop,
      lastLevelUp: this.lastLevelUp,
      integrity: Math.round(this.integrity),
      maxIntegrity,
      online: this.offlineTimer <= 0,
      offlineRemaining: this.offlineTimer,
    }

    const attackInterval = 1 / Math.max(0.1, this.stats.cadence)
    const combat: CombatView = {
      target,
      log: this.log,
      lastHit: this.lastHit,
      dps: this.stats.dps,
      playerProgress: target ? Math.min(1, this.playerTimer / attackInterval) : 0,
      enemyProgress: target ? Math.min(1, this.enemyTimer) : 0,
      probeReady: target !== null && this.probeTimer <= 0 && this.offlineTimer <= 0,
      probeCooldown: this.probeTimer,
      blocked,
      kills: this.kills,
    }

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
      character,
      combat,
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
   * Sonde ciblée sur un hexagone du front actif, ou sonde offensive sur un
   * pare-feu déjà cartographié. Coûte la Télémétrie de l'anneau.
   */
  scanTile(key: string): boolean {
    if (this.offlineTimer > 0) return false
    const tile = this.grid.get(key)
    if (!tile) return false
    if (tile.revealed) {
      if (tile.ice && tile.ice.hp > 0) return this.probeIce(key)
      return false
    }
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

  /** Sonde offensive : frappe immédiatement l'ICE ciblé (ou en change la cible). */
  probeIce(key: string): boolean {
    const tile = this.grid.get(key)
    if (!tile || !tile.revealed || !tile.ice || tile.ice.hp <= 0) return false
    if (this.offlineTimer > 0) return false
    if (this.targetKey !== key) this.setTarget(key)
    if (this.probeTimer > 0) return false

    this.probeTimer = PROBE_COOLDOWN
    this.applyPlayerHit(tile, PROBE_MULTIPLIER, 'probe')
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

  /** Équipe un module de l'inventaire ; l'ancien module y retourne. */
  equipModule(id: string): boolean {
    const item = this.inventory.find((module) => module.id === id)
    if (!item) return false

    const previous = this.equipment[item.slot]
    this.equipment = { ...this.equipment, [item.slot]: item }
    const rest = this.inventory.filter((module) => module.id !== id)
    this.inventory = previous ? [previous, ...rest] : rest

    this.recomputeCharacter(true)
    this.recomputeProduction()
    this.pushLog(`ÉQUIPÉ ▸ ${item.name}`, 'system')
    this.emit()
    return true
  }

  /** Jette définitivement un module de l'inventaire. */
  scrapModule(id: string): boolean {
    const item = this.inventory.find((module) => module.id === id)
    if (!item) return false
    this.inventory = this.inventory.filter((module) => module.id !== id)
    this.pushLog(`MODULE JETÉ ▸ ${item.name}`, 'system')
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

  private get targetTile(): HexTile | null {
    if (!this.targetKey) return null
    const tile = this.grid.get(this.targetKey)
    if (!tile || !tile.ice || tile.ice.hp <= 0) return null
    return tile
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
    if (this.probeTimer > 0) {
      this.probeTimer = Math.max(0, this.probeTimer - delta)
    }

    this.autoTimer += delta
    if (this.autoTimer >= this.pulseInterval) {
      this.autoTimer = 0
      // Un terminal hors ligne ne sonde plus : le reboot doit coûter quelque chose.
      if (this.offlineTimer <= 0) this.fireAutoPulse()
    }

    if (this.offlineTimer > 0) {
      this.offlineTimer = Math.max(0, this.offlineTimer - delta)
      if (this.offlineTimer === 0) {
        this.integrity = this.stats.integrite
        this.regenDelay = REGEN_DELAY
        this.pushLog('TERMINAL RECONNECTÉ ▸ INTÉGRITÉ RESTAURÉE', 'system')
      }
      return
    }

    if (this.regenDelay > 0) {
      this.regenDelay = Math.max(0, this.regenDelay - delta)
    } else if (this.integrity < this.stats.integrite) {
      this.integrity = Math.min(
        this.stats.integrite,
        this.integrity + this.stats.integrite * REGEN_RATE * delta,
      )
    }

    this.tickCombat(delta)
  }

  /** Résolution du combat : tirs automatiques du Terminal puis riposte ICE. */
  private tickCombat(delta: number): void {
    let target = this.targetTile
    if (!target) return

    const interval = 1 / Math.max(0.1, this.stats.cadence)
    this.playerTimer += delta
    let guard = 0
    while (this.playerTimer >= interval && guard < 10) {
      this.playerTimer -= interval
      guard++
      target = this.targetTile
      if (!target) break
      this.applyPlayerHit(target, 1, 'auto')
    }

    const live = this.targetTile
    if (!live || !live.ice) return

    const seconds = Math.max(
      0.6,
      live.ice.alertSeconds * (1 + this.stats.furtivite / 12),
    )
    this.enemyTimer += delta / seconds
    if (this.enemyTimer >= 1) {
      this.enemyTimer -= 1
      this.applyEnemyHit(live)
    }
  }

  private applyPlayerHit(tile: HexTile, multiplier: number, source: 'auto' | 'probe'): void {
    const ice = tile.ice
    if (!ice || ice.hp <= 0) return

    const variance = 0.9 + this.combatRng() * 0.2
    const crit = this.combatRng() < this.stats.critPct
    const amount = Math.max(
      1,
      Math.round(
        this.stats.puissance * variance * (crit ? this.stats.critMult : 1) * multiplier,
      ),
    )

    ice.hp = Math.max(0, ice.hp - amount)
    this.hitSerial += 1
    this.lastHit = { serial: this.hitSerial, key: tile.key, amount, crit, source }
    const label = source === 'probe' ? 'SONDE' : 'TIR'
    this.pushLog(`${label}${crit ? ' CRITIQUE' : ''} ▸ −${amount}`, 'player')

    if (ice.hp <= 0) this.destroyIce(tile)
  }

  private applyEnemyHit(tile: HexTile): void {
    const ice = tile.ice
    if (!ice || ice.hp <= 0) return

    const amount = Math.max(1, Math.round(ice.damage * (0.9 + this.combatRng() * 0.2)))
    this.integrity = Math.max(0, this.integrity - amount)
    this.regenDelay = REGEN_DELAY
    this.hitSerial += 1
    this.lastHit = { serial: this.hitSerial, key: tile.key, amount, crit: false, source: 'enemy' }
    this.pushLog(`RIPOSTE ▸ ${ice.name} ▸ −${amount} INT`, 'enemy')

    if (this.integrity <= 0) {
      this.offlineTimer = OFFLINE_SECONDS
      this.playerTimer = 0
      this.enemyTimer = 0
      this.pushLog('INTÉGRITÉ NULLE ▸ TERMINAL HORS LIGNE', 'system')
    }
  }

  private destroyIce(tile: HexTile): void {
    const ice = tile.ice
    if (!ice) return

    ice.hp = 0
    this.kills += 1
    this.targetKey = null
    this.playerTimer = 0
    this.enemyTimer = 0
    this.pushLog(`${ice.boss ? 'NOYAU' : 'PARE-FEU'} DÉTRUIT ▸ ${ice.name}`, 'system')

    const module = generateModule({
      id: `mod-${++this.moduleSerial}`,
      level: ice.level,
      ring: tile.ring,
      boss: ice.boss,
      rng: this.lootRng,
    })
    const autoEquipped = this.equipment[module.slot] === null
    if (autoEquipped) {
      this.equipment = { ...this.equipment, [module.slot]: module }
    } else {
      this.inventory = [module, ...this.inventory]
    }
    this.dropSerial += 1
    this.lastDrop = { serial: this.dropSerial, module, autoEquipped }
    this.pushLog(`${RARITIES[module.rarity].label.toUpperCase()} ▸ ${module.name}`, 'loot')

    this.recomputeCharacter(true)
    this.gainXp(ice.xp)
    this.recomputeProduction()
    // L'anneau peut se terminer sur cette destruction : on recale le front
    // APRÈS le changement d'anneau, sinon la sonde n'a plus aucune cible.
    this.updateActiveRing()
    this.recomputeFrontier()
    this.emit()
  }

  private gainXp(amount: number): void {
    this.xp += amount
    let gained = 0
    while (this.xp >= levelXpCost(this.level)) {
      this.xp -= levelXpCost(this.level)
      this.level += 1
      gained += 1
    }
    if (gained <= 0) return

    this.recomputeCharacter(true)
    this.levelUpSerial += 1
    this.lastLevelUp = {
      serial: this.levelUpSerial,
      level: this.level,
      gained,
      stats: this.stats,
    }
    this.pushLog(`NIVEAU ${this.level} ATTEINT ▸ STATS RENFORCÉES`, 'level')
  }

  private setTarget(key: string): void {
    const tile = this.grid.get(key)
    if (!tile || !tile.ice || tile.ice.hp <= 0) return
    if (this.targetKey === key) return
    this.targetKey = key
    this.playerTimer = 0
    this.enemyTimer = 0
  }

  /** Cible automatiquement le premier ICE découvert par une impulsion. */
  private discoverIce(keys: readonly string[]): void {
    for (const key of keys) {
      const tile = this.grid.get(key)
      if (tile?.ice && tile.ice.hp > 0) {
        this.pushLog(
          `PARE-FEU DÉTECTÉ ▸ ${tile.ice.name} · NIV ${tile.ice.level}`,
          'system',
        )
        this.setTarget(key)
        return
      }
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

  /** Applique une impulsion : production, ICE découverts, anneau, front. */
  private registerPulse(result: PulseResult): void {
    this.pulsesSent = result.id
    this.lastPulse = result

    this.recomputeProduction()
    this.updateActiveRing()
    this.discoverIce(result.revealed)
    this.recomputeFrontier()
  }

  /** Premier anneau incomplet (hex cachés ou ICE vivant), sinon MAX_RING + 1. */
  private computeActiveRing(): number {
    const counts = this.grid.ringCounts()
    const ice = this.grid.iceCounts()
    for (let ring = 1; ring <= MAX_RING; ring++) {
      const count = counts.find((entry) => entry.ring === ring)
      const firewalls = ice.get(ring)?.alive ?? 0
      if (!count || count.revealed < count.total || firewalls > 0) return ring
    }
    return MAX_RING + 1
  }

  private updateActiveRing(): void {
    const next = this.computeActiveRing()
    if (next === this.activeRing) return
    this.activeRing = next
    this.ringClearSerial += 1
    this.lastRingClear = { serial: this.ringClearSerial, ring: next }
    // Filet de sécurité : le front dépend toujours de l'anneau actif.
    this.recomputeFrontier()
  }

  private refreshDerived(): void {
    this.pulseInterval = autoPulseInterval(this.levels.frequency)
    this.multiplier = productionMultiplier(this.levels.bandwidth).mul(
      1 + this.stats.telemetryPct / 100,
    )
  }

  private recomputeCharacter(heal = false): void {
    const previousMax = this.stats.integrite
    const next = computeCharacter(this.level, this.equipment)
    this.stats = next
    if (heal && next.integrite > previousMax) {
      this.integrity = Math.min(
        next.integrite,
        this.integrity + (next.integrite - previousMax),
      )
    }
    this.integrity = Math.min(this.integrity, next.integrite)
    this.refreshDerived()
  }

  private recomputeProduction(): void {
    this.tileProduction.clear()
    let total = new Decimal(0)
    let nodes = 0

    for (const tile of this.grid.list()) {
      if (!tile.revealed || !tile.kind) continue
      if (tile.ice && tile.ice.hp > 0) continue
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

  private pushLog(text: string, kind: CombatLogKind): void {
    this.logSerial += 1
    this.log = [{ serial: this.logSerial, kind, text }, ...this.log].slice(0, LOG_LIMIT)
  }

  private iceView(tile: HexTile, ice: NonNullable<HexTile['ice']>, active: boolean): IceView {
    return {
      key: tile.key,
      kind: ice.kind,
      boss: ice.boss,
      name: ice.name,
      code: ice.code,
      level: ice.level,
      hp: ice.hp,
      maxHp: ice.maxHp,
      damage: ice.damage,
      xp: ice.xp,
      alert: active ? Math.min(1, this.enemyTimer) : 0,
    }
  }

  private emit(): void {
    const snapshot = this.snapshot
    for (const listener of this.listeners) listener(snapshot)
  }
}

import Decimal from 'break_eternity.js'
import { GRID_RADIUS, MAX_RING, ringRevealCost, ringYieldMultiplier } from '../data/rings'
import { HexGrid, mulberry32, type HexTile } from './HexGrid'
import { autoPulse, targetedScan, type PulseResult } from './CombatAndScan'
import {
  CLUSTER_BONUS_PER_NEIGHBOR,
  CLUSTER_MAX_NEIGHBORS,
  nodeProduction,
  type CacheRewardId,
  type NodeKind,
} from '../data/nodes'
import { generateModule } from './LootGenerator'
import {
  computeCharacter,
  emptyEquipment,
  levelXpCost,
  type CharacterStats,
  type Equipment,
} from '../data/character'
import {
  REGEN_FRACTION,
  REGEN_INTERVAL_SECONDS,
  SPAWN_INTERVAL,
  VERROU_INTERVAL,
  createIceState,
  isIceKind,
  type IceKind,
  type IceState,
} from '../data/enemies'
import {
  AFFIXES,
  MODULE_SLOTS,
  MODULE_SPECIALS,
  RARITIES,
  isModuleSpecial,
  type AffixStat,
  type ModuleAffix,
  type ModuleItem,
  type ModuleSlot,
  type ModuleSpecial,
  type Rarity,
} from '../data/modules'
import {
  DEEP_SCAN_HEXES,
  DEEP_SCAN_SECONDS,
  JAM_SECONDS,
  OVERCHARGE_MULTIPLIER,
  SKILLS,
  SKILL_LOCK_SECONDS,
  type SkillIcon,
  type SkillId,
} from '../data/skills'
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
import {
  TALENTS,
  ZERO_TALENT_BONUSES,
  canBuyTalent,
  computeTalentBonuses,
  talentPointsSpent,
  talentResetCost,
  type TalentBonuses,
  type TalentId,
  type TalentPurchaseEvent,
  type TalentRanks,
} from '../data/talents'
import {
  STORY_EVENTS,
  STORY_EVENT_CHANCE,
  STORY_EVENT_INTERVAL,
  buildEchoScene,
  buildFinalScene,
  buildRebootScene,
  finalEpilogue,
  type StoryEffect,
} from '../data/story'
import {
  ROOT_UPGRADES,
  ROOT_UPGRADE_ORDER,
  ZERO_ROOT_BONUSES,
  canBuyRootUpgrade,
  computeRootBonuses,
  rootKeysForRun,
  rootUpgradeCost,
  securityTierEffects,
  type RootBonuses,
  type RootUpgradeId,
  type RootUpgradeRanks,
  type SecurityTierEffects,
} from '../data/prestige'
import * as SaveSystem from './SaveSystem'
import { formatDecimal } from './format'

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
  /** Nombre de nœuds adjacents du même type (bonus de grappe). */
  cluster: number
  /** Cache de données déjà ouverte. */
  cacheClaimed: boolean
  /** Type d'ICE exposé par un scan profond (cellule de front). */
  iceAheadKind: IceKind | null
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
  /** Phase de combat (2 = protocole de riposte d'un noyau). */
  phase: number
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

export interface TalentsView {
  points: number
  spent: number
  ranks: TalentRanks
  bonuses: TalentBonuses
  resetCost: Decimal
  canReset: boolean
  canAffordReset: boolean
  lastPurchase: TalentPurchaseEvent | null
}

export type StoryModalKind = 'echo' | 'event' | 'final' | 'reboot'

export interface StoryChoiceView {
  id: string
  label: string
  detail: string
}

export interface StoryModalView {
  serial: number
  kind: StoryModalKind
  sourceId: string
  title: string
  lines: string[]
  choices: StoryChoiceView[]
  trust: number
  epilogue: string | null
}

export interface StoryView {
  modal: StoryModalView | null
  trust: number
  choices: string[]
  malus: { label: string; remaining: number } | null
}

export interface RootUpgradeView {
  id: RootUpgradeId
  level: number
  cost: number
  maxed: boolean
  canAfford: boolean
}

export interface PrestigeView {
  unlocked: boolean
  rootKeys: number
  tier: number
  runs: number
  upgrades: RootUpgradeRanks
  shop: Record<RootUpgradeId, RootUpgradeView>
  bonuses: RootBonuses
  tierEffects: SecurityTierEffects
  keysToGain: number
  records: { bestRing: number; bestLevel: number }
}

export interface ReconnectView {
  /** Durée prise en compte, plafonnée à 8 h. */
  seconds: number
  /** Durée réelle de l’absence. */
  realSeconds: number
  capped: boolean
  gain: Decimal
  efficiency: number
}

export type SaveStatus = 'fresh' | 'restored' | 'corrupt' | 'imported' | 'deleted'

export interface SaveView {
  status: SaveStatus
  message: string | null
  lastSavedAt: number
  backedUp: boolean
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
  /** Secondes restantes de verrouillage des compétences. */
  skillLock: number
}

export type SkillBlockedBy = 'level' | 'lock' | 'cooldown' | 'cost' | null

export interface SkillView {
  id: SkillId
  name: string
  code: string
  icon: SkillIcon
  hotkey: string
  unlocked: boolean
  unlockLevel: number
  /** Recharge totale de la compétence, en secondes. */
  duration: number
  /** Secondes restantes avant d'être de nouveau utilisable. */
  remaining: number
  /** Surcharge chargée ou Brouillage en cours. */
  active: boolean
  activeRemaining: number
  ready: boolean
  blockedBy: SkillBlockedBy
  costLabel: string
  affordable: boolean
  detail: string
}

export interface CacheView {
  key: string
  ring: number
  serial: number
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
  talents: TalentsView
  story: StoryView
  prestige: PrestigeView
  skills: Record<SkillId, SkillView>
  cache: CacheView | null
  save: SaveView
  reconnect: ReconnectView | null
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
  /** Désactive la lecture du localStorage (tests ou grille vierge). */
  loadSave?: boolean
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Moteur de simulation pur : aucun import React / DOM.
 * L'économie passe par break_eternity.js (Decimal), le combat RPG reste en
 * nombres bornés pour garder des barres de vie lisibles.
 */
export class GameEngine {
  private readonly radius: number
  private seed: number
  private grid: HexGrid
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

  // --- Talents --------------------------------------------------------------
  private talentRanks: TalentRanks = {}
  private talentBonuses: TalentBonuses = ZERO_TALENT_BONUSES
  private talentResets = 0
  private talentSerial = 0
  private lastTalentPurchase: TalentPurchaseEvent | null = null
  private killedKinds = new Set<IceKind>()

  // --- Histoire -------------------------------------------------------------
  private trust = 0
  private storyChoices: string[] = []
  private storyQueue: StoryModalView[] = []
  private storySeen = new Set<string>()
  private storyTimer = 0
  private storySerial = 0
  private finalQueued = false
  private malus: { label: string; remaining: number; telemetryPct: number } | null = null

  // --- Prestige -------------------------------------------------------------
  private prestigeState = {
    rootKeys: 0,
    tier: 1,
    upgrades: {} as RootUpgradeRanks,
    runs: 0,
  }
  private rootBonuses: RootBonuses = { ...ZERO_ROOT_BONUSES }
  private tierEffects: SecurityTierEffects = securityTierEffects(1)
  private records = { bestRing: 0, bestLevel: 1 }
  private finalSeen = false

  // --- Sauvegarde -----------------------------------------------------------
  private saveView: SaveView = {
    status: 'fresh',
    message: null,
    lastSavedAt: 0,
    backedUp: false,
  }
  private reconnect: ReconnectView | null = null
  private saveTimer: ReturnType<typeof setInterval> | null = null

  // --- Compétences actives --------------------------------------------------
  private skillCooldowns: Record<SkillId, number> = {
    overcharge: 0,
    jam: 0,
    deepscan: 0,
  }
  private surgeArmed = false
  private jamTimer = 0
  private skillLock = 0
  private deepScanTimer = 0
  private reinforcementSerial = 0

  // --- Caches de données et grappes ----------------------------------------
  private cacheQueue: { key: string; serial: number }[] = []
  private cacheClaimed = new Set<string>()
  private cacheSerial = 0
  private readonly clusterCounts = new Map<string, number>()

  constructor(options: EngineOptions = {}) {
    this.radius = options.radius ?? GRID_RADIUS
    this.seed = options.seed ?? Math.floor(Math.random() * 0x7fffffff)
    this.grid = new HexGrid(this.radius, this.seed, 1)
    this.rng = mulberry32(this.seed ^ 0x9e3779b9)
    this.lootRng = mulberry32(this.seed ^ 0x85ebca6b)
    this.combatRng = mulberry32(this.seed ^ 0xc2b2ae35)

    this.applyRootBonuses()
    this.recomputeCharacter()
    this.integrity = this.stats.integrite

    const restored = options.loadSave !== false && this.loadFromStorage()
    if (!restored) this.startFreshRun()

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
        cluster: this.clusterCounts.get(tile.key) ?? 0,
        cacheClaimed: this.cacheClaimed.has(tile.key),
        iceAheadKind:
          !revealed &&
          this.deepScanTimer > 0 &&
          this.frontierKeys.has(tile.key) &&
          tile.ice !== null
            ? tile.ice.kind
            : null,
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
    const scanCost = this.scanCostForRing(
      Math.min(this.activeRing, MAX_RING),
      activeRingCount?.revealed ?? 0,
    )
    const talentSpent = talentPointsSpent(this.talentRanks)
    const talentPoints = Math.max(0, this.level - talentSpent)
    const resetCost = talentResetCost(this.talentResets)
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
      skillLock: this.skillLock,
    }

    return {
      telemetry: this.telemetry,
      lifetimeTelemetry: this.lifetimeTelemetry,
      perSecond: this.effectivePerSecond,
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
      targetedRevealCount: this.targetedRevealCount,
      pulsesSent: this.pulsesSent,
      pulseInterval: this.pulseInterval,
      autoProgress:
        this.pulseInterval > 0 ? Math.min(1, this.autoTimer / this.pulseInterval) : 0,
      productionMultiplier: this.multiplier,
      upgradeLevels: { ...this.levels },
      upgrades,
      talents: {
        points: talentPoints,
        spent: talentSpent,
        ranks: { ...this.talentRanks },
        bonuses: this.talentBonuses,
        resetCost,
        canReset: talentSpent > 0,
        canAffordReset: this.telemetry.gte(resetCost),
        lastPurchase: this.lastTalentPurchase,
      },
      story: {
        modal: this.storyQueue[0] ?? null,
        trust: this.trust,
        choices: [...this.storyChoices],
        malus: this.malus
          ? { label: this.malus.label, remaining: this.malus.remaining }
          : null,
      },
      prestige: this.prestigeView,
      skills: {
        overcharge: this.skillView('overcharge'),
        jam: this.skillView('jam'),
        deepscan: this.skillView('deepscan'),
      },
      cache: this.cacheView,
      save: { ...this.saveView },
      reconnect: this.reconnect,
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
    let cost = this.scanCostForRing(this.activeRing, count?.revealed ?? 0)
    // Sonde libre : un module Épique / Légendaire peut annuler le coût.
    const freeChance = this.specialChances.freescan
    if (freeChance > 0 && this.combatRng() < freeChance) {
      cost = ZERO
      this.pushLog('SONDE LIBRE ▸ MODULE ▸ COÛT ANNULÉ', 'loot')
    }
    if (this.telemetry.lt(cost)) return false

    this.telemetry = this.telemetry.sub(cost)
    this.manualTimer = TARGETED_SCAN_COOLDOWN

    const result = targetedScan(
      this.grid,
      this.activeRing,
      key,
      this.targetedRevealCount - 1,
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

    this.probeTimer =
      PROBE_COOLDOWN * Math.max(0.3, 1 - this.talentBonuses.probeCooldownPct / 100)
    this.applyPlayerHit(tile, PROBE_MULTIPLIER, 'probe')
    this.emit()
    return true
  }

  /** Active une compétence (Q, W, E) si elle est débloquée et rechargée. */
  useSkill(id: SkillId): boolean {
    if (this.offlineTimer > 0) return false
    if (this.storyQueue.length > 0 || this.cacheQueue.length > 0) return false

    const definition = SKILLS[id]
    if (this.level < definition.unlockLevel) return false
    if (this.skillLock > 0) {
      this.pushLog(`VERROU ▸ ${definition.name.toUpperCase()} INDISPONIBLE`, 'enemy')
      this.emit()
      return false
    }
    if (this.skillCooldowns[id] > 0) return false
    if (id === 'deepscan' && (this.activeRing > MAX_RING || this.frontierKeys.size === 0)) {
      return false
    }

    if (definition.costKind === 'telemetry') {
      const cost = this.skillCost(id)
      if (this.telemetry.lt(cost)) return false
      this.telemetry = this.telemetry.sub(cost)
    } else {
      const cost = this.skillIntegrityCost(id)
      if (this.integrity <= cost + 1) return false
      this.integrity -= cost
      this.regenDelay = REGEN_DELAY
    }

    this.skillCooldowns[id] = this.skillCooldown(id)

    if (id === 'overcharge') {
      this.surgeArmed = true
      this.pushLog('SURCHARGE ▸ TIR CHARGÉ · CRITIQUE GARANTI', 'level')
    } else if (id === 'jam') {
      this.jamTimer = JAM_SECONDS + this.talentBonuses.jamDurationBonus
      this.pushLog(
        `BROUILLAGE ▸ ALERTE FIGÉE ${Math.round(this.jamTimer)} s`,
        'player',
      )
    } else {
      this.deepScan()
    }

    this.emit()
    return true
  }

  /** Ouvre une Cache de données : versement de Télémétrie, XP ou module. */
  resolveCache(reward: CacheRewardId): boolean {
    const pending = this.cacheQueue[0]
    if (!pending) return false
    const tile = this.grid.get(pending.key)
    this.cacheQueue = this.cacheQueue.slice(1)
    this.cacheClaimed.add(pending.key)

    const ring = Math.max(1, Math.min(MAX_RING, tile?.ring ?? this.activeRing))
    if (reward === 'telemetry') {
      const gain = new Decimal(80).mul(ringYieldMultiplier(ring))
      this.telemetry = this.telemetry.add(gain)
      this.lifetimeTelemetry = this.lifetimeTelemetry.add(gain)
      this.pushLog(`CACHE OUVERTE ▸ +${formatDecimal(gain)} T`, 'loot')
    } else if (reward === 'xp') {
      const xp = Math.round(40 * Math.pow(1.55, ring - 1))
      this.gainXp(xp)
      this.pushLog(`CACHE OUVERTE ▸ +${xp} XP`, 'loot')
    } else {
      const module = generateModule({
        id: `mod-${++this.moduleSerial}`,
        level: Math.max(1, ring + 1),
        ring,
        boss: false,
        rng: this.lootRng,
        forcedRarity: 'epic',
      })
      this.receiveModule(module)
      this.pushLog('CACHE OUVERTE ▸ MODULE ÉPIQUE EXTRAIT', 'loot')
    }

    this.recomputeProduction()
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

  /** Achète un rang de talent si un point est disponible et le prérequis rempli. */
  buyTalent(id: TalentId): boolean {
    if (!canBuyTalent(this.talentRanks, this.talentPoints, id).ok) return false

    const rank = (this.talentRanks[id] ?? 0) + 1
    this.talentRanks = { ...this.talentRanks, [id]: rank }
    this.talentBonuses = computeTalentBonuses(this.talentRanks)
    this.recomputeCharacter(true)
    this.recomputeProduction()

    this.talentSerial += 1
    this.lastTalentPurchase = { serial: this.talentSerial, id, rank }
    this.pushLog(`TALENT ▸ ${TALENTS[id].name.toUpperCase()} · RANG ${rank}`, 'level')
    this.emit()
    return true
  }

  /** Réinitialise complètement l'arbre contre de la Télémétrie. */
  resetTalents(): boolean {
    const spent = talentPointsSpent(this.talentRanks)
    if (spent <= 0) return false

    const cost = talentResetCost(this.talentResets)
    if (this.telemetry.lt(cost)) return false

    this.telemetry = this.telemetry.sub(cost)
    this.talentRanks = {}
    this.talentBonuses = { ...ZERO_TALENT_BONUSES }
    this.talentResets += 1
    this.lastTalentPurchase = null
    this.recomputeCharacter(true)
    this.recomputeProduction()
    this.pushLog(`TALENTS RÉINITIALISÉS ▸ −${formatDecimal(cost)} T`, 'system')
    this.emit()
    return true
  }

  /** Ferme l'encart d'histoire courant (fragment ECHO ou scène finale). */
  dismissStory(): boolean {
    if (this.storyQueue.length === 0) return false
    const modal = this.storyQueue[0]
    this.storyQueue = this.storyQueue.slice(1)
    if (modal?.kind === 'final') {
      this.finalSeen = true
      this.pushLog('FIN DE PHASE ▸ REBOOT SYSTÈME DISPONIBLE', 'level')
      this.saveNow()
    }
    this.emit()
    return true
  }

  /** Achète un rang d'amélioration permanente avec des Clés Root. */
  buyRootUpgrade(id: RootUpgradeId): boolean {
    const rank = this.prestigeState.upgrades[id] ?? 0
    if (!canBuyRootUpgrade(this.prestigeState.upgrades, this.prestigeState.rootKeys, id).ok) {
      return false
    }
    const cost = rootUpgradeCost(id, rank)
    this.prestigeState = {
      ...this.prestigeState,
      rootKeys: this.prestigeState.rootKeys - cost,
      upgrades: { ...this.prestigeState.upgrades, [id]: rank + 1 },
    }
    this.applyRootBonuses()
    this.recomputeCharacter(true)
    this.recomputeProduction()
    this.pushLog(
      `CLÉ ROOT ▸ ${ROOT_UPGRADES[id].name.toUpperCase()} · RANG ${rank + 1}`,
      'level',
    )
    this.saveNow()
    this.emit()
    return true
  }

  /** REBOOT SYSTÈME : nouveau run, palier supérieur, Clés Root encaissées. */
  reboot(): boolean {
    if (!this.prestigeUnlocked) return false
    const keys = this.keysToGain
    this.records = {
      bestRing: Math.max(
        this.records.bestRing,
        Math.min(MAX_RING, Math.max(0, this.activeRing - 1)),
      ),
      bestLevel: Math.max(this.records.bestLevel, this.level),
    }
    this.prestigeState = {
      ...this.prestigeState,
      rootKeys: this.prestigeState.rootKeys + keys,
      tier: this.prestigeState.tier + 1,
      runs: this.prestigeState.runs + 1,
    }
    this.seed = Math.floor(Math.random() * 0x7fffffff)
    this.applyRootBonuses()
    this.resetRunState()

    const scene = buildRebootScene(this.prestigeState.tier, this.trust, this.storyChoices)
    this.queueStory({
      kind: 'reboot',
      sourceId: `reboot-${this.prestigeState.tier}`,
      title: scene.title,
      lines: scene.lines,
      choices: [],
      trust: this.trust,
      epilogue: null,
    })
    this.pushLog(
      `REBOOT ▸ PALIER ${this.prestigeState.tier} · +${keys} CLÉS ROOT`,
      'level',
    )
    this.saveNow()
    this.emit()
    return true
  }

  /** Écrit la sauvegarde immédiatement (bouton paramètres, fermeture de page). */
  saveNow(): boolean {
    const ok = SaveSystem.writeSave(this.toSaveData())
    if (ok) {
      this.saveView = {
        ...this.saveView,
        lastSavedAt: Date.now(),
        backedUp: SaveSystem.hasBackup(),
      }
    }
    return ok
  }

  exportSave(): string {
    return SaveSystem.exportText(this.toSaveData())
  }

  /** Remplace l'état courant par une sauvegarde importée. */
  importSave(text: string): boolean {
    const result = SaveSystem.parseSaveText(text)
    if (result.status !== 'restored') return false
    this.applySave(result.save.data)
    this.reconnect = null
    this.saveView = {
      status: 'imported',
      message: null,
      lastSavedAt: Date.now(),
      backedUp: SaveSystem.hasBackup(),
    }
    this.saveNow()
    this.pushLog('SAUVEGARDE IMPORTÉE ▸ ÉTAT RESTAURÉ', 'system')
    this.emit()
    return true
  }

  deleteSave(): boolean {
    SaveSystem.deleteStoredSave()
    this.saveView = { ...this.saveView, status: 'deleted', lastSavedAt: 0 }
    this.emit()
    return true
  }

  dismissReconnect(): void {
    this.reconnect = null
    this.emit()
  }

  acknowledgeSaveStatus(): void {
    if (this.saveView.status === 'corrupt') {
      this.saveView = { ...this.saveView, status: 'fresh', message: null }
      this.emit()
    }
  }

  /** Applique le choix d'un événement et ferme l'encart. */
  resolveStoryChoice(choiceId: string): boolean {
    const modal = this.storyQueue[0]
    if (!modal || modal.kind !== 'event') return false

    const event = STORY_EVENTS.find((entry) => entry.id === modal.sourceId)
    const choice = event?.choices.find((entry) => entry.id === choiceId)
    if (!event || !choice) return false

    this.applyStoryEffect(choice.effect, event.id, choice.id)
    this.storyQueue = this.storyQueue.slice(1)
    this.pushLog(`CHOIX ▸ ${choice.label.toUpperCase()}`, 'system')
    this.emit()
    return true
  }

  private get talentPoints(): number {
    return (
      Math.max(0, this.level - talentPointsSpent(this.talentRanks)) +
      this.rootBonuses.talentPoints
    )
  }

  private get prestigeUnlocked(): boolean {
    return this.finalSeen
  }

  /** Clés Root que rapporterait un reboot maintenant. */
  private get keysToGain(): number {
    const base = rootKeysForRun({
      rings: Math.min(MAX_RING, Math.max(0, this.activeRing - 1)),
      iceKilled: this.kills,
      level: this.level,
      choices: this.storyChoices.length,
      trust: this.trust,
    })
    return Math.max(0, Math.floor(base * (1 + this.rootBonuses.keyPct / 100)))
  }

  private get prestigeView(): PrestigeView {
    const shop = {} as Record<RootUpgradeId, RootUpgradeView>
    for (const id of ROOT_UPGRADE_ORDER) {
      const level = this.prestigeState.upgrades[id] ?? 0
      const maxed = level >= ROOT_UPGRADES[id].maxRank
      const cost = maxed ? 0 : rootUpgradeCost(id, level)
      shop[id] = {
        id,
        level,
        cost,
        maxed,
        canAfford: !maxed && this.prestigeState.rootKeys >= cost,
      }
    }
    return {
      unlocked: this.prestigeUnlocked,
      rootKeys: this.prestigeState.rootKeys,
      tier: this.prestigeState.tier,
      runs: this.prestigeState.runs,
      upgrades: { ...this.prestigeState.upgrades },
      shop,
      bonuses: this.rootBonuses,
      tierEffects: this.tierEffects,
      keysToGain: this.keysToGain,
      records: { ...this.records },
    }
  }

  private get targetedRevealCount(): number {
    return 1 + targetedBonusCount(this.levels.signal) + this.talentBonuses.scanBonus
  }

  /** Débit réel : malus temporaires et écoute passive sous 50 % d'alerte. */
  private get effectivePerSecond(): Decimal {
    let factor = 1
    if (this.malus) factor += this.malus.telemetryPct / 100
    const lowAlert = this.talentBonuses.lowAlertTelemetryPct
    if (lowAlert > 0) {
      const alert = this.targetTile?.ice ? Math.min(1, this.enemyTimer) : 0
      if (alert < 0.5) factor += lowAlert / 100
    }
    return this.perSecond.mul(Math.max(0, factor))
  }

  private scanCostForRing(ring: number, revealedInRing: number): Decimal {
    const discount = Math.max(
      0.1,
      1 - (this.talentBonuses.scanCostPct + this.rootBonuses.scanCostPct) / 100,
    )
    return ringRevealCost(ring, revealedInRing).mul(discount)
  }

  private receiveModule(module: ModuleItem): void {
    const autoEquipped = this.equipment[module.slot] === null
    if (autoEquipped) {
      this.equipment = { ...this.equipment, [module.slot]: module }
    } else {
      this.inventory = [module, ...this.inventory]
    }
    this.dropSerial += 1
    this.lastDrop = { serial: this.dropSerial, module, autoEquipped }
    this.pushLog(`${RARITIES[module.rarity].label.toUpperCase()} ▸ ${module.name}`, 'loot')
  }

  private queueStory(modal: Omit<StoryModalView, 'serial'>): void {
    this.storySerial += 1
    this.storyQueue = [...this.storyQueue, { ...modal, serial: this.storySerial }]
  }

  private queueEchoScene(ring: number): void {
    const key = `echo-${ring}`
    if (this.storySeen.has(key)) return
    this.storySeen.add(key)
    const scene = buildEchoScene(ring, this.trust)
    this.queueStory({
      kind: 'echo',
      sourceId: key,
      title: scene.title,
      lines: scene.lines,
      choices: [],
      trust: this.trust,
      epilogue: null,
    })
  }

  private queueFinalScene(): void {
    if (this.finalQueued) return
    this.finalQueued = true
    const scene = buildFinalScene(this.trust, this.storyChoices)
    this.queueStory({
      kind: 'final',
      sourceId: 'final',
      title: scene.title,
      lines: scene.lines,
      choices: [],
      trust: this.trust,
      epilogue: finalEpilogue(this.trust),
    })
  }

  private maybeTriggerStoryEvent(): void {
    if (this.storyQueue.length > 0) return
    if (this.activeRing <= 1) return
    if (this.rng() > STORY_EVENT_CHANCE) return

    const event = STORY_EVENTS.find((entry) => !this.storySeen.has(entry.id))
    if (!event) return
    this.storySeen.add(event.id)
    this.queueStory({
      kind: 'event',
      sourceId: event.id,
      title: `${event.code} · ${event.title}`,
      lines: event.lines,
      choices: event.choices.map((choice) => ({
        id: choice.id,
        label: choice.label,
        detail: choice.detail,
      })),
      trust: this.trust,
      epilogue: null,
    })
  }

  private applyStoryEffect(effect: StoryEffect, eventId: string, choiceId: string): void {
    const ring = Math.max(1, Math.min(MAX_RING, this.activeRing))

    if (effect.telemetry) {
      const amount = new Decimal(effect.telemetry).mul(ringYieldMultiplier(ring))
      this.telemetry = this.telemetry.add(amount)
      this.lifetimeTelemetry = this.lifetimeTelemetry.add(amount)
      this.pushLog(`INTERCEPTION ▸ +${formatDecimal(amount)} T`, 'loot')
    }

    if (effect.xp) this.gainXp(Math.round(effect.xp * Math.sqrt(ring)))

    if (effect.alert && this.targetTile) {
      this.enemyTimer = Math.min(1, this.enemyTimer + effect.alert)
      this.pushLog('ALERTE ICE ▸ LA CIBLE VOUS A REPÉRÉ', 'enemy')
    }

    if (effect.module) {
      const module = generateModule({
        id: `mod-${++this.moduleSerial}`,
        level: Math.max(1, ring + 1),
        ring,
        boss: false,
        rng: this.lootRng,
        forcedRarity: effect.module,
      })
      this.receiveModule(module)
    }

    if (effect.malus) {
      this.malus = {
        label: effect.malus.label,
        remaining: effect.malus.seconds,
        telemetryPct: effect.malus.telemetryPct,
      }
    }

    if (effect.trust) this.trust += effect.trust
    this.storyChoices.push(`${eventId}:${choiceId}`)
  }

  private applyRootBonuses(): void {
    this.rootBonuses = computeRootBonuses(this.prestigeState.upgrades)
    this.tierEffects = securityTierEffects(this.prestigeState.tier)
  }

  private startFreshRun(): void {
    this.resetRunState()
    if (this.saveView.status !== 'corrupt') {
      this.saveView = {
        status: 'fresh',
        message: null,
        lastSavedAt: 0,
        backedUp: SaveSystem.hasBackup(),
      }
    }
  }

  /** Remet le run à zéro sans toucher aux Clés, paliers ni à l'histoire vue. */
  private resetRunState(): void {
    this.grid = new HexGrid(this.radius, this.seed, this.prestigeState.tier)
    const center = this.grid.getAt(0, 0)
    if (center) this.grid.reveal(center.key)

    this.telemetry = new Decimal(this.rootBonuses.startTelemetry)
    this.lifetimeTelemetry = new Decimal(0)
    this.levels = { frequency: 0, signal: 0, bandwidth: 0 }
    this.level = 1 + this.rootBonuses.startLevel
    this.xp = 0
    this.equipment = emptyEquipment()
    this.inventory = []
    this.talentRanks = {}
    this.talentBonuses = { ...ZERO_TALENT_BONUSES }
    this.talentResets = 0
    this.killedKinds = new Set()
    this.kills = 0
    this.activeRing = 1
    this.pulsesSent = 0
    this.autoTimer = 0
    this.manualTimer = 0
    this.playerTimer = 0
    this.enemyTimer = 0
    this.probeTimer = 0
    this.offlineTimer = 0
    this.skillCooldowns = { overcharge: 0, jam: 0, deepscan: 0 }
    this.surgeArmed = false
    this.jamTimer = 0
    this.skillLock = 0
    this.deepScanTimer = 0
    this.reinforcementSerial = 0
    this.cacheQueue = []
    this.cacheClaimed.clear()
    this.clusterCounts.clear()
    this.regenDelay = 0
    this.targetKey = null
    this.malus = null
    this.storyQueue = []
    this.storyTimer = 0
    this.finalQueued = false
    this.finalSeen = false
    this.lastPulse = null
    this.lastHit = null
    this.lastLevelUp = null
    this.lastDrop = null
    this.lastRingClear = null
    this.log = []
    this.tileProduction.clear()
    this.frontierKeys.clear()

    this.recomputeCharacter(true)
    this.integrity = this.stats.integrite
    this.recomputeProduction()
    this.recomputeFrontier()
  }

  private loadFromStorage(): boolean {
    const result = SaveSystem.readSave()
    if (result.status === 'restored') {
      this.applySave(result.save.data)
      this.saveView = {
        status: 'restored',
        message: null,
        lastSavedAt: result.save.savedAt,
        backedUp: SaveSystem.hasBackup(),
      }
      this.applyOfflineGains(result.save.savedAt)
      return true
    }
    if (result.status === 'corrupt') {
      this.saveView = {
        status: 'corrupt',
        message: result.reason,
        lastSavedAt: 0,
        backedUp: result.backedUp,
      }
    }
    return false
  }

  private applySave(data: SaveSystem.SaveData): void {
    this.prestigeState = {
      rootKeys: Math.max(0, Math.floor(data.prestige.rootKeys)),
      tier: Math.max(1, Math.floor(data.prestige.tier)),
      upgrades: { ...data.prestige.upgrades },
      runs: Math.max(0, Math.floor(data.prestige.runs ?? 0)),
    }
    this.records = {
      bestRing: Math.max(0, Math.floor(data.prestige.bestRing ?? 0)),
      bestLevel: Math.max(1, Math.floor(data.prestige.bestLevel ?? 1)),
    }
    this.applyRootBonuses()

    this.telemetry = data.telemetry
    this.lifetimeTelemetry = data.lifetimeTelemetry
    this.levels = {
      frequency: this.safeLevel(data.levels.frequency),
      signal: this.safeLevel(data.levels.signal),
      bandwidth: this.safeLevel(data.levels.bandwidth),
    }
    this.level = Math.max(1, Math.floor(this.safeNumber(data.character.level, 1)))
    this.xp = Math.max(0, this.safeNumber(data.character.xp, 0))
    const equipment: Record<string, unknown> = isRecord(data.character.equipment)
      ? data.character.equipment
      : {}
    this.equipment = {
      processor: this.sanitizeModule(equipment.processor),
      antenna: this.sanitizeModule(equipment.antenna),
      firewall: this.sanitizeModule(equipment.firewall),
    }
    this.inventory = (Array.isArray(data.character.inventory) ? data.character.inventory : [])
      .map((entry) => this.sanitizeModule(entry))
      .filter((entry): entry is ModuleItem => entry !== null)
    this.talentRanks = isRecord(data.talents) ? { ...data.talents } : {}
    this.talentBonuses = computeTalentBonuses(this.talentRanks)
    this.talentResets = Math.max(0, Math.floor(this.safeNumber(data.talentResets, 0)))
    const cooldowns = isRecord(data.skills.cooldowns) ? data.skills.cooldowns : {}
    this.skillCooldowns = {
      overcharge: this.safeCooldown(cooldowns.overcharge),
      jam: this.safeCooldown(cooldowns.jam),
      deepscan: this.safeCooldown(cooldowns.deepscan),
    }
    this.surgeArmed = false
    this.jamTimer = 0
    this.skillLock = 0
    this.deepScanTimer = 0

    this.seed = this.safeNumber(data.grid.seed, this.seed)
    const radius = Math.max(1, Math.min(GRID_RADIUS, Math.floor(this.safeNumber(data.grid.radius, GRID_RADIUS))))
    this.grid = new HexGrid(radius, this.seed, this.prestigeState.tier)
    for (const key of data.grid.revealed) {
      if (typeof key === 'string') this.grid.reveal(key)
    }
    for (const [key, ice] of Object.entries(data.grid.ice)) {
      const tile = this.grid.get(key)
      if (!tile || !ice || typeof ice !== 'object' || !isIceKind(ice.kind)) continue
      if (!Number.isFinite(ice.hp)) continue
      tile.ice = {
        ...ice,
        phase: ice.phase === 2 ? 2 : 1,
        regenIdle: Number.isFinite(ice.regenIdle) ? ice.regenIdle : 0,
        abilityTimer: Number.isFinite(ice.abilityTimer) ? ice.abilityTimer : 0,
      } as IceState
    }

    this.cacheClaimed = new Set(
      (Array.isArray(data.grid.cacheClaimed) ? data.grid.cacheClaimed : []).filter(
        (key): key is string => typeof key === 'string',
      ),
    )
    this.cacheQueue = []
    this.queueRevealedCaches()

    this.killedKinds = new Set(
      (Array.isArray(data.killedKinds) ? data.killedKinds : []).filter(
        (kind): kind is IceKind => isIceKind(kind),
      ),
    )
    this.kills = Math.max(0, Math.floor(this.safeNumber(data.kills, 0)))
    this.moduleSerial = Math.max(0, Math.floor(this.safeNumber(data.moduleSerial, 0)))
    this.pulsesSent = Math.max(0, Math.floor(this.safeNumber(data.pulsesSent, 0)))
    this.elapsed = Math.max(0, this.safeNumber(data.elapsed, 0))

    this.trust = this.safeNumber(data.story.trust, 0)
    this.storyChoices = (Array.isArray(data.story.choices) ? data.story.choices : []).filter(
      (choice): choice is string => typeof choice === 'string',
    )
    this.storySeen = new Set(
      (Array.isArray(data.story.seen) ? data.story.seen : []).filter(
        (key): key is string => typeof key === 'string',
      ),
    )
    this.finalSeen = Boolean(data.story.finalSeen)
    this.finalQueued = false
    this.storyQueue = []
    this.malus = null
    this.targetKey = null
    this.storyTimer = 0

    this.recomputeCharacter(true)
    this.integrity = this.stats.integrite
    this.recomputeProduction()
    this.activeRing = this.computeActiveRing()
    this.recomputeFrontier()
  }

  private safeLevel(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, Math.floor(value))
      : 0
  }

  private safeNumber(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback
  }

  /** Un module importé peut être malformé : on le répare ou on l'écarte. */
  private sanitizeModule(value: unknown): ModuleItem | null {
    if (!value || typeof value !== 'object') return null
    const raw = value as Record<string, unknown>
    if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return null
    if (!MODULE_SLOTS.includes(raw.slot as ModuleSlot)) return null
    if (
      raw.rarity !== 'common' &&
      raw.rarity !== 'rare' &&
      raw.rarity !== 'epic' &&
      raw.rarity !== 'legendary'
    ) {
      return null
    }
    if (!Array.isArray(raw.affixes)) return null

    const affixes: ModuleAffix[] = []
    for (const entry of raw.affixes) {
      if (!entry || typeof entry !== 'object') continue
      const affix = entry as Record<string, unknown>
      if (typeof affix.stat !== 'string' || !(affix.stat in AFFIXES)) continue
      if (typeof affix.value !== 'number' || !Number.isFinite(affix.value)) continue
      affixes.push({ stat: affix.stat as AffixStat, value: affix.value })
    }

    return {
      id: raw.id,
      name: raw.name,
      slot: raw.slot as ModuleSlot,
      rarity: raw.rarity as Rarity,
      level: this.safeNumber(raw.level, 1),
      affixes,
      special: isModuleSpecial(raw.special) ? raw.special : null,
      power: this.safeNumber(raw.power, 0),
    }
  }

  /** Gains hors-ligne : plafonnés à 8 h, sans combat ni événement. */
  private applyOfflineGains(savedAt: number): void {
    const realSeconds = Math.max(0, (Date.now() - savedAt) / 1000)
    if (realSeconds < 60) return
    const seconds = Math.min(SaveSystem.OFFLINE_CAP_SECONDS, realSeconds)
    const efficiency = Math.min(0.6, 0.35 + this.rootBonuses.offlinePct / 100)
    const gain = this.effectivePerSecond.mul(seconds * efficiency)
    if (gain.gt(0)) {
      this.telemetry = this.telemetry.add(gain)
      this.lifetimeTelemetry = this.lifetimeTelemetry.add(gain)
    }
    this.reconnect = {
      seconds,
      realSeconds,
      capped: realSeconds > SaveSystem.OFFLINE_CAP_SECONDS,
      gain,
      efficiency,
    }
  }

  private toSaveData(): SaveSystem.SaveData {
    const revealed: string[] = []
    const ice: SaveSystem.SaveGrid['ice'] = {}
    for (const tile of this.grid.list()) {
      if (tile.revealed) revealed.push(tile.key)
      if (tile.ice) ice[tile.key] = { ...tile.ice }
    }

    return {
      telemetry: this.telemetry,
      lifetimeTelemetry: this.lifetimeTelemetry,
      levels: { ...this.levels },
      character: {
        level: this.level,
        xp: this.xp,
        equipment: this.equipment,
        inventory: this.inventory,
      },
      talents: { ...this.talentRanks },
      talentResets: this.talentResets,
      skills: { cooldowns: { ...this.skillCooldowns } },
      grid: {
        seed: this.grid.seed,
        radius: this.grid.radius,
        revealed,
        ice,
        cacheClaimed: [...this.cacheClaimed],
      },
      killedKinds: [...this.killedKinds],
      activeRing: this.activeRing,
      kills: this.kills,
      moduleSerial: this.moduleSerial,
      pulsesSent: this.pulsesSent,
      elapsed: this.elapsed,
      story: {
        trust: this.trust,
        choices: [...this.storyChoices],
        seen: [...this.storySeen],
        finalSeen: this.finalSeen,
      },
      prestige: {
        rootKeys: this.prestigeState.rootKeys,
        tier: this.prestigeState.tier,
        upgrades: { ...this.prestigeState.upgrades },
        runs: this.prestigeState.runs,
        bestRing: this.records.bestRing,
        bestLevel: this.records.bestLevel,
      },
    }
  }

  start(): void {
    if (this.timer === null) {
      this.lastFrame = now()
      this.timer = setInterval(() => this.frame(), TICK_MS)
    }
    if (this.saveTimer === null) {
      this.saveTimer = setInterval(() => this.saveNow(), 10_000)
    }
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer)
      this.timer = null
    }
    if (this.saveTimer !== null) {
      clearInterval(this.saveTimer)
      this.saveTimer = null
    }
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
    // Un encart d'histoire ou une cache ouverte met la simulation en pause.
    if (this.storyQueue.length > 0 || this.cacheQueue.length > 0) return

    this.elapsed += delta
    const gain = this.effectivePerSecond.mul(delta)
    this.telemetry = this.telemetry.add(gain)
    this.lifetimeTelemetry = this.lifetimeTelemetry.add(gain)

    if (this.malus) {
      this.malus.remaining = Math.max(0, this.malus.remaining - delta)
      if (this.malus.remaining === 0) this.malus = null
    }

    if (this.manualTimer > 0) {
      this.manualTimer = Math.max(0, this.manualTimer - delta)
    }
    if (this.probeTimer > 0) {
      this.probeTimer = Math.max(0, this.probeTimer - delta)
    }
    if (this.skillLock > 0) {
      this.skillLock = Math.max(0, this.skillLock - delta)
    }
    if (this.jamTimer > 0) {
      this.jamTimer = Math.max(0, this.jamTimer - delta)
    }
    if (this.deepScanTimer > 0) {
      this.deepScanTimer = Math.max(0, this.deepScanTimer - delta)
    }
    for (const id of ['overcharge', 'jam', 'deepscan'] as const) {
      if (this.skillCooldowns[id] > 0) {
        this.skillCooldowns[id] = Math.max(0, this.skillCooldowns[id] - delta)
      }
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

    this.storyTimer += delta
    if (this.storyTimer >= STORY_EVENT_INTERVAL) {
      this.storyTimer = 0
      this.maybeTriggerStoryEvent()
    }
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
      live.ice.alertSeconds / Math.max(0.2, this.stats.alertSlow),
    )
    // BROUILLAGE : l'alerte est figée, la riposte n'arrive pas.
    if (this.jamTimer <= 0) {
      this.enemyTimer += delta / seconds
      if (this.enemyTimer >= 1) {
        this.enemyTimer -= 1
        this.applyEnemyHit(live)
      }
    }
    this.tickIceTraits(live, delta)
  }

  private applyPlayerHit(tile: HexTile, multiplier: number, source: 'auto' | 'probe'): void {
    const ice = tile.ice
    if (!ice || ice.hp <= 0) return

    const variance = 0.9 + this.combatRng() * 0.2
    let crit = this.combatRng() < this.stats.critPct
    if (this.surgeArmed) {
      this.surgeArmed = false
      crit = true
      multiplier *= OVERCHARGE_MULTIPLIER * (1 + this.talentBonuses.surgePowerPct / 100)
      this.pushLog('SURCHARGE ▸ IMPACT CHARGÉ · CRITIQUE GARANTI', 'level')
    }
    let scaled =
      this.stats.puissance * variance * (crit ? this.stats.critMult : 1) * multiplier
    if (source === 'probe') scaled *= 1 + this.talentBonuses.probeDamagePct / 100
    if (ice.boss) scaled *= 1 + this.talentBonuses.bossDamagePct / 100
    if (this.talentBonuses.mimeticPct > 0 && this.killedKinds.has(ice.kind)) {
      scaled *= 1 + this.talentBonuses.mimeticPct / 100
    }
    const amount = Math.max(1, Math.round(scaled))

    ice.hp = Math.max(0, ice.hp - amount)
    if (ice.boss && ice.phase === 1 && ice.hp > 0 && ice.hp <= ice.maxHp * 0.5) {
      ice.phase = 2
      ice.damage = Math.round(ice.damage * 1.5)
      ice.alertSeconds *= 0.75
      this.enemyTimer = 0
      this.pushLog('NOYAU ▸ PHASE 2 · RIPOSTE ACCÉLÉRÉE', 'enemy')
    }
    this.hitSerial += 1
    this.lastHit = { serial: this.hitSerial, key: tile.key, amount, crit, source }
    const label = source === 'probe' ? 'SONDE' : 'TIR'
    this.pushLog(`${label}${crit ? ' CRITIQUE' : ''} ▸ −${amount}`, 'player')

    if (ice.hp <= 0) this.destroyIce(tile)
  }

  private applyEnemyHit(tile: HexTile): void {
    const ice = tile.ice
    if (!ice || ice.hp <= 0) return

    if (this.combatRng() < this.talentBonuses.dodgePct) {
      this.pushLog(`ESQUIVE ▸ ${ice.name}`, 'player')
      return
    }

    const reduction = Math.max(0.2, 1 - this.talentBonuses.enemyDamagePct / 100)
    const amount = Math.max(
      1,
      Math.round(ice.damage * (0.9 + this.combatRng() * 0.2) * reduction),
    )
    this.integrity = Math.max(0, this.integrity - amount)
    this.regenDelay = REGEN_DELAY
    this.hitSerial += 1
    this.lastHit = { serial: this.hitSerial, key: tile.key, amount, crit: false, source: 'enemy' }
    this.pushLog(`RIPOSTE ▸ ${ice.name} ▸ −${amount} INT`, 'enemy')

    if (ice.kind === 'verrouilleur' && ice.abilityTimer <= 0) {
      ice.abilityTimer = VERROU_INTERVAL
      this.skillLock = Math.max(this.skillLock, SKILL_LOCK_SECONDS)
      this.pushLog(
        `VERROU ▸ ${ice.name} BLOQUE VOS COMPÉTENCES ${SKILL_LOCK_SECONDS} s`,
        'enemy',
      )
    }
    if (ice.boss && ice.phase >= 2) {
      this.skillLock = Math.max(this.skillLock, 2.2)
      this.pushLog('CONTRE-MESURES ▸ COMPÉTENCES VERROUILLÉES 2 s', 'enemy')
    }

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
      luckPct:
        this.talentBonuses.lootLuckPct +
        this.rootBonuses.lootLuckPct +
        this.tierEffects.lootPct,
    })
    this.receiveModule(module)
    this.killedKinds.add(ice.kind)
    this.applyKillSpecials()

    this.recomputeCharacter(true)
    this.gainXp(ice.xp)
    this.recomputeProduction()
    // L'anneau peut se terminer sur cette destruction : on recale le front
    // APRÈS le changement d'anneau, sinon la sonde n'a plus aucune cible.
    this.updateActiveRing()
    if (ice.boss && tile.ring >= MAX_RING) this.queueFinalScene()
    this.recomputeFrontier()
    this.emit()
  }

  private gainXp(amount: number): void {
    this.xp +=
      amount * (1 + (this.talentBonuses.xpPct + this.rootBonuses.xpPct) / 100)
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
    this.pushLog(`NIVEAU ${this.level} ATTEINT ▸ +1 POINT DE TALENT`, 'level')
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
    this.queueCaches(result.revealed)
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
    const previous = this.activeRing
    if (next === previous) return
    this.activeRing = next
    this.ringClearSerial += 1
    this.lastRingClear = { serial: this.ringClearSerial, ring: next }
    // Filet de sécurité : le front dépend toujours de l'anneau actif.
    this.recomputeFrontier()
    for (let ring = Math.max(1, previous); ring < next && ring <= MAX_RING; ring++) {
      this.queueEchoScene(ring)
    }
    if (next > MAX_RING) this.queueFinalScene()
  }

  private refreshDerived(): void {
    this.pulseInterval = autoPulseInterval(this.levels.frequency)
    this.multiplier = productionMultiplier(this.levels.bandwidth)
      .mul(1 + this.stats.telemetryPct / 100)
      .mul(1 + this.rootBonuses.nodeYieldPct / 100)
      .mul(this.tierEffects.yield)
  }

  private recomputeCharacter(heal = false): void {
    const previousMax = this.stats.integrite
    const next = computeCharacter(this.level, this.equipment, this.talentBonuses, {
      puissancePct: this.rootBonuses.powerPct,
      cadencePct: this.rootBonuses.cadencePct,
      integrityPct: this.rootBonuses.integrityPct,
    })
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
    this.clusterCounts.clear()
    let total = new Decimal(0)
    let nodes = 0

    for (const tile of this.grid.list()) {
      if (!tile.revealed || !tile.kind) continue
      if (tile.ice && tile.ice.hp > 0) continue

      // Bonus de grappe : chaque voisin révélé du même type produit plus.
      let cluster = 0
      if (tile.kind !== 'cache') {
        for (const neighbor of this.grid.neighborsOf(tile)) {
          if (!neighbor.revealed || neighbor.kind !== tile.kind) continue
          if (neighbor.ice && neighbor.ice.hp > 0) continue
          cluster++
        }
        cluster = Math.min(CLUSTER_MAX_NEIGHBORS, cluster)
      }
      this.clusterCounts.set(tile.key, cluster)

      const production = nodeProduction(tile.kind, tile.ring)
        .mul(this.multiplier)
        .mul(1 + CLUSTER_BONUS_PER_NEIGHBOR * cluster)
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
      phase: ice.phase,
    }
  }

  /** Chances cumulées des effets spéciaux portés par l'équipement. */
  private get specialChances(): Record<ModuleSpecial, number> {
    const chances: Record<ModuleSpecial, number> = { leech: 0, recharge: 0, freescan: 0 }
    for (const slot of MODULE_SLOTS) {
      const item = this.equipment[slot]
      if (!item || !item.special) continue
      const definition = MODULE_SPECIALS[item.special]
      chances[item.special] += item.rarity === 'legendary'
        ? definition.legendaryChance
        : definition.epicChance
    }
    return chances
  }

  /** Effets spéciaux déclenchés à la destruction d'un ICE. */
  private applyKillSpecials(): void {
    const chances = this.specialChances

    if (chances.leech > 0 && this.combatRng() < chances.leech) {
      const heal = Math.max(1, Math.round(this.stats.integrite * 0.1))
      this.integrity = Math.min(this.stats.integrite, this.integrity + heal)
      this.pushLog(`SIPHON ▸ +${heal} INT`, 'loot')
    }

    if (chances.recharge > 0 && this.combatRng() < chances.recharge) {
      let ready: SkillId | null = null
      for (const id of ['overcharge', 'jam', 'deepscan'] as const) {
        if (this.skillCooldowns[id] <= 0) continue
        if (!ready || this.skillCooldowns[id] > this.skillCooldowns[ready]) ready = id
      }
      if (ready) {
        this.skillCooldowns[ready] = 0
        this.pushLog(`RELANCE ▸ ${SKILLS[ready].name.toUpperCase()} PRÊTE`, 'loot')
      }
    }
  }

  /** Mécaniques propres à l'ICE ciblé, évaluées à chaque tick de combat. */
  private tickIceTraits(tile: HexTile, delta: number): void {
    const ice = tile.ice
    if (!ice || ice.hp <= 0) return

    // Réparation périodique : finir vite évite les pulsations de soin.
    if (ice.kind === 'regenerateur' && !ice.boss) {
      ice.regenIdle += delta
      if (ice.regenIdle >= REGEN_INTERVAL_SECONDS && ice.hp < ice.maxHp) {
        ice.regenIdle = 0
        const heal = Math.max(1, Math.round(ice.maxHp * REGEN_FRACTION))
        ice.hp = Math.min(ice.maxHp, ice.hp + heal)
        this.pushLog(`RÉGÉNÉRATION ▸ ${ice.name} +${heal} PV`, 'enemy')
      }
    }

    if (ice.kind === 'essaimeur' || ice.kind === 'verrouilleur') {
      ice.abilityTimer = Math.max(0, ice.abilityTimer - delta)
      if (ice.kind === 'essaimeur' && ice.abilityTimer <= 0) {
        ice.abilityTimer = SPAWN_INTERVAL
        this.summonReinforcement(tile, ice)
      }
    }
  }

  /** Invocation d'un petit ICE de renfort sur un hex adjacent dégagé. */
  private summonReinforcement(tile: HexTile, ice: IceState): void {
    const reinforcements = this.grid
      .list()
      .filter((entry) => entry.ice && entry.ice.hp > 0 && entry.ice.code.startsWith('RNF-'))
      .length
    const candidates = this.grid
      .neighborsOf(tile)
      .filter(
        (neighbor) =>
          neighbor.revealed &&
          neighbor.kind !== null &&
          (!neighbor.ice || neighbor.ice.hp <= 0),
      )

    if (candidates.length === 0 || reinforcements >= 2) {
      this.pushLog(`ESSAIM ▸ ${ice.name} N’A PLUS DE PLACE`, 'enemy')
      return
    }

    const target = candidates[Math.floor(this.combatRng() * candidates.length)]
    if (!target) return

    this.reinforcementSerial += 1
    const spawn = createIceState(
      Math.max(1, tile.ring),
      'sentinelle',
      false,
      0,
      MAX_RING,
      this.prestigeState.tier,
    )
    spawn.name = 'Renfort'
    spawn.code = `RNF-${String(tile.ring).padStart(2, '0')}${String(
      this.reinforcementSerial,
    ).padStart(2, '0')}`
    spawn.hp = Math.max(1, Math.round(spawn.hp * 0.35))
    spawn.maxHp = spawn.hp
    spawn.damage = Math.max(1, Math.round(spawn.damage * 0.5))
    spawn.xp = Math.round(spawn.xp * 0.35)
    spawn.level = Math.max(1, tile.ring)
    target.ice = spawn
    this.recomputeProduction()
    this.pushLog(`ESSAIM ▸ ${ice.name} INVOQUE UN RENFORT SUR ${target.key}`, 'enemy')
  }

  private get cacheView(): CacheView | null {
    const pending = this.cacheQueue[0]
    if (!pending) return null
    const tile = this.grid.get(pending.key)
    return { key: pending.key, ring: tile?.ring ?? 0, serial: pending.serial }
  }

  /** Met en file les caches fraîchement révélées, sans doublon. */
  private queueCaches(keys: readonly string[]): void {
    for (const key of keys) {
      const tile = this.grid.get(key)
      if (!tile || tile.kind !== 'cache' || this.cacheClaimed.has(key)) continue
      if (this.cacheQueue.some((entry) => entry.key === key)) continue
      this.cacheSerial += 1
      this.cacheQueue.push({ key, serial: this.cacheSerial })
      this.pushLog('CACHE DE DONNÉES ▸ COFFRE DÉTECTÉ', 'loot')
    }
  }

  private queueRevealedCaches(): void {
    const keys: string[] = []
    for (const tile of this.grid.list()) {
      if (tile.revealed) keys.push(tile.key)
    }
    this.queueCaches(keys)
  }

  private skillCost(id: SkillId): Decimal {
    const ring = Math.max(1, Math.min(MAX_RING, this.activeRing))
    const discount =
      id === 'deepscan'
        ? Math.max(
            0.25,
            1 -
              (this.talentBonuses.deepScanCostPct + this.rootBonuses.scanCostPct) / 100,
          )
        : 1
    return new Decimal(SKILLS[id].costBase).mul(ringYieldMultiplier(ring)).mul(discount)
  }

  private skillIntegrityCost(id: SkillId): number {
    const fraction = Math.max(
      0.04,
      SKILLS[id].costBase * (1 - this.talentBonuses.jamIntegrityCostPct / 100),
    )
    return Math.max(1, Math.round(this.stats.integrite * fraction))
  }

  private skillCooldown(id: SkillId): number {
    return (
      SKILLS[id].cooldown * Math.max(0.55, 1 - this.talentBonuses.skillCooldownPct / 100)
    )
  }

  private skillView(id: SkillId): SkillView {
    const definition = SKILLS[id]
    const unlocked = this.level >= definition.unlockLevel
    const remaining = this.skillCooldowns[id]
    const costLabel =
      definition.costKind === 'telemetry'
        ? `${formatDecimal(this.skillCost(id))} T`
        : `${this.skillIntegrityCost(id)} INT`
    const affordable =
      definition.costKind === 'telemetry'
        ? this.telemetry.gte(this.skillCost(id))
        : this.integrity > this.skillIntegrityCost(id) + 1
    const blockedBy: SkillBlockedBy = !unlocked
      ? 'level'
      : this.skillLock > 0
        ? 'lock'
        : remaining > 0
          ? 'cooldown'
          : !affordable
            ? 'cost'
            : null
    const active =
      id === 'overcharge'
        ? this.surgeArmed
        : id === 'jam'
          ? this.jamTimer > 0
          : this.deepScanTimer > 0
    const activeRemaining =
      id === 'jam'
        ? this.jamTimer
        : id === 'deepscan'
          ? this.deepScanTimer
          : this.surgeArmed
            ? 1
            : 0

    return {
      id,
      name: definition.name,
      code: definition.code,
      icon: definition.icon,
      hotkey: definition.hotkey,
      unlocked,
      unlockLevel: definition.unlockLevel,
      duration: this.skillCooldown(id),
      remaining,
      active,
      activeRemaining,
      ready: blockedBy === null,
      blockedBy,
      costLabel,
      affordable,
      detail: definition.detail,
    }
  }

  private deepScan(): void {
    const count = DEEP_SCAN_HEXES + this.talentBonuses.deepScanBonus
    const result = autoPulse(this.grid, this.activeRing, count, this.rng, this.pulsesSent + 1)
    this.deepScanTimer = DEEP_SCAN_SECONDS
    if (result.revealed.length === 0) {
      this.pushLog('SCAN PROFOND ▸ FRONT DÉJÀ CARTOGRAPHIÉ', 'system')
      return
    }
    this.registerPulse(result)
    this.pushLog(
      `SCAN PROFOND ▸ ${result.revealed.length} HEX · TYPES EXPOSÉS`,
      'player',
    )
  }

  private safeCooldown(value: unknown): number {
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, Math.min(120, value))
      : 0
  }

  private emit(): void {
    const snapshot = this.snapshot
    for (const listener of this.listeners) listener(snapshot)
  }
}

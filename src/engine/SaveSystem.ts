import Decimal from 'break_eternity.js'
import type { Equipment } from '../data/character'
import type { IceKind, IceState } from '../data/enemies'
import { isModuleSpecial, type ModuleItem } from '../data/modules'
import type { RootUpgradeRanks } from '../data/prestige'
import type { TalentRanks } from '../data/talents'

/**
 * Sauvegarde locale versionnée.
 * - Les Decimal de break_eternity sont encodés avec un marqueur `$dec`.
 * - Une version inconnue ou un JSON illisible est conservé en clé de secours
 *   avant de repartir de zéro, pour ne jamais perdre les données du joueur.
 * - Les sauvegardes v1 (prestige / hors-ligne) sont migrées à la lecture :
 *   compétences, caches réclamées, effets spéciaux de modules et champs de
 *   comportement des ICE sont complétés avec leurs valeurs par défaut.
 */

export const SAVE_VERSION = 2
export const SAVE_KEY = 'breach-radar:save:v2'
/** Clés des versions précédentes, encore lues (puis migrées) une fois. */
export const LEGACY_SAVE_KEYS: readonly string[] = ['breach-radar:save:v1']
export const BACKUP_KEY = 'breach-radar:save:backup'
/** Plafond des gains hors-ligne : 8 heures. */
export const OFFLINE_CAP_SECONDS = 8 * 60 * 60

const DECIMAL_KEY = '$dec'
const ALL_SAVE_KEYS = [SAVE_KEY, ...LEGACY_SAVE_KEYS]

export interface SaveGrid {
  seed: number
  radius: number
  revealed: string[]
  /** Tous les ICE (vivants et morts), pour conserver les anneaux terminés. */
  ice: Record<string, IceState>
  /** Caches de données déjà ouvertes. */
  cacheClaimed: string[]
}

export interface SaveCharacter {
  level: number
  xp: number
  equipment: Equipment
  inventory: ModuleItem[]
}

export interface SaveSkills {
  /** Recharges restantes, en secondes, par compétence. */
  cooldowns: Record<string, number>
}

export interface SaveStory {
  trust: number
  choices: string[]
  seen: string[]
  finalSeen: boolean
}

export interface SavePrestige {
  rootKeys: number
  tier: number
  upgrades: RootUpgradeRanks
  runs: number
  bestRing: number
  bestLevel: number
}

export interface SaveData {
  telemetry: Decimal
  lifetimeTelemetry: Decimal
  levels: Record<string, number>
  character: SaveCharacter
  skills: SaveSkills
  talents: TalentRanks
  talentResets: number
  grid: SaveGrid
  killedKinds: IceKind[]
  activeRing: number
  kills: number
  moduleSerial: number
  pulsesSent: number
  elapsed: number
  story: SaveStory
  prestige: SavePrestige
}

export interface StoredSave {
  version: number
  savedAt: number
  data: SaveData
}

export type LoadResult =
  | { status: 'restored'; save: StoredSave }
  | { status: 'fresh' }
  | { status: 'corrupt'; reason: string; backedUp: boolean }

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

/** Convertit récursivement les Decimal en `{ $dec: "…" }`. */
export function encodeValue(value: unknown): unknown {
  if (value instanceof Decimal) return { [DECIMAL_KEY]: value.toString() }
  if (Array.isArray(value)) return value.map(encodeValue)
  if (value && typeof value === 'object') {
    const encoded: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value)) encoded[key] = encodeValue(entry)
    return encoded
  }
  return value
}

/** Inverse de `encodeValue` : tout `{ $dec }` redevient un Decimal. */
export function decodeValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decodeValue)
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    if (entries.length === 1 && entries[0]?.[0] === DECIMAL_KEY) {
      const raw = entries[0][1]
      if (typeof raw === 'string') return new Decimal(raw)
    }
    const decoded: Record<string, unknown> = {}
    for (const [key, entry] of entries) decoded[key] = decodeValue(entry)
    return decoded
  }
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/** Complète un module v1 avec son effet spécial (aucun à l'époque). */
function migrateModule(value: unknown): void {
  if (!isRecord(value)) return
  if (!isModuleSpecial(value.special)) value.special = null
}

function migrateModules(container: unknown): void {
  if (!isRecord(container)) return
  migrateModule(container.processor)
  migrateModule(container.antenna)
  migrateModule(container.firewall)
}

/** v1 → v2 : compétences, caches, spécials de modules, champs d'ICE. */
function migrateData(data: Record<string, unknown>, fromVersion: number): void {
  if (fromVersion < 2) {
    if (!isRecord(data.skills)) data.skills = { cooldowns: {} }
    const character = data.character
    if (isRecord(character)) {
      migrateModules(character.equipment)
      if (Array.isArray(character.inventory)) {
        for (const item of character.inventory) migrateModule(item)
      }
    }
    const grid = data.grid
    if (isRecord(grid)) {
      if (!Array.isArray(grid.cacheClaimed)) grid.cacheClaimed = []
      if (isRecord(grid.ice)) {
        for (const ice of Object.values(grid.ice)) {
          if (!isRecord(ice)) continue
          if (typeof ice.phase !== 'number') ice.phase = 1
          if (typeof ice.regenIdle !== 'number') ice.regenIdle = 0
          if (typeof ice.abilityTimer !== 'number') ice.abilityTimer = 0
        }
      }
    }
  }

  // Filet de sécurité pour toute sauvegarde v2 écrite à la main.
  if (!isRecord(data.skills)) data.skills = { cooldowns: {} }
  const grid = data.grid
  if (isRecord(grid) && !Array.isArray(grid.cacheClaimed)) grid.cacheClaimed = []
}

/** Validation structurelle minimale : mieux vaut refuser que planter. */
function isSaveData(value: unknown): value is SaveData {
  if (!isRecord(value)) return false
  if (!(value.telemetry instanceof Decimal)) return false
  if (!(value.lifetimeTelemetry instanceof Decimal)) return false
  if (!isRecord(value.levels)) return false
  if (!isRecord(value.character)) return false
  if (!isRecord(value.character.equipment)) return false
  if (!Array.isArray(value.character.inventory)) return false
  if (!isRecord(value.skills)) return false
  if (!isRecord(value.talents)) return false
  if (!isRecord(value.grid)) return false
  if (typeof value.grid.seed !== 'number') return false
  if (typeof value.grid.radius !== 'number') return false
  if (!Array.isArray(value.grid.revealed)) return false
  if (!isRecord(value.grid.ice)) return false
  if (!Array.isArray(value.grid.cacheClaimed)) return false
  if (!isRecord(value.story)) return false
  if (!isRecord(value.prestige)) return false
  if (typeof value.prestige.rootKeys !== 'number') return false
  if (typeof value.prestige.tier !== 'number') return false
  return true
}

export function backupCorrupt(raw: string): boolean {
  const store = storage()
  if (!store) return false
  try {
    store.setItem(BACKUP_KEY, raw)
    return true
  } catch {
    return false
  }
}

export function hasBackup(): boolean {
  try {
    return Boolean(storage()?.getItem(BACKUP_KEY))
  } catch {
    return false
  }
}

export function parseSaveText(raw: string): LoadResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    const backedUp = backupCorrupt(raw)
    return { status: 'corrupt', reason: 'json illisible', backedUp }
  }

  if (!isRecord(parsed) || typeof parsed.version !== 'number') {
    const backedUp = backupCorrupt(raw)
    return { status: 'corrupt', reason: 'structure inconnue', backedUp }
  }

  if (parsed.version < 1) {
    const backedUp = backupCorrupt(raw)
    return { status: 'corrupt', reason: `version ${parsed.version} inconnue`, backedUp }
  }

  if (parsed.version > SAVE_VERSION) {
    const backedUp = backupCorrupt(raw)
    return {
      status: 'corrupt',
      reason: `version ${parsed.version} plus récente que le moteur`,
      backedUp,
    }
  }

  const decoded = decodeValue(parsed.data)
  if (!isRecord(decoded)) {
    const backedUp = backupCorrupt(raw)
    return { status: 'corrupt', reason: 'données incomplètes', backedUp }
  }
  migrateData(decoded, parsed.version)

  if (!isSaveData(decoded)) {
    const backedUp = backupCorrupt(raw)
    return { status: 'corrupt', reason: 'données incomplètes', backedUp }
  }

  return {
    status: 'restored',
    save: {
      version: SAVE_VERSION,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      data: decoded,
    },
  }
}

export function readSave(): LoadResult {
  const store = storage()
  if (!store) return { status: 'fresh' }

  for (const key of ALL_SAVE_KEYS) {
    let raw: string | null = null
    try {
      raw = store.getItem(key)
    } catch {
      return { status: 'fresh' }
    }
    if (!raw) continue
    const result = parseSaveText(raw)
    if (result.status === 'restored') {
      // Une sauvegarde migrée est réécrite au format courant dès maintenant.
      if (key !== SAVE_KEY) writeSave(result.save.data, result.save.savedAt)
      return result
    }
    return result
  }
  return { status: 'fresh' }
}

export function writeSave(data: SaveData, savedAt = Date.now()): boolean {
  const store = storage()
  if (!store) return false
  try {
    store.setItem(
      SAVE_KEY,
      JSON.stringify({ version: SAVE_VERSION, savedAt, data: encodeValue(data) }),
    )
    return true
  } catch {
    return false
  }
}

export function exportText(data: SaveData, savedAt = Date.now()): string {
  return JSON.stringify({ version: SAVE_VERSION, savedAt, data: encodeValue(data) })
}

export function deleteStoredSave(): void {
  for (const key of ALL_SAVE_KEYS) {
    try {
      storage()?.removeItem(key)
    } catch {
      // Stockage indisponible : rien à supprimer.
    }
  }
}

export function clearBackup(): void {
  try {
    storage()?.removeItem(BACKUP_KEY)
  } catch {
    // Stockage indisponible : rien à supprimer.
  }
}

import { create } from 'zustand'
import { GameEngine, type EngineSnapshot } from '../engine/GameEngine'
import type { UpgradeId } from '../data/upgrades'
import type { TalentId } from '../data/talents'
import type { RootUpgradeId } from '../data/prestige'
import type { SkillId } from '../data/skills'
import type { CacheRewardId } from '../data/nodes'

interface GameStoreState {
  snapshot: EngineSnapshot
  scanTile: (key: string) => boolean
  buyUpgrade: (id: UpgradeId) => boolean
  probeIce: (key: string) => boolean
  useSkill: (id: SkillId) => boolean
  resolveCache: (reward: CacheRewardId) => boolean
  equipModule: (id: string) => boolean
  scrapModule: (id: string) => boolean
  buyTalent: (id: TalentId) => boolean
  resetTalents: () => boolean
  resolveStoryChoice: (id: string) => boolean
  dismissStory: () => boolean
  buyRootUpgrade: (id: RootUpgradeId) => boolean
  reboot: () => boolean
  saveNow: () => boolean
  exportSave: () => string
  importSave: (text: string) => boolean
  deleteSave: () => boolean
  dismissReconnect: () => void
  acknowledgeSaveStatus: () => void
}

/** Instance unique du moteur, créée hors de React. */
const engine = new GameEngine()
engine.start()

/**
 * Pont React ↔ moteur : le moteur pousse ses snapshots, React ne fait que lire.
 * Aucun calcul de simulation ne vit dans ce fichier.
 */
export const useGameStore = create<GameStoreState>()(() => ({
  snapshot: engine.snapshot,
  scanTile: (key: string) => engine.scanTile(key),
  buyUpgrade: (id: UpgradeId) => engine.buyUpgrade(id),
  probeIce: (key: string) => engine.probeIce(key),
  useSkill: (id: SkillId) => engine.useSkill(id),
  resolveCache: (reward: CacheRewardId) => engine.resolveCache(reward),
  equipModule: (id: string) => engine.equipModule(id),
  scrapModule: (id: string) => engine.scrapModule(id),
  buyTalent: (id: TalentId) => engine.buyTalent(id),
  resetTalents: () => engine.resetTalents(),
  resolveStoryChoice: (id: string) => engine.resolveStoryChoice(id),
  dismissStory: () => engine.dismissStory(),
  buyRootUpgrade: (id: RootUpgradeId) => engine.buyRootUpgrade(id),
  reboot: () => engine.reboot(),
  saveNow: () => engine.saveNow(),
  exportSave: () => engine.exportSave(),
  importSave: (text: string) => engine.importSave(text),
  deleteSave: () => engine.deleteSave(),
  dismissReconnect: () => engine.dismissReconnect(),
  acknowledgeSaveStatus: () => engine.acknowledgeSaveStatus(),
}))

const unsubscribe = engine.subscribe((snapshot) => {
  useGameStore.setState({ snapshot })
})

// Fermeture de page : une dernière écriture, sans attendre le cycle de 10 s.
if (typeof window !== 'undefined') {
  const flush = () => {
    engine.saveNow()
  }
  window.addEventListener('pagehide', flush)
  window.addEventListener('beforeunload', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    engine.saveNow()
    unsubscribe()
    engine.stop()
  })
}

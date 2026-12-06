import { create } from 'zustand'
import { GameEngine, type EngineSnapshot } from '../engine/GameEngine'
import type { UpgradeId } from '../data/upgrades'

interface GameStoreState {
  snapshot: EngineSnapshot
  scanTile: (key: string) => boolean
  buyUpgrade: (id: UpgradeId) => boolean
  probeIce: (key: string) => boolean
  equipModule: (id: string) => boolean
  scrapModule: (id: string) => boolean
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
  equipModule: (id: string) => engine.equipModule(id),
  scrapModule: (id: string) => engine.scrapModule(id),
}))

const unsubscribe = engine.subscribe((snapshot) => {
  useGameStore.setState({ snapshot })
})

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    unsubscribe()
    engine.stop()
  })
}

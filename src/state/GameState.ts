import type { WorldId } from '../config/worlds.ts'

export interface GameState {
  version: 1
  completedWorlds: WorldId[]
  totalCollected: number
  cosmetics: { wings: boolean; crown: boolean }
  equipped: { wings: boolean; crown: boolean }
  audio: { muted: boolean }
  parent: {
    pinSalt: string
    pinHash: string
    timerMinutes: number
    increasingSpeed: boolean
  }
}

export const DEFAULT_GAME_STATE: GameState = {
  version: 1,
  completedWorlds: [],
  totalCollected: 0,
  cosmetics: { wings: false, crown: false },
  equipped: { wings: false, crown: false },
  audio: { muted: false },
  parent: { pinSalt: '', pinHash: '', timerMinutes: 10, increasingSpeed: false },
}
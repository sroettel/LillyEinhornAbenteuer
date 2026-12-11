import type { TrailStyle } from '../config/trailStyles.ts'
import type { WorldId } from '../config/worlds.ts'

export interface EquippedCosmetics {
  wings: boolean
  crown: boolean
  companion: boolean
  trail: TrailStyle
}

export interface GameState {
  version: 1
  completedWorlds: WorldId[]
  totalCollected: number
  cosmetics: { wings: boolean; crown: boolean }
  equipped: EquippedCosmetics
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
  equipped: { wings: false, crown: false, companion: false, trail: 'rainbow' },
  audio: { muted: false },
  parent: { pinSalt: '', pinHash: '', timerMinutes: 10, increasingSpeed: false },
}
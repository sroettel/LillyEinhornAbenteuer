import type { WorldId } from '../config/worlds.ts'
import type { EquippedCosmetics } from '../state/GameState.ts'

export const GAME_EVENTS = {
  startWorld: 'lillis:start-world',
  progress: 'lillis:progress',
  levelComplete: 'lillis:level-complete',
  gameOver: 'lillis:game-over',
  pickup: 'lillis:pickup',
  touchDirection: 'lillis:touch-direction',
} as const

export interface StartWorldRequest extends EquippedCosmetics {
  worldId: WorldId
  increasingSpeed: boolean
}

export interface TouchDirectionEvent {
  direction: 'up' | 'down' | 'left' | 'right'
  pressed: boolean
}

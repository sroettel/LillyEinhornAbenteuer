import { TRAIL_STYLES } from '../config/trailStyles.ts'
import { WORLDS, type WorldId } from '../config/worlds.ts'
import { DEFAULT_GAME_STATE, type GameState } from './GameState.ts'

const STORAGE_KEY = 'lillis-einhorn-state'
const WORLD_IDS = new Set<WorldId>(WORLDS.map((world) => world.id))

export function loadState(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return structuredClone(DEFAULT_GAME_STATE)
    const value: unknown = JSON.parse(raw)
    if (!isRecord(value)) return structuredClone(DEFAULT_GAME_STATE)
    const completedWorlds = Array.isArray(value.completedWorlds) ? value.completedWorlds.filter(isWorldId) : []
    const cosmetics = isRecord(value.cosmetics) ? value.cosmetics : {}
    const equipped = isRecord(value.equipped) ? value.equipped : {}
    const audio = isRecord(value.audio) ? value.audio : {}
    const parent = isRecord(value.parent) ? value.parent : {}
    const trail = completedWorlds.includes('candy') ? TRAIL_STYLES.find((style) => style.id === equipped.trail) : undefined
    return {
      version: 1,
      completedWorlds: [...new Set(completedWorlds)],
      totalCollected: typeof value.totalCollected === 'number' && value.totalCollected >= 0 ? Math.floor(value.totalCollected) : 0,
      cosmetics: { wings: cosmetics.wings === true, crown: cosmetics.crown === true },
      equipped: {
        wings: cosmetics.wings === true && equipped.wings === true,
        crown: cosmetics.crown === true && equipped.crown === true,
        companion: completedWorlds.includes('starlight') && equipped.companion === true,
        trail: trail?.id ?? DEFAULT_GAME_STATE.equipped.trail,
      },
      audio: { muted: audio.muted === true },
      parent: {
        pinSalt: typeof parent.pinSalt === 'string' ? parent.pinSalt : '',
        pinHash: typeof parent.pinHash === 'string' ? parent.pinHash : '',
        timerMinutes: isTimerMinutes(parent.timerMinutes) ? parent.timerMinutes : 10,
        increasingSpeed: parent.increasingSpeed === true,
      },
    }
  } catch {
    return structuredClone(DEFAULT_GAME_STATE)
  }
}

export function saveState(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Gameplay remains available when storage is blocked.
  }
}

function isWorldId(value: unknown): value is WorldId {
  return typeof value === 'string' && WORLD_IDS.has(value as WorldId)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isTimerMinutes(value: unknown): value is number {
  return typeof value === 'number' && [0, 5, 10, 15, 20].includes(value)
}
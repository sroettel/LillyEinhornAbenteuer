import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_GAME_STATE } from './GameState.ts'
import { getNextWorld, isWorldUnlocked } from '../config/worlds.ts'
import { createPinCredentials, isValidPin, verifyPin } from './ParentPin.ts'
import { loadState } from './SaveStore.ts'
import { clearSessionTimer, getSessionDeadline, isSessionExpired } from './SessionTimer.ts'

class MemoryStorage implements Storage {
  private values = new Map<string, string>()
  get length(): number { return this.values.size }
  clear(): void { this.values.clear() }
  getItem(key: string): string | null { return this.values.get(key) ?? null }
  key(index: number): string | null { return [...this.values.keys()][index] ?? null }
  removeItem(key: string): void { this.values.delete(key) }
  setItem(key: string, value: string): void { this.values.set(key, value) }
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', { value: new MemoryStorage(), configurable: true })
  Object.defineProperty(globalThis, 'sessionStorage', { value: new MemoryStorage(), configurable: true })
})

describe('game state', () => {
  it('falls back safely for damaged data', () => {
    localStorage.setItem('lillis-einhorn-state', '{broken')
    expect(loadState()).toEqual(DEFAULT_GAME_STATE)
  })

  it('migrates an early save and ignores equipped locked cosmetics', () => {
    localStorage.setItem('lillis-einhorn-state', JSON.stringify({ completedWorlds: ['meadow'], totalCollected: 10, equipped: { crown: true } }))
    const state = loadState()
    expect(state.completedWorlds).toEqual(['meadow'])
    expect(state.equipped.crown).toBe(false)
    expect(state.equipped).toMatchObject({ trail: 'rainbow', companion: false })
    expect(state.parent.timerMinutes).toBe(10)
    expect(state.parent.increasingSpeed).toBe(false)
  })

  it('unlocks starlight from an existing save that completed candy land', () => {
    localStorage.setItem('lillis-einhorn-state', JSON.stringify({ version: 1, completedWorlds: ['meadow', 'clouds', 'candy'], totalCollected: 30 }))
    const state = loadState()
    expect(isWorldUnlocked('starlight', state.completedWorlds)).toBe(true)
    expect(state.completedWorlds).not.toContain('starlight')
  })

  it('only loads the new rewards when the associated worlds have been completed', () => {
    const equipped = { trail: 'candy', companion: true }
    localStorage.setItem('lillis-einhorn-state', JSON.stringify({ completedWorlds: ['meadow', 'clouds'], equipped }))
    expect(loadState().equipped).toMatchObject({ trail: 'rainbow', companion: false })

    const completedWorlds = ['meadow', 'clouds', 'candy', 'starlight']
    localStorage.setItem('lillis-einhorn-state', JSON.stringify({ completedWorlds, equipped }))
    expect(loadState().equipped).toMatchObject(equipped)
    localStorage.setItem('lillis-einhorn-state', JSON.stringify({ completedWorlds, equipped: { ...equipped, trail: 'unknown' } }))
    expect(loadState().equipped.trail).toBe('rainbow')
  })
})

describe('parent PIN', () => {
  it('accepts exactly four digits and verifies a stored digest', async () => {
    expect(isValidPin('1234')).toBe(true)
    expect(isValidPin('123')).toBe(false)
    const credentials = await createPinCredentials('4826')
    expect(credentials.pinHash).not.toContain('4826')
    await expect(verifyPin('4826', credentials)).resolves.toBe(true)
    await expect(verifyPin('1111', credentials)).resolves.toBe(false)
  })
})

describe('session timer', () => {
  it('survives reloads and expires at its absolute deadline', () => {
    const deadline = getSessionDeadline(10, 1_000)
    expect(getSessionDeadline(10, 30_000)).toBe(deadline)
    expect(isSessionExpired(deadline, 600_999)).toBe(false)
    expect(isSessionExpired(deadline, 601_000)).toBe(true)
  })

  it('can be disabled and reset', () => {
    getSessionDeadline(10, 1_000)
    expect(getSessionDeadline(0, 2_000)).toBeNull()
    clearSessionTimer()
    expect(getSessionDeadline(5, 2_000)).toBe(302_000)
  })
})

describe('world progression', () => {
  it('unlocks worlds linearly and ends after starlight', () => {
    expect(isWorldUnlocked('meadow', [])).toBe(true)
    expect(isWorldUnlocked('clouds', [])).toBe(false)
    expect(isWorldUnlocked('clouds', ['meadow'])).toBe(true)
    expect(isWorldUnlocked('candy', ['meadow'])).toBe(false)
    expect(isWorldUnlocked('candy', ['meadow', 'clouds'])).toBe(true)
    expect(isWorldUnlocked('starlight', ['meadow', 'clouds'])).toBe(false)
    expect(getNextWorld('meadow')).toBe('clouds')
    expect(getNextWorld('candy')).toBe('starlight')
    expect(getNextWorld('starlight')).toBeNull()
  })
})
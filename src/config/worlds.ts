export type WorldId = 'meadow' | 'clouds' | 'candy'
export type CollectibleKind = 'star' | 'heart' | 'orb'

export interface WorldDefinition {
  id: WorldId
  name: string
  sky: number
  ground: number
  accent: number
  collectible: CollectibleKind
}

export const WORLDS: readonly WorldDefinition[] = [
  { id: 'meadow', name: 'Wiese', sky: 0xaeeaf1, ground: 0x74cf8a, accent: 0xffd45c, collectible: 'star' },
  { id: 'clouds', name: 'Wolken', sky: 0x7ed7e5, ground: 0xeefbff, accent: 0xf48aae, collectible: 'heart' },
  { id: 'candy', name: 'Zuckerland', sky: 0xffd8e6, ground: 0xa9e2cb, accent: 0xf3b43d, collectible: 'orb' },
] as const

export const COLLECTIBLES_PER_LEVEL = 10
export const COLLECTIBLE_KINDS: readonly CollectibleKind[] = ['star', 'heart', 'orb']

export function getWorld(id: WorldId): WorldDefinition {
  return WORLDS.find((world) => world.id === id) ?? WORLDS[0]
}

export function getNextWorld(id: WorldId): WorldId | null {
  const index = WORLDS.findIndex((world) => world.id === id)
  return WORLDS[index + 1]?.id ?? null
}

export function isWorldUnlocked(id: WorldId, completedWorlds: readonly WorldId[]): boolean {
  const index = WORLDS.findIndex((world) => world.id === id)
  return index <= 0 || completedWorlds.includes(WORLDS[index - 1].id)
}
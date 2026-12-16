import Phaser from 'phaser'
import '@fontsource/fredoka/400.css'
import '@fontsource/fredoka/700.css'
import './game.css'
import { createGameConfig } from './game/gameConfig.ts'
import type { PlayScene } from './game/scenes/PlayScene.ts'
import { AppUI } from './ui/AppUI.ts'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="game-shell">
    <div id="game" aria-label="Einhorn-Spiel"></div>
    <div id="game-ui"></div>
  </main>
`

const game = new Phaser.Game(createGameConfig('game'))
const ui = new AppUI(game, document.querySelector<HTMLDivElement>('#game-ui')!)
const resizeObserver = new ResizeObserver(([entry]) => {
  const width = Math.floor(entry.contentRect.width)
  const height = Math.floor(entry.contentRect.height)
  if (game.canvas && width > 0 && height > 0 && (width !== game.scale.width || height !== game.scale.height)) {
    game.scale.resize(width, height)
  }
})
resizeObserver.observe(document.querySelector<HTMLDivElement>('#game')!)
game.events.once(Phaser.Core.Events.DESTROY, () => resizeObserver.disconnect())

if (import.meta.env.MODE === 'test') {
  window.__LILLIS_TEST__ = {
    collect: () => (game.scene.getScene('play') as PlayScene).collectForTest(),
    expireTimer: () => ui.expireTimerForTest(),
    playerAngle: () => (game.scene.getScene('play') as PlayScene).getPlayerAngleForTest(),
    playerPosition: () => (game.scene.getScene('play') as PlayScene).getPlayerPositionForTest(),
    collectiblePosition: () => (game.scene.getScene('play') as PlayScene).getCollectiblePositionForTest(),
    playerSize: () => (game.scene.getScene('play') as PlayScene).getPlayerSizeForTest(),
    playerSpeed: () => (game.scene.getScene('play') as PlayScene).getPlayerSpeedForTest(),
    playerVelocity: () => (game.scene.getScene('play') as PlayScene).getPlayerVelocityForTest(),
    playerVisual: () => (game.scene.getScene('play') as PlayScene).getPlayerVisualForTest(),
  }
}

window.addEventListener('beforeunload', () => {
  ui.destroy()
  game.destroy(true)
})

declare global {
  interface Window {
    __LILLIS_TEST__?: {
      collect: () => boolean
      expireTimer: () => void
      playerAngle: () => number
      playerPosition: () => { x: number; y: number }
      collectiblePosition: () => ReturnType<PlayScene['getCollectiblePositionForTest']>
      playerSize: () => ReturnType<PlayScene['getPlayerSizeForTest']>
      playerSpeed: () => number
      playerVelocity: () => { x: number; y: number }
      playerVisual: () => ReturnType<PlayScene['getPlayerVisualForTest']>
    }
  }
}

import type Phaser from 'phaser'
import { COLLECTIBLES_PER_LEVEL, type WorldId } from '../config/worlds.ts'
import { GAME_EVENTS, type TouchDirectionEvent } from '../game/events.ts'
import { loadState, saveState } from '../state/SaveStore.ts'

export class GameUI {
  private game: Phaser.Game
  private root: HTMLDivElement
  private state = loadState()
  private cleanup: Array<() => void> = []

  constructor(game: Phaser.Game, root: HTMLDivElement) {
    this.game = game
    this.root = root
    this.showWelcome()
    const onProgress = (count: number) => this.updateProgress(count)
    const onComplete = (worldId: WorldId) => this.completeWorld(worldId)
    this.game.events.on(GAME_EVENTS.progress, onProgress)
    this.game.events.on(GAME_EVENTS.levelComplete, onComplete)
    this.cleanup.push(() => this.game.events.off(GAME_EVENTS.progress, onProgress))
    this.cleanup.push(() => this.game.events.off(GAME_EVENTS.levelComplete, onComplete))
  }

  destroy(): void {
    this.cleanup.forEach((dispose) => dispose())
    this.cleanup = []
  }

  private showWelcome(): void {
    this.root.innerHTML = `<section class="welcome" aria-labelledby="game-title"><h1 id="game-title">Lillis Einhorn</h1><button class="play-button" type="button" aria-label="Spiel starten" title="Spiel starten">▶</button></section>`
    this.root.querySelector<HTMLButtonElement>('.play-button')?.addEventListener('click', () => this.startWorld('meadow'))
  }

  private startWorld(worldId: WorldId): void {
    this.root.innerHTML = `<div class="hud" aria-label="Gesammelte Schätze">${Array.from({ length: COLLECTIBLES_PER_LEVEL }, (_, index) => `<span class="progress-dot" data-progress="${index}"></span>`).join('')}</div><nav class="controls" aria-label="Einhorn bewegen">${this.directionButton('up', '↑', 'Nach oben')}${this.directionButton('left', '←', 'Nach links')}${this.directionButton('down', '↓', 'Nach unten')}${this.directionButton('right', '→', 'Nach rechts')}</nav>`
    this.bindDirectionButtons()
    this.game.events.emit(GAME_EVENTS.startWorld, worldId)
  }

  private directionButton(direction: TouchDirectionEvent['direction'], symbol: string, label: string): string {
    return `<button class="control-button" type="button" data-direction="${direction}" aria-label="${label}" title="${label}">${symbol}</button>`
  }

  private bindDirectionButtons(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-direction]').forEach((button) => {
      const direction = button.dataset.direction as TouchDirectionEvent['direction']
      const emit = (pressed: boolean) => {
        button.classList.toggle('is-pressed', pressed)
        this.game.events.emit(GAME_EVENTS.touchDirection, { direction, pressed } satisfies TouchDirectionEvent)
      }
      button.addEventListener('pointerdown', (event) => { button.setPointerCapture(event.pointerId); emit(true) })
      button.addEventListener('pointerup', () => emit(false))
      button.addEventListener('pointercancel', () => emit(false))
      button.addEventListener('lostpointercapture', () => emit(false))
    })
  }

  private updateProgress(count: number): void {
    this.root.querySelectorAll<HTMLElement>('[data-progress]').forEach((dot, index) => dot.classList.toggle('is-filled', index < count))
  }

  private completeWorld(worldId: WorldId): void {
    if (!this.state.completedWorlds.includes(worldId)) this.state.completedWorlds.push(worldId)
    this.state.totalCollected += COLLECTIBLES_PER_LEVEL
    if (worldId === 'meadow') this.state.cosmetics.wings = true
    if (worldId === 'clouds') this.state.cosmetics.crown = true
    saveState(this.state)
    this.root.innerHTML = `<section class="welcome" aria-label="Level geschafft"><h1>Geschafft!</h1><button class="play-button" type="button" aria-label="Zum Menü" title="Zum Menü">⌂</button></section>`
    this.root.querySelector<HTMLButtonElement>('.play-button')?.addEventListener('click', () => {
      this.game.scene.stop('play')
      this.game.scene.start('menu')
      this.showWelcome()
    })
  }
}
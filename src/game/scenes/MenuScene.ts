import Phaser from 'phaser'
import { GAME_EVENTS, type StartWorldRequest } from '../events.ts'

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu')
  }

  create(): void {
    const graphics = this.add.graphics()
    const drawBackground = () => {
      graphics.clear()
      graphics.fillGradientStyle(0xffe2ec, 0xffe2ec, 0xbcebf0, 0xbcebf0)
      graphics.fillRect(0, 0, this.scale.width, this.scale.height)
      graphics.fillStyle(0xffffff, 0.8)
      for (let index = 0; index < 7; index += 1) {
        const x = (this.scale.width / 6) * index
        const y = 80 + (index % 2) * 90
        graphics.fillCircle(x, y, 44)
        graphics.fillCircle(x + 42, y + 8, 34)
      }
    }
    const unicorn = this.add.image(0, 0, 'unicorn').setDisplaySize(190, 189)
    const unicornFloat = this.add.container(0, 0, unicorn)
    const positionUnicorn = () => {
      const isShortViewport = this.scale.height <= 700
      const size = isShortViewport ? 110 : 190
      const y = isShortViewport
        ? this.scale.height - 62
        : this.scale.height - 150
      unicorn.setDisplaySize(size, size)
      unicornFloat.setPosition(this.scale.width / 2, y)
    }
    drawBackground()
    positionUnicorn()
    this.tweens.add({ targets: unicorn, y: -16, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' })

    const onResize = () => {
      drawBackground()
      positionUnicorn()
    }
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)

    const start = (request: StartWorldRequest) => this.scene.start('play', request)
    this.game.events.once(GAME_EVENTS.startWorld, start)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(GAME_EVENTS.startWorld, start)
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize)
    })
  }
}
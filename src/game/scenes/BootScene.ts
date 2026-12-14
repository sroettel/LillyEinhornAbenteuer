import Phaser from 'phaser'
import { UNICORN_FRAME_SIZE, UNICORN_FRAMES, UNICORN_GALLOP_DURATION } from '../unicornFrames.ts'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot')
  }

  preload(): void {
    this.load.spritesheet('unicorn-gallop', `${import.meta.env.BASE_URL}assets/unicorn-gallop.png`, {
      frameWidth: UNICORN_FRAME_SIZE,
      frameHeight: UNICORN_FRAME_SIZE,
    })
    this.load.svg('wings', `${import.meta.env.BASE_URL}assets/unicorn-wings.svg`, { width: 224, height: 200 })
    this.load.svg('crown', `${import.meta.env.BASE_URL}assets/unicorn-crown.svg`, { width: 152, height: 104 })
  }

  create(): void {
    this.anims.create({
      key: 'unicorn-gallop',
      frames: this.anims.generateFrameNumbers('unicorn-gallop', { start: 0, end: UNICORN_FRAMES.length - 1 }),
      duration: UNICORN_GALLOP_DURATION,
      repeat: -1,
    })
    this.createCollectibleTextures()
    this.scene.start('menu')
  }

  private createCollectibleTextures(): void {
    const star = this.make.graphics({ x: 0, y: 0 })
    const points: Phaser.Geom.Point[] = []
    for (let index = 0; index < 10; index += 1) {
      const angle = -Math.PI / 2 + (index * Math.PI) / 5
      const radius = index % 2 === 0 ? 28 : 13
      points.push(new Phaser.Geom.Point(32 + Math.cos(angle) * radius, 32 + Math.sin(angle) * radius))
    }
    star.fillStyle(0xffd45c)
    star.fillPoints(points, true)
    star.lineStyle(4, 0xb77716)
    star.strokePoints(points, true)
    star.generateTexture('star', 64, 64)
    star.clear()
    star.fillStyle(0xd79cff)
    star.fillPoints(points, true)
    star.lineStyle(4, 0x63358b)
    star.strokePoints(points, true)
    star.fillStyle(0x482355)
    star.fillCircle(25, 30, 2.5)
    star.fillCircle(39, 30, 2.5)
    star.lineStyle(2.5, 0x482355)
    star.beginPath()
    star.arc(32, 34, 5, 0, Math.PI)
    star.strokePath()
    star.generateTexture('star-companion', 64, 64)
    star.destroy()

    const heart = this.make.graphics({ x: 0, y: 0 })
    heart.fillStyle(0xf05d92)
    heart.fillCircle(22, 24, 14)
    heart.fillCircle(42, 24, 14)
    heart.fillTriangle(10, 29, 54, 29, 32, 58)
    heart.generateTexture('heart', 64, 64)
    heart.destroy()

    const orb = this.make.graphics({ x: 0, y: 0 })
    orb.fillStyle(0x45bfd0)
    orb.fillCircle(32, 32, 27)
    orb.fillStyle(0xffffff, 0.82)
    orb.fillCircle(23, 22, 8)
    orb.lineStyle(4, 0x237d92)
    orb.strokeCircle(32, 32, 27)
    orb.generateTexture('orb', 64, 64)
    orb.destroy()
  }
}
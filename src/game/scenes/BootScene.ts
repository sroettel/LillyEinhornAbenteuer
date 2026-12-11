import Phaser from 'phaser'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot')
  }

  preload(): void {
    this.load.image('unicorn', `${import.meta.env.BASE_URL}assets/Einhorn.png`)
  }

  create(): void {
    this.createCosmeticTextures()
    this.createCollectibleTextures()
    this.scene.start('menu')
  }

  private createCosmeticTextures(): void {
    const wings = this.make.graphics({ x: 0, y: 0 })
    const upperWing = [
      new Phaser.Geom.Point(102, 70), new Phaser.Geom.Point(82, 52),
      new Phaser.Geom.Point(67, 29), new Phaser.Geom.Point(45, 13),
      new Phaser.Geom.Point(14, 6), new Phaser.Geom.Point(25, 28),
      new Phaser.Geom.Point(40, 48), new Phaser.Geom.Point(63, 65),
      new Phaser.Geom.Point(84, 74),
    ]
    const lowerWing = [
      new Phaser.Geom.Point(102, 72), new Phaser.Geom.Point(78, 60),
      new Phaser.Geom.Point(56, 47), new Phaser.Geom.Point(32, 43),
      new Phaser.Geom.Point(8, 51), new Phaser.Geom.Point(31, 64),
      new Phaser.Geom.Point(55, 76), new Phaser.Geom.Point(80, 83),
    ]
    wings.fillStyle(0xd9c8ff, 1)
    wings.fillPoints(lowerWing, true)
    wings.fillStyle(0xffedf7, 1)
    wings.fillPoints(upperWing, true)
    wings.lineStyle(4, 0x9e4caa, 1)
    wings.strokePoints(lowerWing, true)
    wings.strokePoints(upperWing, true)
    wings.lineStyle(3, 0xf28bb6, 0.9)
    wings.lineBetween(25, 28, 84, 67)
    wings.lineBetween(31, 57, 82, 71)
    wings.generateTexture('wings', 112, 90)
    wings.destroy()

    const crown = this.make.graphics({ x: 0, y: 0 })
    crown.fillStyle(0xffd45c)
    crown.fillPoints([
      new Phaser.Geom.Point(4, 24), new Phaser.Geom.Point(8, 4),
      new Phaser.Geom.Point(19, 16), new Phaser.Geom.Point(30, 2),
      new Phaser.Geom.Point(41, 16), new Phaser.Geom.Point(52, 4),
      new Phaser.Geom.Point(56, 24),
    ], true)
    crown.fillRoundedRect(4, 22, 52, 10, 3)
    crown.lineStyle(3, 0xb77716)
    crown.strokeRoundedRect(4, 22, 52, 10, 3)
    crown.generateTexture('crown', 60, 36)
    crown.destroy()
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
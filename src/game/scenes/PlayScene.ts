import Phaser from 'phaser'
import { TRAIL_STYLES } from '../../config/trailStyles.ts'
import { COLLECTIBLES_PER_LEVEL, COLLECTIBLE_KINDS, getWorld, WORLDS, type CollectibleKind, type WorldId } from '../../config/worlds.ts'
import { GAME_EVENTS, type StartWorldRequest, type TouchDirectionEvent } from '../events.ts'
import { UNICORN_FRAME_SIZE, UNICORN_FRAMES } from '../unicornFrames.ts'

interface TrailPoint { x: number; y: number; startsSegment?: boolean; sparkles?: boolean }

const BASE_MOVE_SPEED = 145
const MOVE_SPEED_PER_WORLD = 15
const TRAIL_COLLISION_DISTANCE = 30
const SAFE_TRAIL_POINTS = 12
const COMPANION_SCALE = 0.72
const UNICORN_VISUAL_SCALE = 1.1
const TABLET_SCREEN_SHORT_SIDE = 768
const IPAD_PRO_SHORT_SIDE = 834

export class PlayScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite
  private wings?: Phaser.GameObjects.Image
  private crown?: Phaser.GameObjects.Image
  private companion?: Phaser.GameObjects.Image
  private collectible?: Phaser.Physics.Arcade.Image
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private background!: Phaser.GameObjects.Graphics
  private trail!: Phaser.GameObjects.Graphics
  private worldId: WorldId = 'meadow'
  private gameplayScale = 1
  private visualScale = 1
  private moveSpeed = BASE_MOVE_SPEED
  private collected = 0
  private trailPoints: TrailPoint[] = []
  private trailStyle: typeof TRAIL_STYLES[number] = TRAIL_STYLES[0]
  private trailPointCount = 0
  private heading = new Phaser.Math.Vector2(1, 0)
  private roundEnded = false
  private startsNewTrailSegment = false

  constructor() { super('play') }

  init(data: Partial<StartWorldRequest>): void {
    this.worldId = data.worldId ?? 'meadow'
    const worldIndex = WORLDS.findIndex((world) => world.id === this.worldId)
    // Use the screen rather than the viewport so rotation and tablet split view do not change the scale.
    const shortSide = Math.min(window.screen.width, window.screen.height)
    const isSmallTouchScreen = shortSide < TABLET_SCREEN_SHORT_SIDE && window.matchMedia('(pointer: coarse)').matches
    this.gameplayScale = isSmallTouchScreen ? shortSide / IPAD_PRO_SHORT_SIDE : 1
    this.visualScale = this.gameplayScale * UNICORN_VISUAL_SCALE
    const speed = data.increasingSpeed ? BASE_MOVE_SPEED + worldIndex * MOVE_SPEED_PER_WORLD : BASE_MOVE_SPEED
    this.moveSpeed = speed * this.gameplayScale
    this.collected = 0
    this.trailPoints = []
    this.trailStyle = TRAIL_STYLES.find((style) => style.id === data.trail) ?? TRAIL_STYLES[0]
    this.trailPointCount = 0
    this.heading.set(1, 0)
    this.roundEnded = false
    this.startsNewTrailSegment = false
    this.wings = data.wings ? this.add.image(0, 0, 'wings').setDepth(3).setDisplaySize(44 * this.visualScale, 39.3 * this.visualScale) : undefined
    this.crown = data.crown ? this.add.image(0, 0, 'crown').setDepth(4).setOrigin(0.5, 47 / 52).setDisplaySize(27 * this.visualScale, 18.5 * this.visualScale) : undefined
    this.companion = data.companion ? this.add.image(0, 0, 'star-companion').setDepth(4).setScale(COMPANION_SCALE * this.visualScale) : undefined
  }

  create(): void {
    this.background = this.add.graphics().setDepth(-10)
    this.trail = this.add.graphics().setDepth(-1)
    this.drawWorld()
    this.player = this.physics.add.sprite(this.scale.width * 0.32, this.scale.height * 0.55, 'unicorn-gallop').play('unicorn-gallop')
    this.player.setDisplaySize(142 * this.visualScale, 141 * this.visualScale).setDepth(2)
    // Keep the original world-space hitbox and its center when enlarging only the artwork.
    const hitboxScale = this.gameplayScale / this.visualScale
    const frameCenter = UNICORN_FRAME_SIZE / 2
    this.player.body?.setSize(800 / 844 * UNICORN_FRAME_SIZE * hitboxScale, 790 / 837 * UNICORN_FRAME_SIZE * hitboxScale)
      .setOffset(
        frameCenter + (22 / 844 * UNICORN_FRAME_SIZE - frameCenter) * hitboxScale,
        frameCenter + (25 / 837 * UNICORN_FRAME_SIZE - frameCenter) * hitboxScale,
      )
    this.player.anims.timeScale = this.moveSpeed / (BASE_MOVE_SPEED * this.gameplayScale)
    this.updateCosmetics(0)
    this.cursors = this.input.keyboard?.createCursorKeys() ?? ({} as Phaser.Types.Input.Keyboard.CursorKeys)
    this.spawnCollectible()
    this.game.events.emit(GAME_EVENTS.progress, this.collected)

    const onTouch = (event: TouchDirectionEvent) => {
      if (event.pressed) this.steer(event.direction)
    }
    const onResize = (_gameSize: Phaser.Structs.Size, _baseSize: Phaser.Structs.Size, _displaySize: Phaser.Structs.Size, previousWidth: number, previousHeight: number) => {
      const { width, height } = this.scale
      this.physics.world.setBounds(0, 0, width, height)
      if ((width < previousWidth || height < previousHeight) && (this.player.x >= width || this.player.y >= height)) {
        const marginX = Math.min(this.player.displayWidth, width) / 2
        const marginY = Math.min(this.player.displayHeight, height) / 2
        const x = Phaser.Math.Clamp(this.player.x, marginX, width - marginX)
        const y = Phaser.Math.Clamp(this.player.y, marginY, height - marginY)
        const deltaX = x - this.player.x
        const deltaY = y - this.player.y
        // Move the existing trail with the player so resizing cannot cause a collision.
        for (const point of this.trailPoints) {
          point.x += deltaX
          point.y += deltaY
        }
        this.player.setPosition(x, y)
        this.updateCosmetics(this.time.now)
      }
      if (this.collectible?.active) {
        const { left, right, top, bottom } = this.getCollectibleBounds()
        if (this.collectible.x < left || this.collectible.x > right || this.collectible.y < top || this.collectible.y > bottom) {
          this.positionCollectible(this.collectible)
        }
      }
      this.drawWorld()
    }
    this.game.events.on(GAME_EVENTS.touchDirection, onTouch)
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(GAME_EVENTS.touchDirection, onTouch)
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize)
    })
  }

  update(time: number): void {
    if (this.roundEnded) return

    if (Phaser.Input.Keyboard.JustDown(this.cursors.left)) this.steer('left')
    else if (Phaser.Input.Keyboard.JustDown(this.cursors.right)) this.steer('right')
    else if (Phaser.Input.Keyboard.JustDown(this.cursors.up)) this.steer('up')
    else if (Phaser.Input.Keyboard.JustDown(this.cursors.down)) this.steer('down')

    this.player.setVelocity(this.heading.x * this.moveSpeed, this.heading.y * this.moveSpeed)
    if (this.heading.x !== 0) this.player.setFlipX(this.heading.x < 0)
    this.wrapPlayer()
    this.updateCosmetics(time)
    this.updateTrail()
    if (this.hasCrossedTrail()) this.endGame()
  }

  collectForTest(): boolean {
    if (!this.sys.isActive() || this.roundEnded || !this.physics?.add || !this.player?.active) return false
    if (!this.collectible) this.spawnCollectible()
    this.collect(true)
    return true
  }

  getPlayerPositionForTest(): { x: number; y: number } {
    return { x: this.player.x, y: this.player.y }
  }

  getCollectiblePositionForTest() {
    return this.collectible?.active ? {
      x: this.collectible.x, y: this.collectible.y,
      width: this.collectible.displayWidth, height: this.collectible.displayHeight,
    } : null
  }

  getPlayerAngleForTest(): number {
    return this.player.angle
  }

  getPlayerSpeedForTest(): number {
    return this.sys.isActive() ? this.player.body?.velocity.length() ?? 0 : 0
  }

  getPlayerVelocityForTest(): { x: number; y: number } {
    const { x, y } = this.player.body!.velocity
    return { x, y }
  }

  getPlayerSizeForTest() {
    return {
      width: this.player.displayWidth, height: this.player.displayHeight,
      hitboxWidth: this.player.body?.width, hitboxHeight: this.player.body?.height,
      hitboxCenterX: this.player.body ? this.player.body.x + this.player.body.width / 2 - this.player.x : undefined,
      hitboxCenterY: this.player.body ? this.player.body.y + this.player.body.height / 2 - this.player.y : undefined,
    }
  }

  getPlayerVisualForTest() {
    const cosmetic = (image?: Phaser.GameObjects.Image) => image ? {
      x: image.x - this.player.x, y: image.y - this.player.y,
      angle: image.angle, width: image.displayWidth, flipX: image.flipX,
    } : null
    return {
      texture: this.player.texture.key, frame: Number(this.player.frame.name),
      flipX: this.player.flipX, angle: this.player.angle,
      wings: cosmetic(this.wings), crown: cosmetic(this.crown), companion: cosmetic(this.companion),
    }
  }

  private drawWorld(): void {
    const world = getWorld(this.worldId)
    const width = this.scale.width
    const height = this.scale.height
    this.background.clear()
    this.background.fillStyle(world.sky)
    this.background.fillRect(0, 0, width, height)
    this.background.fillStyle(world.ground)
    this.background.fillEllipse(width / 2, height * 0.94, width * 1.28, height * 0.7)
    if (world.id === 'starlight') {
      this.drawStarrySky(width, height, world.sky, world.accent)
    } else {
      this.background.fillStyle(0xffffff, 0.74)
      for (let index = 0; index < 6; index += 1) {
        const x = 60 + index * (width / 5)
        const y = 70 + (index % 2) * 55
        this.background.fillCircle(x, y, 28)
        this.background.fillCircle(x + 28, y + 4, 21)
      }
    }
    this.background.fillStyle(world.accent, 0.82)
    for (let index = 0; index < 13; index += 1) {
      const x = 24 + index * (width / 12)
      this.background.fillCircle(x, height - 42 - (index % 3) * 12, 6)
    }
    if (this.worldId === 'candy') {
      this.background.lineStyle(14, 0xffffff, 0.8)
      for (let index = 0; index < 5; index += 1) {
        const x = 80 + index * (width / 4.5)
        this.background.lineBetween(x, height - 150, x, height - 62)
        this.background.fillStyle(index % 2 === 0 ? 0xf05d92 : 0x8c63bd)
        this.background.fillCircle(x, height - 170, 34)
      }
    }
  }

  private drawStarrySky(width: number, height: number, sky: number, accent: number): void {
    this.background.fillStyle(accent)
    for (let index = 0; index < 18; index += 1) {
      const x = width * ((index + 0.5) / 18)
      const y = height * (0.1 + ((index * 7) % 17) * 0.026)
      if (index % 3 === 0) {
        this.background.fillTriangle(x - 7, y, x + 7, y, x, y - 10)
        this.background.fillTriangle(x - 7, y, x + 7, y, x, y + 10)
      } else {
        this.background.fillCircle(x, y, 2 + (index % 2))
      }
    }

    const moonX = width * 0.77
    const moonY = height * 0.27
    const radius = Math.min(56, Math.min(width, height) * 0.075)
    this.background.fillCircle(moonX, moonY, radius)
    this.background.fillStyle(sky)
    this.background.fillCircle(moonX + radius * 0.45, moonY - radius * 0.3, radius * 0.9)
  }

  private spawnCollectible(): void {
    const world = getWorld(this.worldId)
    const offset = COLLECTIBLE_KINDS.indexOf(world.collectible)
    const kind: CollectibleKind = COLLECTIBLE_KINDS[(this.collected + offset) % COLLECTIBLE_KINDS.length]
    this.collectible = this.physics.add.image(0, 0, kind).setDepth(1).setScale(this.gameplayScale)
    this.positionCollectible(this.collectible)
    this.collectible.setCircle(30).setImmovable(true)
    this.tweens.add({ targets: this.collectible, angle: 10, scale: 1.12 * this.gameplayScale, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    this.physics.add.overlap(this.player, this.collectible, () => this.collect())
  }

  private getCollectibleBounds() {
    const margin = 82 * this.gameplayScale
    const controlsWidth = Math.min(250, this.scale.width * 0.36)
    return {
      left: margin, right: Math.max(margin, this.scale.width - controlsWidth),
      top: margin + 40 * this.gameplayScale, bottom: Math.max(margin + 40 * this.gameplayScale, this.scale.height - margin),
    }
  }

  private positionCollectible(collectible: Phaser.Physics.Arcade.Image): void {
    const { left, right, top, bottom } = this.getCollectibleBounds()
    let x = left
    let y = top
    for (let attempt = 0; attempt < 20; attempt += 1) {
      x = Phaser.Math.Between(left, Math.floor(right))
      y = Phaser.Math.Between(top, bottom)
      if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) > 180 * this.gameplayScale) break
    }
    collectible.setPosition(x, y)
  }

  private collect(immediate = false): void {
    if (!this.collectible?.active) return
    const x = this.collectible.x
    const y = this.collectible.y
    this.collectible.destroy()
    this.collectible = undefined
    this.collected += 1
    this.sparkle(x, y)
    if (this.companion) {
      this.tweens.killTweensOf(this.companion)
      this.companion.setScale(COMPANION_SCALE * this.visualScale).setAngle(0)
      this.tweens.add({ targets: this.companion, scale: this.visualScale, angle: -16, duration: 180, yoyo: true, ease: 'Sine.inOut' })
    }
    this.cameras.main.flash(120, 255, 244, 180, false)
    this.game.events.emit(GAME_EVENTS.progress, this.collected)
    this.game.events.emit(GAME_EVENTS.pickup, this.collected)
    if (this.collected >= COLLECTIBLES_PER_LEVEL) {
      this.roundEnded = true
      this.player.setVelocity(0)
      this.player.anims.pause()
      this.updateCosmetics(this.time.now)
      this.physics.pause()
      this.game.events.emit(GAME_EVENTS.levelComplete, this.worldId)
      return
    }
    if (immediate) this.spawnCollectible()
    else this.time.delayedCall(300, () => this.spawnCollectible())
  }

  private updateCosmetics(time: number): void {
    const scale = this.visualScale
    const frame = Number(this.player.frame.name)
    const pose = UNICORN_FRAMES[frame]
    if (this.wings) {
      this.wings.setOrigin(this.player.flipX ? 0.1 : 0.9, 0.82)
      this.attachCosmetic(this.wings, pose.wings, Math.sin(frame / 24 * Math.PI * 2) * 7)
    }
    if (this.crown) {
      this.attachCosmetic(this.crown, pose.crown)
    }
    if (this.companion) {
      const offsetX = this.player.flipX ? 68 : -68
      this.companion.setPosition(this.player.x + offsetX * scale, this.player.y + (-46 + Math.sin(time / 300) * 6) * scale)
    }
  }

  private attachCosmetic(image: Phaser.GameObjects.Image, anchor: typeof UNICORN_FRAMES[number]['crown'], angleOffset = 0): void {
    const facing = this.player.flipX ? -1 : 1
    const x = anchor.x * this.player.displayWidth * facing
    const y = anchor.y * this.player.displayHeight
    const cos = Math.cos(this.player.rotation)
    const sin = Math.sin(this.player.rotation)
    image.setPosition(this.player.x + x * cos - y * sin, this.player.y + x * sin + y * cos)
    image.setFlipX(this.player.flipX).setAngle(this.player.angle + (anchor.angle + angleOffset) * facing)
  }

  private steer(direction: TouchDirectionEvent['direction']): void {
    const headings = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 },
    }
    const nextHeading = headings[direction]
    if (this.heading.x * nextHeading.x + this.heading.y * nextHeading.y === -1) return
    this.heading.set(nextHeading.x, nextHeading.y)
  }

  private sparkle(x: number, y: number): void {
    for (let index = 0; index < 12; index += 1) {
      const dot = this.add.circle(x, y, 5 * this.gameplayScale, index % 2 === 0 ? 0xffd45c : 0xffffff).setDepth(4)
      const angle = (index / 12) * Math.PI * 2
      this.tweens.add({ targets: dot, x: x + Math.cos(angle) * 74 * this.gameplayScale, y: y + Math.sin(angle) * 74 * this.gameplayScale, alpha: 0, scale: 0.2, duration: 520, ease: 'Cubic.out', onComplete: () => dot.destroy() })
    }
  }

  private wrapPlayer(): void {
    let wrapped = false
    if (this.player.x < 0) {
      this.player.x = this.scale.width
      wrapped = true
    } else if (this.player.x > this.scale.width) {
      this.player.x = 0
      wrapped = true
    }
    if (this.player.y < 0) {
      this.player.y = this.scale.height
      wrapped = true
    } else if (this.player.y > this.scale.height) {
      this.player.y = 0
      wrapped = true
    }
    if (wrapped) this.startsNewTrailSegment = true
  }

  private updateTrail(): void {
    const scale = this.gameplayScale
    if (this.game.loop.frame % 3 === 0) {
      const nextPoint = {
        x: this.player.x - this.heading.x * 50 * scale,
        y: this.player.y + (8 - this.heading.y * 50) * scale,
        startsSegment: this.startsNewTrailSegment,
      }
      const previousPoint = this.trailPoints.at(-1)
      if (!previousPoint || Phaser.Math.Distance.BetweenPoints(previousPoint, nextPoint) > 3 * scale) {
        this.trailPoints.push({
          ...nextPoint,
          sparkles: this.trailStyle.id === 'starlight' && this.trailPointCount % 5 === 0,
        })
        this.trailPointCount += 1
        this.startsNewTrailSegment = false
      }
    }
    const maxPoints = 18 + this.collected * 8
    if (this.trailPoints.length > maxPoints) this.trailPoints.splice(0, this.trailPoints.length - maxPoints)
    this.trail.clear()
    this.drawTrailStripe(0xffffff, 46 * scale, 0, 0.24)
    this.trailStyle.colors.forEach((color, colorIndex) => {
      this.drawTrailStripe(color, 7 * scale, (colorIndex * 6 - 15) * scale, 0.96)
    })
    if (this.trailStyle.id === 'starlight') {
      this.trail.fillStyle(0xffffff)
      for (const { x, y, sparkles } of this.trailPoints) {
        if (!sparkles) continue
        this.trail.fillTriangle(x - 5 * scale, y, x + 5 * scale, y, x, y - 8 * scale)
        this.trail.fillTriangle(x - 5 * scale, y, x + 5 * scale, y, x, y + 8 * scale)
      }
    }
  }

  private hasCrossedTrail(): boolean {
    const collisionPointCount = this.trailPoints.length - SAFE_TRAIL_POINTS
    if (collisionPointCount < 2) return false
    const collisionDistance = TRAIL_COLLISION_DISTANCE * this.gameplayScale
    for (let index = 0; index < collisionPointCount; index += 1) {
      if (Phaser.Math.Distance.BetweenPoints(this.player, this.trailPoints[index]) <= collisionDistance) return true
    }
    return false
  }

  private endGame(): void {
    this.roundEnded = true
    this.player.setVelocity(0)
    this.player.anims.pause()
    this.physics.pause()
    this.tweens.add({
      targets: this.player,
      angle: this.player.flipX ? -10 : 10,
      duration: 90,
      yoyo: true,
      repeat: 3,
      ease: 'Sine.inOut',
      onUpdate: () => this.updateCosmetics(this.time.now),
      onComplete: () => {
        this.player.setAngle(0)
        this.game.events.emit(GAME_EVENTS.gameOver, this.worldId)
      },
    })
  }

  private drawTrailStripe(color: number, width: number, offsetY: number, alpha: number): void {
    this.trail.lineStyle(width, color, alpha)
    this.trail.beginPath()
    this.trailPoints.forEach((_point, index) => {
      const point = this.getOffsetTrailPoint(index, offsetY)
      if (index === 0 || this.trailPoints[index].startsSegment) this.trail.moveTo(point.x, point.y)
      else this.trail.lineTo(point.x, point.y)
    })
    this.trail.strokePath()

    if (this.trailPoints.length > 0) {
      const radius = width / 2
      const first = this.getOffsetTrailPoint(0, offsetY)
      const last = this.getOffsetTrailPoint(this.trailPoints.length - 1, offsetY)
      this.trail.fillStyle(color, alpha)
      this.trail.fillCircle(first.x, first.y, radius)
      this.trail.fillCircle(last.x, last.y, radius)
    }
  }

  private getOffsetTrailPoint(index: number, offset: number): TrailPoint {
    const point = this.trailPoints[index]
    const previous = this.trailPoints[Math.max(0, index - 1)]
    const next = this.trailPoints[Math.min(this.trailPoints.length - 1, index + 1)]
    const deltaX = next.x - previous.x
    const deltaY = next.y - previous.y
    const length = Math.hypot(deltaX, deltaY) || 1
    return {
      x: point.x - (deltaY / length) * offset,
      y: point.y + (deltaX / length) * offset,
    }
  }
}
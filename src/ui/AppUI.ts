import type Phaser from 'phaser'
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Crown, Eye, EyeOff, Home, LockKeyhole,
  Feather, Info, Pause, Play, RotateCcw, Settings, Sparkles, Star, Volume2, VolumeX,
  createIcons,
} from 'lucide'
import { TRAIL_STYLES } from '../config/trailStyles.ts'
import { COLLECTIBLES_PER_LEVEL, getNextWorld, isWorldUnlocked, WORLDS, type WorldId } from '../config/worlds.ts'
import { GAME_EVENTS, type StartWorldRequest, type TouchDirectionEvent } from '../game/events.ts'
import { SoundSynth } from '../game/systems/SoundSynth.ts'
import { DEFAULT_GAME_STATE, type EquippedCosmetics } from '../state/GameState.ts'
import { createPinCredentials, isValidPin, verifyPin } from '../state/ParentPin.ts'
import { loadState, saveState } from '../state/SaveStore.ts'
import { clearSessionTimer, getSessionDeadline, isSessionExpired } from '../state/SessionTimer.ts'

const ICONS = { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Crown, Eye, EyeOff, Feather, Home, Info, LockKeyhole, Pause, Play, RotateCcw, Settings, Sparkles, Star, Volume2, VolumeX }
const ASSET_BASE = import.meta.env.BASE_URL
const WORLD_REWARDS = {
  meadow: { id: 'wings', label: 'Flügel', icon: 'feather' },
  clouds: { id: 'crown', label: 'Krone', icon: 'crown' },
  candy: { id: 'trail', label: 'Zauberspur', icon: 'sparkles' },
  starlight: { id: 'companion', label: 'Sternchen-Freund', icon: 'star' },
} as const satisfies Record<WorldId, { id: keyof EquippedCosmetics; label: string; icon: string }>

export class AppUI {
  private game: Phaser.Game
  private root: HTMLDivElement
  private state = loadState()
  private sound = new SoundSynth(this.state.audio.muted)
  private deadline: number | null = null
  private timerCheck?: number
  private expired = false
  private currentProgress = 0
  private cleanup: Array<() => void> = []
  private directionControls?: AbortController

  constructor(game: Phaser.Game, root: HTMLDivElement) {
    this.game = game
    this.root = root
    const unlock = () => { void this.sound.unlock() }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    this.cleanup.push(() => window.removeEventListener('pointerdown', unlock))
    this.cleanup.push(() => window.removeEventListener('keydown', unlock))

    const onProgress = (count: number) => this.updateProgress(count)
    const onPickup = () => this.onPickup()
    const onComplete = (worldId: WorldId) => this.completeWorld(worldId)
    const onGameOver = (worldId: WorldId) => this.showGameOver(worldId)
    this.game.events.on(GAME_EVENTS.progress, onProgress)
    this.game.events.on(GAME_EVENTS.pickup, onPickup)
    this.game.events.on(GAME_EVENTS.levelComplete, onComplete)
    this.game.events.on(GAME_EVENTS.gameOver, onGameOver)
    this.cleanup.push(() => this.game.events.off(GAME_EVENTS.progress, onProgress))
    this.cleanup.push(() => this.game.events.off(GAME_EVENTS.pickup, onPickup))
    this.cleanup.push(() => this.game.events.off(GAME_EVENTS.levelComplete, onComplete))
    this.cleanup.push(() => this.game.events.off(GAME_EVENTS.gameOver, onGameOver))

    this.showSplash()
  }

  destroy(): void {
    this.directionControls?.abort()
    this.stopTimerCheck()
    this.sound.destroy()
    this.cleanup.forEach((dispose) => dispose())
  }

  expireTimerForTest(): void {
    this.deadline = Date.now() - 1
    this.expired = true
  }

  private render(html: string): void {
    this.directionControls?.abort()
    this.root.innerHTML = html
    createIcons({ icons: ICONS, root: this.root })
  }

  private showSplash(): void {
    this.render(`<section class="splash-screen" aria-labelledby="splash-title"><div class="splash-sparkles" aria-hidden="true"><span>✦</span><span>✧</span><span>✦</span><span>✧</span></div><div class="splash-content"><img class="splash-portrait" src="${ASSET_BASE}assets/LillyReady.png" alt="Lilly freut sich auf ihr Einhorn-Abenteuer"><h1 id="splash-title">Lillys Einhorn Abenteuer</h1><button class="splash-start" type="button" aria-label="Abenteuer starten" title="Abenteuer starten"><i data-lucide="play"></i></button></div></section>`)
    this.root.querySelector<HTMLButtonElement>('.splash-start')?.addEventListener('click', () => {
      if (this.state.parent.pinHash) this.showMenu()
      else this.showParentSetup()
    })
  }

  private pinField(autocomplete: 'new-password' | 'current-password'): string {
    return `<label for="parent-pin">PIN</label><div class="pin-entry"><input id="parent-pin" name="pin" type="password" inputmode="numeric" autocomplete="${autocomplete}" maxlength="4" pattern="[0-9]{4}" required${autocomplete === 'current-password' ? ' autofocus' : ''}><button class="pin-toggle" type="button" aria-label="PIN anzeigen" aria-controls="parent-pin"><i data-lucide="eye" aria-hidden="true"></i></button></div>`
  }

  private bindPinVisibility(form: HTMLFormElement): void {
    const input = form.querySelector<HTMLInputElement>('#parent-pin')!
    const toggle = form.querySelector<HTMLButtonElement>('.pin-toggle')!
    toggle.addEventListener('click', () => {
      const showPin = input.type === 'password'
      input.type = showPin ? 'text' : 'password'
      toggle.setAttribute('aria-label', showPin ? 'PIN verbergen' : 'PIN anzeigen')
      toggle.innerHTML = `<i data-lucide="${showPin ? 'eye-off' : 'eye'}" aria-hidden="true"></i>`
      createIcons({ icons: ICONS, root: toggle })
    })
  }

  private showParentSetup(): void {
    this.render(`<section class="screen-overlay adult-screen"><form class="adult-panel"><div class="panel-icon"><i data-lucide="lock-keyhole"></i></div><h1>Für Erwachsene</h1><p>Lege eine vierstellige PIN und die Spielzeit fest.</p>${this.pinField('new-password')}<label>Spielzeit<select name="timer"><option value="5">5 Minuten</option><option value="10" selected>10 Minuten</option><option value="15">15 Minuten</option><option value="20">20 Minuten</option><option value="0">Ohne Limit</option></select></label><p class="form-error" aria-live="polite"></p><button class="text-button primary" type="submit">Speichern</button></form></section>`)
    const form = this.root.querySelector<HTMLFormElement>('form')!
    this.bindPinVisibility(form)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      const data = new FormData(form)
      const pin = String(data.get('pin') ?? '')
      if (!isValidPin(pin)) return
      const credentials = await createPinCredentials(pin)
      this.state.parent = { ...this.state.parent, ...credentials, timerMinutes: Number(data.get('timer')) }
      saveState(this.state)
      this.showMenu()
    })
  }

  private showMenu(): void {
    this.stopTimerCheck()
    this.sound.stopMelody()
    const worldButtons = WORLDS.map((world) => {
      const unlocked = isWorldUnlocked(world.id, this.state.completedWorlds)
      const complete = this.state.completedWorlds.includes(world.id)
      return `<button class="world-button world-${world.id}" type="button" data-world="${world.id}" ${unlocked ? '' : 'disabled'} aria-label="${world.name}${complete ? ', geschafft' : unlocked ? '' : ', gesperrt'}"><span class="world-symbol">${unlocked ? world.symbol : '<i data-lucide="lock-keyhole"></i>'}</span><strong>${world.name}</strong><span class="world-status">${complete ? '★' : unlocked ? '●' : '○'}</span></button>`
    }).join('')
    this.render(`<section class="menu-screen"><header class="title-block"><span class="eyebrow">Ein kleines Abenteuer für</span><h1>Lilly</h1><p>Das Regenbogeneinhorn</p></header><div class="world-grid">${worldButtons}</div><footer class="menu-tools"><button class="icon-button" type="button" data-action="cosmetics" aria-label="Einhorn schmücken" title="Einhorn schmücken"><i data-lucide="sparkles"></i></button><button class="icon-button" type="button" data-action="mute" aria-label="Ton umschalten" title="Ton umschalten"><i data-lucide="${this.state.audio.muted ? 'volume-x' : 'volume-2'}"></i></button><button class="icon-button" type="button" data-action="credits" aria-label="Credits und Lizenzen" title="Credits und Lizenzen"><i data-lucide="info"></i></button><button class="icon-button" type="button" data-action="settings" aria-label="Eltern-Einstellungen" title="Eltern-Einstellungen"><i data-lucide="settings"></i></button></footer></section>`)
    this.root.querySelectorAll<HTMLButtonElement>('[data-world]').forEach((button) => button.addEventListener('click', () => this.startWorld(button.dataset.world as WorldId)))
    this.root.querySelector<HTMLButtonElement>('[data-action="mute"]')?.addEventListener('click', () => this.toggleMute())
    this.root.querySelector<HTMLButtonElement>('[data-action="credits"]')?.addEventListener('click', () => this.showCredits())
    this.root.querySelector<HTMLButtonElement>('[data-action="settings"]')?.addEventListener('click', () => this.showPinPrompt(() => this.showParentPanel()))
    this.root.querySelector<HTMLButtonElement>('[data-action="cosmetics"]')?.addEventListener('click', () => this.showCosmetics())
  }

  private startWorld(worldId: WorldId): void {
    this.deadline = getSessionDeadline(this.state.parent.timerMinutes)
    if (isSessionExpired(this.deadline)) {
      this.showRestScreen()
      return
    }
    this.expired = false
    this.currentProgress = 0
    this.render(`<div class="hud" aria-label="Gesammelte Schätze">${Array.from({ length: COLLECTIBLES_PER_LEVEL }, (_, index) => `<span class="progress-dot" data-progress="${index}"></span>`).join('')}</div><button class="icon-button pause-button" type="button" data-action="pause" aria-label="Pause" title="Pause"><i data-lucide="pause"></i></button><button class="icon-button mute-button" type="button" data-action="mute" aria-label="Ton umschalten" title="Ton umschalten"><i data-lucide="${this.state.audio.muted ? 'volume-x' : 'volume-2'}"></i></button><nav class="controls" aria-label="Einhorn bewegen">${this.directionButton('up', 'arrow-up', 'Nach oben')}${this.directionButton('left', 'arrow-left', 'Nach links')}${this.directionButton('down', 'arrow-down', 'Nach unten')}${this.directionButton('right', 'arrow-right', 'Nach rechts')}</nav>`)
    this.bindDirectionButtons()
    this.root.querySelector<HTMLButtonElement>('[data-action="pause"]')?.addEventListener('click', () => this.showPause(worldId))
    this.root.querySelector<HTMLButtonElement>('[data-action="mute"]')?.addEventListener('click', () => this.toggleMute())
    this.sound.startMelody()
    this.startTimerCheck()
    const request: StartWorldRequest = { worldId, ...this.state.equipped, increasingSpeed: this.state.parent.increasingSpeed }
    this.game.events.emit(GAME_EVENTS.startWorld, request)
  }

  private directionButton(direction: TouchDirectionEvent['direction'], icon: string, label: string): string {
    return `<button class="control-button" type="button" data-direction="${direction}" aria-label="${label}" title="${label}"><i data-lucide="${icon}"></i></button>`
  }

  private bindDirectionButtons(): void {
    const buttons = Array.from(this.root.querySelectorAll<HTMLButtonElement>('[data-direction]'))
    this.directionControls = new AbortController()
    const { signal } = this.directionControls
    let pressedButton: HTMLButtonElement | undefined
    const emit = (button: HTMLButtonElement, pressed: boolean) => {
      button.classList.toggle('is-pressed', pressed)
      const direction = button.dataset.direction as TouchDirectionEvent['direction']
      this.game.events.emit(GAME_EVENTS.touchDirection, { direction, pressed } satisfies TouchDirectionEvent)
    }
    const release = () => {
      if (pressedButton) emit(pressedButton, false)
      pressedButton = undefined
    }
    const pressAt = (x: number, y: number): boolean => {
      const button = buttons.find((candidate) => {
        const rect = candidate.getBoundingClientRect()
        return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom
      })
      if (!button) return false
      if (pressedButton !== button) release()
      pressedButton = button
      emit(button, true)
      return true
    }
    // Capture above the canvas too: rotation can leave the browser's event target out of date.
    document.addEventListener('touchstart', (event) => {
      for (const touch of Array.from(event.changedTouches)) {
        if (pressAt(touch.clientX, touch.clientY) && event.cancelable) event.preventDefault()
      }
    }, { capture: true, passive: false, signal })
    document.addEventListener('pointerdown', (event) => {
      if ((event.pointerType === 'touch' || event.button === 0) && pressAt(event.clientX, event.clientY)) {
        event.preventDefault()
      }
    }, { capture: true, signal })
    for (const type of ['touchend', 'touchcancel', 'pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      document.addEventListener(type, release, { capture: true, signal })
    }
    for (const button of buttons) button.addEventListener('pointerleave', release, { signal })
    for (const type of ['resize', 'orientationchange', 'blur'] as const) {
      window.addEventListener(type, release, { signal })
    }
    signal.addEventListener('abort', release, { once: true })
  }

  private updateProgress(count: number): void {
    this.currentProgress = count
    this.root.querySelectorAll<HTMLElement>('[data-progress]').forEach((dot, index) => dot.classList.toggle('is-filled', index < count))
  }

  private onPickup(): void {
    this.sound.playPickup()
    if (this.expired || isSessionExpired(this.deadline)) queueMicrotask(() => this.showRestScreen())
  }

  private completeWorld(worldId: WorldId): void {
    const newReward = !this.isRewardAvailable(worldId)
    if (!this.state.completedWorlds.includes(worldId)) this.state.completedWorlds.push(worldId)
    this.state.totalCollected += COLLECTIBLES_PER_LEVEL
    const { id } = WORLD_REWARDS[worldId]
    if (id === 'wings' || id === 'crown') this.state.cosmetics[id] = true
    saveState(this.state)
    this.stopTimerCheck()
    this.sound.stopMelody()
    this.sound.playVictory()
    this.showVictory(worldId, newReward)
  }

  private isRewardAvailable(worldId: WorldId): boolean {
    const { id } = WORLD_REWARDS[worldId]
    return id === 'wings' || id === 'crown' ? this.state.cosmetics[id] : this.state.completedWorlds.includes(worldId)
  }

  private showVictory(worldId: WorldId, newReward: boolean): void {
    const next = getNextWorld(worldId)
    const reward = this.isRewardAvailable(worldId) ? WORLD_REWARDS[worldId] : undefined
    this.render(`<section class="screen-overlay celebration">
      <div class="celebration-burst" aria-hidden="true">✦</div>
      <h1>${next ? 'Welt geschafft!' : 'Alles geschafft!'}</h1>
      ${reward ? `<p>${reward.label}${newReward ? ' freigeschaltet!' : ''}</p>` : ''}
      <div class="celebration-actions">
        ${reward ? '<button class="text-button" type="button" data-action="try-reward">Anprobieren</button>' : ''}
        ${next ? `<button class="round-action primary" type="button" data-next="${next}" aria-label="Nächste Welt"><i data-lucide="arrow-right"></i></button>` : ''}
        <button class="round-action" type="button" data-action="home" aria-label="Zum Menü"><i data-lucide="home"></i></button>
      </div>
    </section>`)
    if (next) this.root.querySelector<HTMLButtonElement>('[data-next]')?.addEventListener('click', () => {
      this.game.scene.stop('play')
      this.game.scene.start('menu')
      this.startWorld(next)
    })
    this.root.querySelector<HTMLButtonElement>('[data-action="try-reward"]')?.addEventListener('click', () => {
      this.showCosmetics(() => {
        this.showVictory(worldId, newReward)
        this.root.querySelector<HTMLButtonElement>('[data-action="try-reward"]')?.focus()
      }, worldId)
    })
    this.root.querySelector<HTMLButtonElement>('[data-action="home"]')?.addEventListener('click', () => this.returnHome())
  }

  private showGameOver(worldId: WorldId): void {
    this.stopTimerCheck()
    this.sound.stopMelody()
    this.render(`<section class="screen-overlay game-over"><div class="rainbow-stop" aria-hidden="true">↝</div><h1>Oh, der Regenbogen!</h1><p>Das Spiel ist vorbei.</p><div class="overlay-actions"><button class="round-action primary" type="button" data-action="retry" aria-label="Noch einmal"><i data-lucide="rotate-ccw"></i></button><button class="round-action" type="button" data-action="home" aria-label="Zum Menü"><i data-lucide="home"></i></button></div></section>`)
    this.root.querySelector<HTMLButtonElement>('[data-action="retry"]')?.addEventListener('click', () => {
      this.game.scene.stop('play')
      this.game.scene.start('menu')
      this.startWorld(worldId)
    })
    this.root.querySelector<HTMLButtonElement>('[data-action="home"]')?.addEventListener('click', () => this.returnHome())
  }

  private showPause(worldId: WorldId): void {
    this.game.scene.pause('play')
    this.sound.stopMelody()
    this.render(`<section class="screen-overlay pause-screen"><div class="overlay-actions"><button class="round-action primary" type="button" data-action="resume" aria-label="Weiterspielen"><i data-lucide="play"></i></button><button class="round-action" type="button" data-action="home" aria-label="Zum Menü"><i data-lucide="home"></i></button></div></section>`)
    this.root.querySelector<HTMLButtonElement>('[data-action="resume"]')?.addEventListener('click', () => {
      this.game.scene.resume('play')
      this.showGameplayControls(worldId)
    })
    this.root.querySelector<HTMLButtonElement>('[data-action="home"]')?.addEventListener('click', () => this.returnHome())
  }

  private showGameplayControls(worldId: WorldId): void {
    this.render(`<div class="hud" aria-label="Gesammelte Schätze">${Array.from({ length: COLLECTIBLES_PER_LEVEL }, (_, index) => `<span class="progress-dot ${index < this.currentProgress ? 'is-filled' : ''}" data-progress="${index}"></span>`).join('')}</div><button class="icon-button pause-button" type="button" data-action="pause" aria-label="Pause" title="Pause"><i data-lucide="pause"></i></button><button class="icon-button mute-button" type="button" data-action="mute" aria-label="Ton umschalten" title="Ton umschalten"><i data-lucide="${this.state.audio.muted ? 'volume-x' : 'volume-2'}"></i></button><nav class="controls" aria-label="Einhorn bewegen">${this.directionButton('up', 'arrow-up', 'Nach oben')}${this.directionButton('left', 'arrow-left', 'Nach links')}${this.directionButton('down', 'arrow-down', 'Nach unten')}${this.directionButton('right', 'arrow-right', 'Nach rechts')}</nav>`)
    this.bindDirectionButtons()
    this.root.querySelector<HTMLButtonElement>('[data-action="pause"]')?.addEventListener('click', () => this.showPause(worldId))
    this.root.querySelector<HTMLButtonElement>('[data-action="mute"]')?.addEventListener('click', () => this.toggleMute())
    this.sound.startMelody()
  }

  private showCredits(): void {
    this.render(`<section class="screen-overlay credits-screen" aria-labelledby="credits-title"><div class="choice-panel credits-panel"><h1 id="credits-title">Credits &amp; Lizenzen</h1><div class="credits-content"><section><h2>Musik</h2><p><strong>“Morning” Kevin MacLeod (incompetech.com)</strong><br>Licensed under Creative Commons: By Attribution 4.0<br><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">creativecommons.org/licenses/by/4.0</a><br><a href="https://incompetech.com/music/royalty-free/music.html" target="_blank" rel="noopener noreferrer">Quelle: incompetech Music</a></p><p>Die Aufnahme wird unverändert als Hintergrundmusik verwendet.</p></section><section><h2>Bilder</h2><p><code>Einhorn.png</code> und <code>LillyReady.png</code> wurden vom Projektinhaber mit Copilot-KI-Bildgenerierung erstellt, ausgewählt und für dieses private Projekt eingebunden.</p><p>Die animierte Spielfigur sowie ihre Flügel und Krone wurden mit Copilot als Vektorgrafiken gezeichnet. Die Galopp-Sprites werden daraus lokal erzeugt.</p></section><section><h2>Software</h2><p>Das Spiel verwendet Phaser, Lucide/Feather und EventEmitter3 unter ihren jeweiligen Open-Source-Lizenzen.</p><p><a href="${ASSET_BASE}THIRD_PARTY_NOTICES.txt" target="_blank" rel="noopener noreferrer">Vollständige Drittanbieterhinweise öffnen</a></p></section></div><button class="round-action" data-action="home" type="button" aria-label="Zurück"><i data-lucide="home"></i></button></div></section>`)
    this.root.querySelector<HTMLButtonElement>('[data-action="home"]')?.addEventListener('click', () => this.showMenu())
  }

  private showCosmetics(onBack = () => this.showMenu(), rewardWorld?: WorldId): void {
    const showTrails = !rewardWorld || WORLD_REWARDS[rewardWorld].id === 'trail'
    const trailUnlocked = this.isRewardAvailable('candy')
    const accessories = WORLDS.flatMap(({ id: worldId, name }) => {
      const reward = WORLD_REWARDS[worldId]
      if (reward.id === 'trail' || (rewardWorld && worldId !== rewardWorld)) return []
      return [{ ...reward, unlocked: this.isRewardAvailable(worldId), hint: name }]
    })
    this.render(`<section class="screen-overlay">
      <div class="choice-panel credits-panel">
        <h1>Einhorn schmücken</h1>
        <div class="credits-content">
          ${accessories.length ? `<div class="cosmetic-grid">
            ${accessories.map(({ id, icon, label, unlocked, hint }) => `<button class="cosmetic-button${this.state.equipped[id] ? ' is-selected' : ''}" data-cosmetic="${id}" type="button" aria-pressed="${this.state.equipped[id]}" ${unlocked ? '' : 'disabled'}>
              <i data-lucide="${icon}" aria-hidden="true"></i><span>${label}</span>${unlocked ? '' : `<small>${hint}</small>`}
            </button>`).join('')}
          </div>` : ''}
          ${showTrails ? `<h2 id="trail-title">${WORLD_REWARDS.candy.label}</h2>
          ${trailUnlocked ? '' : '<p>Nach dem Zuckerland</p>'}
          <div class="cosmetic-grid" role="group" aria-labelledby="trail-title">
            ${TRAIL_STYLES.map(({ id, label }) => `<button class="cosmetic-button${this.state.equipped.trail === id ? ' is-selected' : ''}" data-trail="${id}" type="button" aria-pressed="${this.state.equipped.trail === id}" ${trailUnlocked || id === 'rainbow' ? '' : 'disabled'}>${label}</button>`).join('')}
          </div>` : ''}
        </div>
        <button class="round-action" data-action="home" type="button" aria-label="Zurück"><i data-lucide="home"></i></button>
      </div>
    </section>`)
    for (const { id } of accessories) {
      const button = this.root.querySelector<HTMLButtonElement>(`[data-cosmetic="${id}"]`)
      button?.addEventListener('click', () => {
        this.state.equipped[id] = !this.state.equipped[id]
        button.setAttribute('aria-pressed', String(this.state.equipped[id]))
        button.classList.toggle('is-selected', this.state.equipped[id])
        saveState(this.state)
      })
    }
    const trailButtons = this.root.querySelectorAll<HTMLButtonElement>('[data-trail]')
    for (const { id } of TRAIL_STYLES) {
      this.root.querySelector<HTMLButtonElement>(`[data-trail="${id}"]`)?.addEventListener('click', () => {
        this.state.equipped.trail = id
        trailButtons.forEach((button) => {
          const selected = button.dataset.trail === id
          button.setAttribute('aria-pressed', String(selected))
          button.classList.toggle('is-selected', selected)
        })
        saveState(this.state)
      })
    }
    this.root.querySelector<HTMLButtonElement>('[data-action="home"]')?.addEventListener('click', onBack)
    if (rewardWorld) this.root.querySelector<HTMLButtonElement>('.cosmetic-button[aria-pressed="true"], [data-cosmetic]:enabled')?.focus()
  }

  private showPinPrompt(onSuccess: () => void): void {
    this.render(`<section class="screen-overlay adult-screen"><form class="adult-panel"><div class="panel-icon"><i data-lucide="lock-keyhole"></i></div><h1>Elternbereich</h1>${this.pinField('current-password')}<p class="form-error" aria-live="polite"></p><div class="form-actions"><button class="text-button" type="button" data-action="cancel">Zurück</button><button class="text-button primary" type="submit">Öffnen</button></div></form></section>`)
    const form = this.root.querySelector<HTMLFormElement>('form')!
    this.bindPinVisibility(form)
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      const pin = String(new FormData(form).get('pin') ?? '')
      if (await verifyPin(pin, this.state.parent)) onSuccess()
      else this.root.querySelector<HTMLElement>('.form-error')!.textContent = 'Die PIN stimmt nicht.'
    })
    this.root.querySelector<HTMLButtonElement>('[data-action="cancel"]')?.addEventListener('click', () => this.showMenu())
  }

  private showParentPanel(): void {
    this.render(`<section class="screen-overlay adult-screen"><form class="adult-panel parent-settings">
      <h1>Eltern-Einstellungen</h1>
      <label>Spielzeit<select name="timer">${[0, 5, 10, 15, 20].map((value) => `<option value="${value}" ${this.state.parent.timerMinutes === value ? 'selected' : ''}>${value === 0 ? 'Ohne Limit' : `${value} Minuten`}</option>`).join('')}</select></label>
      <label class="tempo-option"><input type="checkbox" name="increasingSpeed" aria-describedby="tempo-hint" ${this.state.parent.increasingSpeed ? 'checked' : ''}> Steigendes Tempo</label>
      <small id="tempo-hint">Das Einhorn wird von Welt zu Welt schneller.</small>
      <button class="text-button danger" type="button" data-action="reset"><i data-lucide="rotate-ccw"></i> Fortschritt löschen</button>
      <div class="form-actions"><button class="text-button" type="button" data-action="cancel">Zurück</button><button class="text-button primary" type="submit">Speichern</button></div>
    </form></section>`)
    const form = this.root.querySelector<HTMLFormElement>('form')!
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      const data = new FormData(form)
      this.state.parent.timerMinutes = Number(data.get('timer'))
      this.state.parent.increasingSpeed = data.has('increasingSpeed')
      clearSessionTimer()
      saveState(this.state)
      this.showMenu()
    })
    this.root.querySelector<HTMLButtonElement>('[data-action="reset"]')?.addEventListener('click', () => {
      this.state.completedWorlds = []
      this.state.totalCollected = 0
      this.state.cosmetics = { wings: false, crown: false }
      this.state.equipped = { ...DEFAULT_GAME_STATE.equipped }
      saveState(this.state)
      this.showParentPanel()
    })
    this.root.querySelector<HTMLButtonElement>('[data-action="cancel"]')?.addEventListener('click', () => this.showMenu())
  }

  private showRestScreen(): void {
    this.stopTimerCheck()
    this.sound.stopMelody()
    if (this.game.scene.isActive('play')) this.game.scene.pause('play')
    this.render(`<section class="screen-overlay rest-screen"><div class="moon">☾</div><h1>Zeit für eine Pause</h1><p>Das Einhorn ruht sich aus.</p><button class="round-action" type="button" data-action="unlock" aria-label="Elternbereich"><i data-lucide="lock-keyhole"></i></button></section>`)
    this.root.querySelector<HTMLButtonElement>('[data-action="unlock"]')?.addEventListener('click', () => this.showPinPrompt(() => {
      clearSessionTimer()
      this.returnHome()
    }))
  }

  private toggleMute(): void {
    this.state.audio.muted = !this.state.audio.muted
    this.sound.setMuted(this.state.audio.muted)
    saveState(this.state)
    const icon = this.root.querySelector<HTMLElement>('[data-action="mute"] svg')
    if (icon) {
      icon.outerHTML = `<i data-lucide="${this.state.audio.muted ? 'volume-x' : 'volume-2'}"></i>`
      createIcons({ icons: ICONS, root: this.root })
    }
  }

  private returnHome(): void {
    this.stopTimerCheck()
    this.sound.stopMelody()
    this.game.scene.stop('play')
    this.game.scene.start('menu')
    this.showMenu()
  }

  private startTimerCheck(): void {
    this.stopTimerCheck()
    this.timerCheck = window.setInterval(() => { this.expired = isSessionExpired(this.deadline) }, 500)
  }

  private stopTimerCheck(): void {
    if (this.timerCheck !== undefined) window.clearInterval(this.timerCheck)
    this.timerCheck = undefined
  }
}
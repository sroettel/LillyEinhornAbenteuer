export class SoundSynth {
  private context?: AudioContext
  private muted: boolean
  private melody: HTMLAudioElement

  constructor(muted: boolean) {
    this.muted = muted
    this.melody = new Audio(`${import.meta.env.BASE_URL}assets/Morning.mp3`)
    this.melody.loop = true
    this.melody.muted = muted
    this.melody.volume = 0.28
  }

  async unlock(): Promise<void> {
    if (!this.context) this.context = new AudioContext()
    if (this.context.state === 'suspended') await this.context.resume()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.melody.muted = muted
  }

  playPickup(): void {
    this.playSequence([659.25, 987.77], 0.09, 0.08)
  }

  playVictory(): void {
    this.playSequence([523.25, 659.25, 783.99, 1046.5], 0.14, 0.12)
  }

  startMelody(): void {
    this.stopMelody()
    this.melody.currentTime = 0
    void this.melody.play().catch(() => undefined)
  }

  stopMelody(): void {
    this.melody.pause()
  }

  destroy(): void {
    this.stopMelody()
    void this.context?.close()
  }

  private playSequence(notes: number[], duration: number, volume: number): void {
    notes.forEach((note, index) => this.playTone(note, duration, volume, index * duration * 0.72))
  }

  private playTone(frequency: number, duration: number, volume: number, delay = 0): void {
    if (!this.context || this.context.state !== 'running' || this.muted) return
    const start = this.context.currentTime + delay
    const oscillator = this.context.createOscillator()
    const gain = this.context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(frequency, start)
    gain.gain.setValueAtTime(volume, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
    oscillator.connect(gain)
    gain.connect(this.context.destination)
    oscillator.start(start)
    oscillator.stop(start + duration)
  }
}
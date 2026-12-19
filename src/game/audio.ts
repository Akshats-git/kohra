import { passingSound } from './traffic'
/** Cabin mix. One looping noise source feeds the tyre, wind and braking filters. */
export class Motor {
  private ctx?: AudioContext
  private engine?: OscillatorNode
  private gain?: GainNode
  private master?: GainNode
  private tyres?: GainNode
  private wind?: GainNode
  private scrub?: GainNode
  private passing?: { filter: BiquadFilterNode; pan: StereoPannerNode; volume: GainNode }
  private noise?: AudioBuffer
  enabled = false

  set(on: boolean) {
    if (!window.AudioContext) return
    if (!this.ctx && on) {
      const ctx = (this.ctx = new AudioContext())
      const master = (this.master = ctx.createGain())
      master.gain.value = 0
      master.connect(ctx.destination)
      this.gain = ctx.createGain()
      this.gain.gain.value = 0
      const osc = (this.engine = ctx.createOscillator())
      const harmonics = new Float32Array([0, 0.78, 0.34, 0.18, 0.25, 0.05, 0.04, 0, 0.025])
      osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics))
      osc.connect(this.gain).connect(master)
      osc.start()

      const noise = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate))
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      const road = ctx.createBufferSource()
      road.buffer = noise
      road.loop = true
      function band(frequency: number, q: number) {
        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.value = frequency
        filter.Q.value = q
        const gain = ctx.createGain()
        gain.gain.value = 0
        road.connect(filter).connect(gain).connect(master)
        return gain
      }
      this.tyres = band(620, 0.85)
      this.wind = band(155, 0.62)
      this.scrub = band(1760, 3.4)
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 1.2
      const volume = ctx.createGain()
      volume.gain.value = 0
      const pan = ctx.createStereoPanner()
      road.connect(filter).connect(volume).connect(pan).connect(master)
      this.passing = { filter, pan, volume }
      road.start()
    }
    if (!this.ctx || !this.master) return
    if (on) void this.ctx.resume()
    this.enabled = on
    this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.015)
  }

  roll(
    speed: number,
    brake = false,
    edge = false,
    throttle = false,
    route?: { metres: number; elapsed: number },
  ) {
    if (!this.ctx || !this.gain || !this.engine) return
    const now = this.ctx.currentTime
    if (this.passing) {
      const sound = route ? passingSound(route.metres, route.elapsed, speed) : null
      this.passing.volume.gain.setTargetAtTime(sound?.gain ?? 0, now, 0.055)
      if (sound) {
        this.passing.pan.pan.setTargetAtTime(sound.pan, now, 0.06)
        this.passing.filter.frequency.setTargetAtTime(sound.frequency, now, 0.06)
      }
    }
    const load = speed / 25
    this.gain.gain.setTargetAtTime(speed > 0 ? (throttle ? 0.095 : 0.048) : 0, now, 0.08)
    this.engine.frequency.setTargetAtTime(30 + speed * 1.9 + (throttle ? 6 : 0), now, 0.09)
    this.wind?.gain.setTargetAtTime(0.38 * load * load, now, 0.18)
    this.tyres?.gain.setTargetAtTime((edge ? 0.32 : 0.13) * load, now, 0.06)
    this.scrub?.gain.setTargetAtTime(brake ? 0.19 * Math.sqrt(load) : 0, now, 0.06)
  }

  impact(speed: number) {
    if (!this.enabled || !this.ctx || !this.master || !this.noise) return
    const ctx = this.ctx
    const burst = ctx.createBufferSource()
    burst.buffer = this.noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(2100, ctx.currentTime)
    filter.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.22)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.2 + (0.48 * speed) / 25, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.52)
    burst.connect(filter).connect(gain).connect(this.master)
    burst.start()
    burst.stop(ctx.currentTime + 0.55)
    this.cue(73, 0.65)
  }

  cue(hz: number, length = 0.16) {
    if (!this.enabled || !this.ctx || !this.master) return
    const ctx = this.ctx
    const osc = ctx.createOscillator(),
      g = ctx.createGain()
    osc.frequency.value = hz
    g.gain.setValueAtTime(0.16, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length)
    osc.connect(g).connect(this.master)
    osc.start()
    osc.stop(ctx.currentTime + length)
  }
}

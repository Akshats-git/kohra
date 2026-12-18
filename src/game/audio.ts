export class Motor {
  ctx?: AudioContext
  private engine?: OscillatorNode
  private gain?: GainNode
  private master?: GainNode
  enabled = false
  set(on: boolean) {
    if (!window.AudioContext) return
    if (!this.ctx && on) {
      const ctx = (this.ctx = new AudioContext())
      this.gain = ctx.createGain()
      this.master = ctx.createGain()
      this.gain.gain.value = 0
      const osc = (this.engine = ctx.createOscillator())
      osc.type = 'triangle'
      osc.frequency.value = 48
      osc.connect(this.gain).connect(this.master).connect(ctx.destination)
      osc.start()
    }
    if (!this.ctx || !this.master) return
    if (on) void this.ctx.resume()
    this.enabled = on
    this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.015)
  }
  roll(speed: number) {
    if (!this.ctx || !this.gain || !this.engine) return
    this.gain.gain.setTargetAtTime(speed > 0 ? 0.07 : 0, this.ctx.currentTime, 0.08)
    this.engine.frequency.setTargetAtTime(34 + speed * 1.8, this.ctx.currentTime, 0.09)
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

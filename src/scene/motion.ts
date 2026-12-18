import { clamp, type Drive } from '../game/drive'

/** Damped body pitch in radians. The camera follows the simulation, never the reverse. */
export class Suspension {
  private pitch = 0
  private rate = 0
  private lastSpeed: number
  private lastTime = 0

  constructor(private drive: Drive) {
    this.lastSpeed = drive.speed
  }

  view(settling: number) {
    const d = this.drive
    const time = d.elapsed + settling
    const dt = clamp(time - this.lastTime, 0, 0.1)
    const speed = d.done ? 0 : d.speed
    const accel = dt > 0 ? clamp((speed - this.lastSpeed) / dt, -5, 3.6) : 0
    if (d.done && this.lastSpeed > 0) this.rate -= speedImpulse(d.speed)
    this.lastSpeed = speed
    this.lastTime = time

    const steps = Math.ceil(dt * 120)
    for (let i = 0; i < steps; i++) {
      this.rate += (((accel * 0.0046 - this.pitch) * 150 - 14 * this.rate) * dt) / steps
      this.pitch += (this.rate * dt) / steps
    }
    const edge = Math.abs(d.lateral) > 1.05
    const bumps = 0.007 * Math.sin(d.metres * 0.52) + 0.003 * Math.cos(d.metres * 1.71)
    const vibration = edge ? 0.009 * Math.sin(d.metres * 4.7) : 0
    const sway = d.steer * Math.min(speed / 13, 1) * Math.exp(-d.sinceSight * 4)
    return {
      pitch: this.pitch,
      roll: -sway * 0.019,
      steer: sway * 0.039,
      height: 1.42 + this.pitch * 0.63 + (bumps + vibration) * Math.min(speed / 15, 1),
    }
  }
}

function speedImpulse(impact: number) {
  return (1.85 * impact) / 25
}

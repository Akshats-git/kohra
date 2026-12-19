import { brakeLabel } from '../game/comparison'
import { stopping, toKmh, type Encounter } from '../game/drive'
import type { Callout } from '../net/protocol'

// Render only recorded inputs. No room, URL, player identity or hypothetical
// slider state is available to the export.
export function driveCard(previous: Encounter, current: Encounter, call: Callout | null) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const context = canvas.getContext('2d')
  if (!context) return null
  const c = context
  const white = '#f5f4e9',
    amber = '#ffc051',
    mint = '#85e6d6',
    grey = '#acc4cf'
  const mono = '500 26px "IBM Plex Mono", monospace'
  const head = (size: number) => '700 ' + size + 'px "Barlow Condensed", sans-serif'
  function text(label: string, x: number, y: number, font: string, color = white, right = false) {
    c.font = font
    c.textAlign = right ? 'right' : 'left'
    c.fillStyle = color
    c.fillText(label, x, y, y === 230 || y === 331 ? 520 : 900)
  }
  function box(x: number, y: number, w: number, h: number, color: string, r = 0) {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function line(x: number, y: number, x2: number, y2: number, color: string, width: number) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x2, y2)
    c.stroke()
  }
  // A misty vanishing point and a pair of lamps in the distance.
  const sky = c.createRadialGradient(820, 254, 0, 820, 254, 620)
  sky.addColorStop(0, '#acc8cb')
  sky.addColorStop(0.34, '#526f7e')
  sky.addColorStop(1, '#081420')
  c.fillStyle = sky
  c.fillRect(0, 0, 1080, 480)
  box(0, 480, 1080, 870, '#081420')
  for (const side of [-1, 1]) {
    line(820, 254, 820 + side * 570, 475, '#dae4da80', 4)
    for (let i = 1; i <= 6; i++) {
      const dx = side * i * i * 13,
        x = 820 + dx,
        y = 254 + i * i * 4
      box(x, y - i * 12, 2 * i, i * 12, '#112637', i)
      box(x, y - i * 12, i * 2, i * 4, amber, i)
    }
  }
  box(772, 175, 106, 99, '#31445095', 6)
  box(777, 181, 96, 58, '#23313c60', 3)
  for (const x of [781, 853]) {
    c.shadowColor = '#ff421b'
    c.shadowBlur = 32
    box(x, 248, 16, 10, '#ff4e2a', 4)
    box(x, 248, 16, 10, '#ff9d61', 4)
  }
  c.shadowBlur = 0
  const mist = c.createLinearGradient(0, 250, 0, 482)
  mist.addColorStop(0, '#08142000')
  mist.addColorStop(1, '#081420')
  c.fillStyle = mist
  c.fillRect(0, 250, 1080, 232)
  const shade = c.createLinearGradient(405, 0, 774, 0)
  shade.addColorStop(0, '#081420')
  shade.addColorStop(1, '#08142000')
  c.fillStyle = shade
  c.fillRect(0, 0, 774, 480)
  text('KOHRA', 64, 94, 'italic 800 54px "Barlow Condensed", sans-serif', amber)
  text('NH 44   /   DELHI', 1016, 90, mono, white, true)
  text('ONE ROAD.', 64, 230, head(110))
  text('TWO DRIVES.', 64, 331, head(110), amber)
  text('FIRST SIGHT', 64, 460, mono, grey)
  text(current.visibility + ' m  /  TRUCK', 1016, 460, mono, grey, true)
  line(64, 485, 1016, 485, '#39515f', 2)
  function attempt(e: Encounter, y: number, label: string) {
    const run = stopping(e)
    const tone = run.hit ? '#ff9376' : mint
    const end = run.at(run.duration).metres
    const x = (metres: number) => 72 + (936 * metres) / e.visibility
    const entry = Math.round(toKmh(e.speed))
    text(label + '  /  ' + entry + ' km/h', 64, y, mono, grey)
    text(brakeLabel(e), 1016, y, mono, grey, true)
    text(
      run.hit
        ? 'IMPACT AT ' + Math.round(toKmh(run.impact)) + ' KM/H'
        : run.margin.toFixed(1) + ' M CLEAR',
      64,
      y + 83,
      head(76),
      tone,
    )
    box(72, y + 131, 936, 16, '#233847')
    const coast = e.reaction === null ? end : Math.min(end, e.speed * e.reaction)
    box(72, y + 131, x(coast) - 72, 16, grey)
    box(x(coast), y + 131, x(end) - x(coast), 16, amber)
    box(1005, y + 108, 6, 62, white)
    box(x(end) - 12, y + 127, 24, 24, tone, 12)
  }
  attempt(previous, 553, 'LAST DRIVE')
  attempt(current, 819, 'THIS DRIVE')
  for (const [i, color] of [grey, amber].entries()) {
    box(64 + 252 * i, 1054, 37, 12, color)
    text(i ? 'Braking' : 'Coasting', 118 + 252 * i, 1069, mono)
  }
  box(64, 1124, 952, 102, '#142a37', 18)
  const message =
    call && call.lead !== undefined
      ? call.text + '  /  ' + call.lead.toFixed(1) + ' s before sight'
      : 'Two recorded attempts on the same road'
  text(message, 94, 1186, mono, mint)
  text('Game simulation only. No real-world speed advice.', 64, 1290, mono, grey)
  return canvas.toDataURL('image/png')
}

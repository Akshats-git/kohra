import { points, score, stops, type TripView } from '../game/trip'

// The final itinerary is enough to render the card on either device.
export function tripCard({ history, route }: Pick<TripView, 'history' | 'route'>, title: string) {
  if (!route || history.length !== stops.length) return null
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const c = ctx
  const amber = '#ffc055',
    ink = '#081925',
    white = '#fcf6e4',
    teal = '#91e6ce',
    gray = '#a9c3cf'
  const head = (size: number) => '700 ' + size + 'px "Barlow Condensed",sans-serif'
  const mono = '500 27px "IBM Plex Mono",monospace'
  function text(
    label: string,
    x: number,
    y: number,
    font: string,
    color = white,
    right = false,
    w = 950,
  ) {
    c.font = font
    c.textAlign = right ? 'right' : 'left'
    c.fillStyle = color
    c.fillText(label, x, y, w)
  }
  function rect(x: number, y: number, w: number, h: number, color: string) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function disk(x: number, y: number, r: number, color: string) {
    c.beginPath()
    c.arc(x, y, r, 0, 2 * Math.PI)
    c.fillStyle = color
    c.fill()
  }
  const sky = c.createLinearGradient(0, 0, 0, 610)
  sky.addColorStop(0, '#112634')
  sky.addColorStop(0.45, '#506d76')
  sky.addColorStop(0.81, '#eda469')
  sky.addColorStop(1, '#f9ce8a')
  c.fillStyle = sky
  c.fillRect(0, 0, 1080, 610)
  disk(856, 386, 148, '#ffbd6960')
  disk(856, 386, 116, '#ffe59a')
  // Arch, stepped crown, avenue lamps and the last stretch into Delhi.
  const stone = '#553f39'
  c.fillStyle = stone
  c.fill(new Path2D('M648 570V307H914V570H844V445A63 63 0 0 0 718 445V570Z'))
  rect(637, 299, 288, 18, stone)
  rect(663, 259, 236, 41, stone)
  rect(655, 249, 252, 11, stone)
  rect(704, 230, 154, 19, stone)
  rect(735, 222, 92, 8, stone)
  rect(637, 311, 288, 7, '#301f24')
  rect(641, 356, 280, 7, '#34262a')
  text('I N D I A', 730, 348, 'bold 21px serif', '#d99f69')
  for (const x of [646, 841]) {
    rect(x, 394, 75, 7, '#382829')
    rect(x, 507, 75, 23, '#35252a')
    rect(x + 57, 367, 6, 131, '#985e42')
  }
  for (let layer = 0; layer < 3; layer++) {
    const tone = ['#764f42', '#453b3c', '#1b2c33'][layer]
    for (let i = 0; i < 46; i++) {
      const x = i * 25
      const y = 511 + layer * 23
      const r = 12 + Math.cos(i * 37 + layer) * 9 + Math.abs(x - 780) * 0.07
      disk(x, y, r, tone)
      rect(x - 15, y, 30, 600 - y, tone)
    }
  }
  rect(0, 565, 1080, 785, ink)
  c.fillStyle = '#23323a'
  c.fill(new Path2D('M749 554H800L1080 706H289Z'))
  for (let i = 1; i < 5; i++) {
    const x = 777 - 13 * i * i,
      y = 552 + 5 * i * i,
      h = 32 * i
    rect(x, y - h, 6, h, ink)
    c.shadowColor = '#ffb14a'
    c.shadowBlur = 25
    disk(x + 3, y - h, 3 * i, amber)
    c.shadowBlur = 0
    rect(x + 12, y, 5, 3, amber)
  }
  const shade = c.createLinearGradient(0, 505, 0, 710)
  shade.addColorStop(0, '#08192500')
  shade.addColorStop(1, ink)
  c.fillStyle = shade
  c.fillRect(0, 505, 1080, 205)
  const fade = c.createLinearGradient(0, 0, 692, 0)
  fade.addColorStop(0, ink)
  fade.addColorStop(0.57, '#081925bc')
  fade.addColorStop(1, '#08192500')
  c.fillStyle = fade
  c.fillRect(0, 0, 700, 710)
  text('KOHRA', 66, 100, 'italic 800 64px "Barlow Condensed",sans-serif', amber)
  text('NH 44   /   DELHI', 1014, 96, mono, white, true)
  text('ROAD TRIP   /   TEAM SCORE', 66, 236, mono, teal)
  text(String(score(history)) + '/12', 60, 461, head(254))
  text(title.toUpperCase(), 66, 569, head(83), amber, false, 471)
  const names = ['LEG', 'OBSTACLE', 'SIGNS', 'STOP', 'PTS']
  const cols = [66, 304, 626, 840, 1014]
  names.forEach((name, i) => text(name, cols[i], 758, mono, gray, i >= 2))
  for (const [i, stamp] of history.entries()) {
    const y = 846 + i * 92
    rect(66, y - 61, 948, 2, '#294352')
    text(stops[i], cols[0], y, head(48))
    text(stamp.hazard, cols[1], y, head(42), gray)
    text(stamp.marks.filter((m) => m === 1).length + '/2', cols[2], y, head(45), white, true)
    text(stamp.clear ? 'Clear' : 'Hit', cols[3], y, head(45), stamp.clear ? teal : '#ff9876', true)
    text('+' + points(stamp), cols[4], y, head(45), amber, true)
  }
  rect(66, 1094, 948, 2, '#57717c')
  text('PLAY OUR ROUTE', 66, 1179, head(54), white)
  text('Enter the code in Road trip', 66, 1235, mono, gray)
  rect(716, 1140, 298, 128, amber)
  c.font = head(90)
  c.textAlign = 'center'
  c.fillStyle = ink
  c.fillText(route, 865, 1235, 238)
  return canvas.toDataURL('image/png')
}

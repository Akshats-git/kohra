import { pictograms } from '../game/marks'
import type { SymbolName } from '../game/trip'
import { paint } from './paint'

export function laneBoard(name: SymbolName) {
  return paint(768, 420, (c) => {
    const enamel = c.createLinearGradient(0, 0, 0, 420)
    enamel.addColorStop(0, '#087461')
    enamel.addColorStop(1, '#073b3d')
    c.fillStyle = enamel
    c.fillRect(0, 0, 768, 420)
    c.strokeStyle = c.fillStyle = '#f7f3dd'
    c.lineWidth = 10
    c.strokeRect(14, 14, 740, 392)
    c.lineJoin = c.lineCap = 'round'
    c.save()
    c.translate(65, 58)
    c.scale(9, 9)
    c.lineWidth = 2
    c.stroke(new Path2D(pictograms[name]))
    c.restore()
    c.font = 'bold 127px sans-serif'
    c.fillText(name, 320, 212, 385)
    c.lineWidth = 22
    c.stroke(new Path2D('M384 275V364M325 312L384 364L443 312'))
  })
}

export function busBack() {
  return paint(640, 720, (c) => {
    const body = c.createLinearGradient(0, 0, 0, 720)
    body.addColorStop(0, '#b45a19')
    body.addColorStop(0.22, '#f2ae38')
    body.addColorStop(0.68, '#db861c')
    body.addColorStop(1, '#6c3216')
    c.fillStyle = body
    c.fillRect(0, 0, 640, 720)
    const band = (color: string, y: number, h: number) => {
      c.fillStyle = color
      c.fillRect(0, y, 640, h)
    }
    band('#202327', 84, 290)
    for (let i = 0; i < 2; i++) {
      const x = 22 + i * 302
      const glass = c.createLinearGradient(0, 88, 0, 351)
      glass.addColorStop(0, '#345066')
      glass.addColorStop(1, '#101924')
      c.fillStyle = glass
      c.fillRect(x, 104, 291, 245)
      c.fillStyle = '#0a1119'
      for (let j = 0; j < 3; j++) {
        c.beginPath()
        c.roundRect(x + 9 + j * 93, 238 + j * 4, 75, 111, 15)
        c.fill()
      }
      c.fillStyle = '#cfedff18'
      c.fill(new Path2D(`M${x + 95} 104h90l-85 245h-90Z`))
      c.fillStyle = '#fa4126'
      c.fillRect(x + 5, 25, 40, 22)
      c.fillRect(x + 245, 25, 40, 22)
    }
    band('#271e1a', 380, 10)
    band('#fae0ad', 392, 12)
    c.textAlign = 'center'
    c.fillStyle = '#292124'
    c.font = '900 54px sans-serif'
    c.fillText('SCHOOL BUS', 320, 67)
    c.font = 'bold 37px sans-serif'
    c.fillText('KEEP  DISTANCE', 320, 475)
    for (let j = 0; j < 8; j++) {
      c.fillStyle = '#472b23'
      c.fillRect(138, 502 + j * 13, 364, 8)
      c.fillStyle = '#de9b4a'
      c.fillRect(138, 510 + j * 13, 364, 3)
    }
    band('#20272b', 655, 65)
    band('#888478', 658, 6)
    c.fillStyle = '#ffd445'
    c.fillRect(230, 616, 180, 53)
    c.fillStyle = '#1d1a12'
    c.font = 'bold 26px monospace'
    c.fillText('DL 01 7044', 320, 651)
    for (const x of [37, 524]) {
      c.fillStyle = '#251818'
      c.fillRect(x, 489, 79, 140)
      for (let j = 0; j < 3; j++) {
        c.fillStyle = ['#ffa826', '#e11910', '#e5e6d4'][j]
        c.fillRect(x + 6, 495 + j * 44, 67, 38)
      }
    }
  })
}

export function barrier() {
  return paint(1024, 384, (c) => {
    c.fillStyle = '#271b1d'
    c.fillRect(0, 0, 1024, 384)
    for (let i = -2; i < 13; i++) {
      c.fillStyle = i % 2 ? '#f15125' : '#fff1cd'
      c.fill(new Path2D(`M${i * 94} 6h94l-165 370h-94Z`))
    }
    c.fillStyle = '#2c1c1a'
    c.fillRect(96, 82, 832, 220)
    c.fillStyle = '#ffc047'
    c.fillRect(106, 92, 812, 200)
    c.textAlign = 'center'
    c.font = '900 95px sans-serif'
    c.fillStyle = '#291914'
    c.fillText('ROAD WORKS', 512, 228, 755)
  })
}

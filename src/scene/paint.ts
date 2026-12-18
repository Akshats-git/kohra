import * as T from 'three'

function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function halo() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [at, a] of [
      [0, 1],
      [0.045, 0.88],
      [0.13, 0.42],
      [0.36, 0.14],
      [0.7, 0.037],
      [1, 0],
    ])
      g.addColorStop(at, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}

export function cargo() {
  return paint(640, 800, (c) => {
    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const mark = (s: string, x: number, y: number, size: number, color: string) => {
      c.textAlign = 'center'
      c.font = '900 ' + size + 'px sans-serif'
      c.fillStyle = color
      c.fillText(s, x, y)
    }
    const metal = c.createLinearGradient(0, 0, 0, 800)
    metal.addColorStop(0, '#181f24')
    metal.addColorStop(0.65, '#51332b')
    metal.addColorStop(1, '#181b1c')
    c.fillStyle = metal
    c.fillRect(0, 0, 640, 800)
    for (let i = 0; i < 13; i++) {
      rect(i * 50, 9, 7, 620, '#0a131987')
      rect(i * 50 + 8, 9, 4, 620, '#dba67925')
    }
    for (const x of [20, 328]) {
      rect(x, 34, 292, 602, '#171921')
      rect(x + 5, 39, 282, 592, '#664330')
      rect(x + 10, 44, 272, 582, '#3d3029')
      for (let y = 53; y < 600; y += 43) {
        rect(x + 10, y, 272, 34, '#2a2825')
        rect(x + 10, y + 34, 270, 3, '#93795742')
      }
      rect(x + 12, 231, 267, 195, '#385052')
      rect(x + 12, 246, 267, 6, '#e58b45')
      rect(x + 12, 401, 267, 6, '#e58b45')
      mark(x < 100 ? 'HORN' : 'PLEASE', x + 145, 344, x < 100 ? 72 : 57, '#e7ce99')
      mark('◆  ✦  ◆', x + 145, 389, 32, '#dda35b')
      for (const dx of [24, 251]) {
        rect(x + dx, 53, 12, 570, '#13191a')
        rect(x + dx + 3, 53, 4, 570, '#967966')
        for (const y of [90, 204, 464, 566]) rect(x + dx - 8, y, 27, 14, '#6a6155')
      }
    }
    for (const x of [4, 623]) rect(x, 8, 13, 609, '#c64326')
    for (const y of [16, 640]) {
      rect(10, y, 620, 10, '#d9562b')
      for (let i = 0; i < 10; i++) rect(17 + 62 * i, y, 36, 10, '#d4ac62')
    }
    for (const x of [95, 451]) {
      const grd = c.createRadialGradient(x + 48, 143, 3, x + 48, 143, 50)
      grd.addColorStop(0, '#c7622b')
      grd.addColorStop(0.65, '#9c3325')
      grd.addColorStop(1, '#452d28')
      c.fillStyle = grd
      c.beginPath()
      c.moveTo(x + 48, 90)
      c.lineTo(x, 177)
      c.lineTo(x + 96, 177)
      c.closePath()
      c.fill()
    }
    rect(0, 666, 640, 134, '#151519')
    rect(245, 677, 150, 46, '#f0a53e')
    mark('HR 38  2041', 320, 710, 22, '#191b19')
    rect(10, 748, 620, 43, '#d1a764')
    for (let i = 0; i < 12; i++) {
      const x = i * 52 + 12
      c.fillStyle = '#a83424'
      c.beginPath()
      c.moveTo(x, 748)
      c.lineTo(x + 24, 748)
      c.lineTo(x + 48, 791)
      c.lineTo(x + 23, 791)
      c.fill()
    }
  })
}

export function sign() {
  return paint(720, 360, (c) => {
    c.fillStyle = '#064e47'
    c.fillRect(0, 0, 720, 360)
    c.strokeStyle = '#b9dbc8'
    c.lineWidth = 9
    c.strokeRect(12, 12, 696, 336)
    c.fillStyle = '#dbdbc5'
    c.font = 'bold 96px sans-serif'
    c.fillText('DELHI', 62, 159)
    c.font = 'bold 50px sans-serif'
    c.fillText('48 km', 68, 274)
    c.fillStyle = '#dab449'
    c.fillRect(307, 208, 164, 72)
    c.font = 'bold 38px sans-serif'
    c.fillStyle = '#152b24'
    c.fillText('NH 44', 322, 258)
    c.lineWidth = 23
    c.beginPath()
    c.moveTo(590, 274)
    c.lineTo(590, 87)
    c.moveTo(519, 158)
    c.lineTo(590, 87)
    c.lineTo(661, 158)
    c.stroke()
  })
}

export function tree() {
  return paint(256, 352, (c) => {
    let seed = 19
    function rand() {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    c.fillStyle = '#0a141d'
    c.strokeStyle = '#0a141d'
    c.fillRect(123, 136, 10, 216)
    for (let i = 0; i < 60; i++) {
      const x = 40 + rand() * 176,
        y = 55 + rand() * 146 + Math.abs(x - 128) * 0.26
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(128, 303 - rand() * 60)
      c.lineTo(x, y)
      c.stroke()
      for (let j = 0; j < 32; j++) {
        c.beginPath()
        c.arc(x + rand() * 55 - 27, y + rand() * 67 - 33, rand() * 11 + 2, 0, Math.PI * 2)
        c.fill()
      }
    }
  })
}

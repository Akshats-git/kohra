import * as T from 'three'

export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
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

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

// Shared mipmapped noise keeps wet-road highlights stable in the distance.
export function noiseMap() {
  const rand = seeded(72)
  const data = Uint8Array.from({ length: 256 * 256 }, () => rand() * 256)
  const texture = new T.DataTexture(data, 256, 256, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.needsUpdate = true
  return texture
}

export function tree(seed: number) {
  return paint(512, 640, (c) => {
    const random = seeded(seed)
    const color = ['#0b1820', '#0d1c22', '#112329', '#17272a']
    c.lineCap = 'round'
    function branch(x: number, y: number, len: number, angle: number, depth: number) {
      const dx = x + len * Math.sin(angle)
      const dy = y - len * Math.cos(angle)
      c.strokeStyle = '#0b1218'
      c.lineWidth = 1 + depth ** 2 * 0.67
      c.beginPath()
      c.moveTo(x, y)
      c.quadraticCurveTo((x + dx) / 2 + len * (random() - 0.5) * 0.24, (y + dy) / 2, dx, dy)
      c.stroke()
      if (depth > 0) {
        for (const s of [-1, 0, 1])
          branch(
            dx,
            dy,
            len * (0.51 + random() * 0.2),
            angle * 0.75 + s * (0.23 + random() * 0.61),
            depth - 1,
          )
      } else {
        c.fillStyle = color[Math.floor(random() * color.length)]
        for (let i = 0; i < 58; i++) {
          const r = 39 * Math.sqrt(random())
          const t = random() * Math.PI * 2
          const w = 2 + random() * (12 - r * 0.22)
          c.fillRect(dx + r * Math.cos(t), dy + r * Math.sin(t), w, w * 0.76)
        }
      }
    }
    branch(256, 651, 178, 0.01, 5)
    // Low wild grass and brush cover the base of each trunk.
    for (let i = 0; i < 1800; i++) {
      const x = random() * 512
      const y = 635 - random() * (28 + 18 * Math.sin(x * 0.033))
      c.fillStyle = color[i % 3]
      c.fillRect(x, y, random() * 8, 650 - y)
    }
  })
}

export function chevron() {
  return paint(128, 164, (c) => {
    c.fillStyle = '#11171b'
    c.fillRect(0, 0, 128, 164)
    c.fillStyle = '#f4ae36'
    c.fillRect(4, 4, 120, 156)
    c.fillStyle = '#181c20'
    c.beginPath()
    c.moveTo(12, 10)
    c.lineTo(67, 10)
    c.lineTo(118, 82)
    c.lineTo(67, 154)
    c.lineTo(12, 154)
    c.lineTo(63, 82)
    c.fill()
  })
}

export function advisory() {
  return paint(640, 192, (c) => {
    c.fillStyle = '#495157'
    c.fillRect(0, 0, 640, 192)
    c.fillStyle = '#091218'
    c.fillRect(6, 6, 628, 180)
    c.fillStyle = '#ffc047'
    c.textAlign = 'center'
    c.font = 'bold 87px monospace'
    c.shadowBlur = 16
    c.shadowColor = '#ff7600'
    c.fillText('FOG AHEAD', 320, 124)
    c.shadowBlur = 0
    c.fillStyle = '#080e17aa'
    for (let i = 10; i < 630; i += 6) c.fillRect(i, 10, 1, 172)
    for (let i = 10; i < 180; i += 6) c.fillRect(10, i, 620, 1)
  })
}

export function verge() {
  return paint(512, 192, (c) => {
    const rand = seeded(412)
    for (let i = 0; i < 3900; i++) {
      const x = rand() * 512
      const h = (81 + 37 * Math.cos(x * 0.039) + 38 * Math.sin(x * 0.012)) * (0.38 + 0.62 * rand())
      const lean = (rand() - 0.37) * 0.5 * h
      c.strokeStyle = ['#0e1d22', '#1a2b2a', '#1a2420', '#2b3832'][i % 4]
      c.lineWidth = rand() * 3 + 0.5
      c.beginPath()
      c.moveTo(x, 192)
      c.quadraticCurveTo(x, 192 - h * 0.64, x + lean, 192 - h)
      c.stroke()
    }
    const shade = c.createLinearGradient(0, 0, 0, 192)
    shade.addColorStop(0, '#13222a00')
    shade.addColorStop(1, '#040f18f9')
    c.globalCompositeOperation = 'source-atop'
    c.fillStyle = shade
    c.fillRect(0, 0, 512, 192)
  })
}

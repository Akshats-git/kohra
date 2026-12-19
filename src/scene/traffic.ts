import * as T from 'three'
import { trafficPosition } from '../game/traffic'
import { centre, heading, type Road } from '../game/drive'

// The opposing carriageway runs along the far side of the median. These
// vehicles head towards +Z. The origin is the middle of the front bumper.
export function passingVehicle(van: boolean, halo: T.Texture) {
  const group = new T.Group()
  const positions: number[] = [],
    colors: number[] = []
  const paint = van ? '#aa8260' : '#70899c'
  const glass = '#152631'
  const roof = van ? 2.46 : 1.74
  const half = van ? 1.04 : 0.94
  const length = van ? 5.6 : 4.45
  type Point = [number, number, number]
  // Batch the bodywork, glazing, grille and wheels into one opaque mesh.
  function face(col: string, a: Point, b: Point, c: Point, d: Point, shade = 1) {
    const color = new T.Color(col).multiplyScalar(shade)
    for (const point of [a, b, c, a, c, d]) {
      positions.push(...point)
      colors.push(color.r, color.g, color.b)
    }
  }
  function front(color: string, x: number, y: number, w: number, h: number, z: number) {
    face(color, [x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z])
  }
  const hood = van ? 0.52 : 1.32
  const glassTop = hood + (van ? 0.43 : 0.79)
  front(paint, -half, 0.32, half * 2, 0.74, 0)
  front('#101921', -half, 0.32, half * 2, 0.17, 0.015)
  front('#24313a', -0.49, 0.66, 0.98, 0.34, 0.02)
  for (let i = 0; i < 3; i++) front('#788d96', -0.46, 0.72 + i * 0.1, 0.92, 0.025, 0.025)
  front('#e6e3cc', -0.25, 0.43, 0.5, 0.135, 0.035)
  face(paint, [-half, 1.06, 0], [half, 1.06, 0], [half, 1.13, -hood], [-half, 1.13, -hood], 1.4)
  face(
    glass,
    [-half, 1.13, -hood],
    [half, 1.13, -hood],
    [half - 0.12, roof, -glassTop],
    [0.12 - half, roof, -glassTop],
  )
  face(
    paint,
    [0.12 - half, roof, -glassTop],
    [half - 0.12, roof, -glassTop],
    [half - 0.12, roof, -length],
    [0.12 - half, roof, -length],
    1.4,
  )
  for (const sign of [-1, 1]) {
    const x = half * sign
    const side = (
      start: number,
      end: number,
      low: number,
      high: number,
      color: string,
      offset = 0,
    ) => {
      const u = x + offset * sign
      face(color, [u, low, -start], [u, high, -start], [u, high, -end], [u, low, -end], 0.63)
    }
    side(0, length, 0.32, 1.13, paint)
    side(0.1, length, 0.42, 0.53, '#152331', 0.006)
    side(hood, length, 1.13, roof, paint)
    side(glassTop - 0.22, glassTop + 0.85, 1.19, roof - 0.09, glass, 0.012)
    if (!van) side(glassTop + 0.92, length - 0.2, 1.19, roof - 0.09, glass, 0.012)
    else side(glassTop + 0.94, length - 0.12, 1.3, roof - 0.15, '#886247', 0.012)
    front('#263643', sign * 0.99 - 0.1, 1.17, 0.2, 0.12, -hood)
    front('#ffb452', sign * 0.885 - 0.05, 0.8, 0.1, 0.2, 0.035)
    front('#fff3d9', sign * 0.692 - 0.14, 0.817, 0.28, 0.15, 0.04)
    for (const z of [-0.88, 0.9 - length]) {
      for (const radius of [0.38, 0.2]) {
        const u = x + sign * (radius === 0.38 ? 0.02 : 0.03)
        const point = (t: number): Point => [
          u,
          0.38 + radius * Math.sin(t),
          z + radius * Math.cos(t),
        ]
        for (let j = 0; j < 12; j++) {
          const a = point((j * Math.PI) / 6)
          face(
            radius === 0.38 ? '#0a1015' : '#475760',
            [u, 0.38, z],
            a,
            point(((j + 1) * Math.PI) / 6),
            [u, 0.38, z],
          )
        }
      }
    }
  }
  const body = new T.BufferGeometry()
  body.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  body.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  group.add(new T.Mesh(body, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })))
  const lamps: T.SpriteMaterial[] = []
  for (const side of [-1, 1]) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: van ? '#ffdb99' : '#d8f0ff',
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    )
    sprite.position.set(side * 0.692, 0.9, 0.12)
    sprite.scale.set(5.8, 4.1, 1)
    lamps.push(sprite.material)
    group.add(sprite)
  }
  const light = new T.Vector3()
  function update(road: Road, elapsed: number, metres: number, range: number, enabled: boolean) {
    const m = trafficPosition(van, elapsed)
    const distance = m - metres
    group.visible = enabled && distance > -length && distance < 2.2 * range
    if (!group.visible) {
      light.set(0, 0, 0)
      return
    }
    const x = centre(road, m) + 10.25
    group.position.set(x, 0, -m)
    group.rotation.y = -Math.atan(heading(road, m))
    const strength = Math.exp(-1.95 * (distance / range) ** 2)
    for (const lamp of lamps) lamp.opacity = 1.19 * strength
    light.set(x, m, strength)
  }
  return { group, light, update }
}

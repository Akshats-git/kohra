import * as T from 'three'
import { centre, heading, type Drive } from '../game/drive'
import { cargo, halo, sign, tree } from './paint'
import asphalt from './asphalt.frag?raw'
import sky from './sky.frag?raw'

const vertexShader = `
varying vec3 world;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

/** The camera drives down negative Z. The ground and roadside share the same centreline. */
export function highway(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(62, 1, 0.09, 560)
  const fog = new T.FogExp2(0x597482, 0.021)
  scene.fog = fog
  let aspect = 1
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    aspect = w / Math.max(h, 1)
    camera.aspect = aspect
    renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio, Math.sqrt(2350000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  const uniforms = {
    skyLine: { value: new T.Vector3(0.349, 0.455, 0.51) },
    truck: { value: 0 },
    range: { value: 0 },
    bend: { value: 1 },
    time: { value: 0 },
    lamps: { value: 0 },
    beacon: { value: 1 },
  }
  const shell = new T.Mesh(
    new T.SphereGeometry(300, 32, 24),
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: sky,
      uniforms,
      side: T.BackSide,
      depthWrite: false,
    }),
  )
  const pavement = new T.Mesh(
    new T.PlaneGeometry(420, 960),
    new T.ShaderMaterial({ vertexShader, fragmentShader: asphalt, uniforms }),
  )
  pavement.rotation.x = -Math.PI / 2
  pavement.position.z = -270
  scene.add(shell, pavement)
  const glowMap = halo()
  function glow(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    size: number,
    color: string,
    strength: number,
    ratio = 1,
  ) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap,
        color,
        opacity: strength,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fog: false,
      }),
    )
    sprite.scale.set(size, size * ratio, 1)
    sprite.position.set(x, y, z)
    parent.add(sprite)
    return sprite
  }
  const cube = new T.BoxGeometry()
  function box(
    parent: T.Object3D,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) {
    const mesh = new T.Mesh(cube, new T.MeshBasicMaterial({ color }))
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const plane = new T.PlaneGeometry()
  function panel(
    parent: T.Object3D,
    map: T.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
  ) {
    const mesh = new T.Mesh(
      plane,
      new T.MeshBasicMaterial({ map, alphaTest: 0.4, side: T.DoubleSide }),
    )
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, 1)
    parent.add(mesh)
    return mesh
  }
  const truck = new T.Group()
  scene.add(truck)
  box(truck, 0, 2.16, -3.5, 2.65, 3.27, 6.94, '#171d24')
  box(truck, 0, 1.65, -8, 2.48, 2.66, 2.2, '#673829')
  box(truck, 0, 3.83, -3.55, 2.53, 0.15, 6.85, '#19272c')
  panel(truck, cargo(), 0, 2.19, 0.01, 2.67, 3.32)
  const blinkers: T.Sprite[] = []
  for (const s of [-1, 1]) {
    for (const z of [-0.63, -1.82, -7.84]) {
      box(truck, s * 1.01, 0.47, z, 0.54, 0.94, 0.9, '#080f15')
    }
    box(truck, s * 0.97, 0.91, 0.035, 0.59, 0.2, 0.04, '#6e1116')
    box(truck, s * 0.97, 0.92, 0.065, 0.4, 0.12, 0.04, '#ff4424')
    glow(truck, s * 0.97, 0.92, 0.16, 2.8, '#ff1606', 1.4)
    glow(truck, s * 0.97, 0.92, 0.2, 5.4, '#ff2c0a', 0.55, 0.11)
    blinkers.push(glow(truck, s * 1.22, 0.9, 0.24, 1.45, '#ff8a14', 1.4))
    glow(truck, s * 1.2, 3.75, 0.18, 0.7, '#ff3c0b', 1.5)
    for (let j = 0; j < 6; j++) box(truck, 1.334 * s, 1, -j - 1, 0.02, 0.1, 0.42, '#e7a54e')
  }
  const signGroup = new T.Group()
  scene.add(signGroup)
  panel(signGroup, sign(), 0, 4.05, 0, 4.8, 2.4)
  box(signGroup, 1.71, 1.9, -0.12, 0.16, 4.1, 0.16, '#516369')

  // Reuse a single draw call per material for the guardrails, posts, and trees.
  const roadGroup = new T.Group()
  scene.add(roadGroup)
  const foliage = tree()
  const lamps: { sprite: T.Sprite; distance: number; brightness: number }[] = []
  let direction = 0
  function rebuild(road: Drive['road']) {
    for (const item of roadGroup.children) {
      if (item instanceof T.InstancedMesh) item.dispose()
      if (item instanceof T.InstancedMesh || item instanceof T.Sprite) item.material.dispose()
    }
    roadGroup.clear()
    lamps.length = 0
    direction = road.direction
    const proto = new T.Object3D()
    const bins = new Map<string, T.Matrix4[]>()
    function instance(
      color: string,
      x: number,
      y: number,
      m: number,
      w: number,
      h: number,
      d: number,
      yaw = 0,
    ) {
      proto.position.set(x + centre(road, m), y, -m)
      proto.rotation.y = yaw
      proto.scale.set(w, h, d)
      proto.updateMatrix()
      if (!bins.has(color)) bins.set(color, [])
      bins.get(color)!.push(proto.matrix.clone())
    }
    for (let i = -2; i < 121; i++) {
      const m = i * 4
      for (const side of [-1, 1]) {
        const x = side === -1 ? -2.98 : 6.65
        const tilt = -heading(road, m)
        instance('#44545a', x, 0.58, m, 0.105, 0.23, 4.09, tilt)
        instance('#809298', x, 0.69, m, 0.115, 0.035, 4.1, tilt)
        instance('#18252e', x, 0.316, m, 0.14, 0.63, 0.17)
        if (i % 2 === 0) {
          instance('#1a262d', x, 0.89, m, 0.105, 0.52, 0.1)
          instance(side === 1 ? '#f27444' : '#fff0ba', x, 1.04, m, 0.11, 0.16, 0.12)
          instance('#eee6bc', x - side * 0.91, 0.018, m, 0.105, 0.04, 0.13)
        }
        const scale = 5 + Math.sin(i * 76 + side) * 1.9
        instance(
          'leaves',
          x + side * (7 + 4 * Math.cos(i * 13)),
          scale * 0.64,
          m,
          scale,
          scale * 1.32,
          1,
        )
      }
    }
    for (let i = 0; i < 20; i++) {
      const m = i * 26 + 11
      instance('#1c2931', -3.9, 4.1, m, 0.12, 8.2, 0.12)
      instance('#243039', -2.94, 8.18, m, 2.04, 0.095, 0.15)
      instance('#ffc17c', -1.78, 8.1, m, 0.82, 0.14, 0.36)
      const x = centre(road, m) - 1.78
      for (const [size, brightness, ratio] of [
        [14, 0.62, 1],
        [3.6, 1.3, 1],
        [6, 0.82, 0.11],
      ]) {
        lamps.push({
          sprite: glow(roadGroup, x, 8.03, -m + 0.23, size, '#ffae56', brightness, ratio),
          distance: m,
          brightness,
        })
      }
      instance('#63615a', 7.2, 3.2, m + 12, 0.14, 6.45, 0.14)
      instance('#2a353b', 7.2, 6.22, m + 12, 1.4, 0.13, 0.2)
    }
    for (const [key, matrices] of bins) {
      const leaves = key === 'leaves'
      const mat = new T.MeshBasicMaterial(
        leaves ? { map: foliage, alphaTest: 0.44 } : { color: key },
      )
      const mesh = new T.InstancedMesh(leaves ? plane : cube, mat, matrices.length)
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.computeBoundingSphere()
      roadGroup.add(mesh)
    }
  }
  function draw(d: Drive, home: boolean, time: number) {
    const road = d.road
    if (direction !== road.direction) rebuild(road)
    const wide = aspect > 1.06
    const m = home ? 0 : d.metres
    const range = home ? 69 : d.visibility
    const x = centre(road, m) + (home ? -1.2 : d.lateral)
    const truckZ = home ? (wide ? 12 : 16) : road.truck
    const wave = Math.sin(time * 5.8) > 0.05 ? 1 : 0.16
    const canSee = home || !!d.sight
    truck.visible = canSee
    blinkers.forEach((s) => (s.material.opacity = wave * 1.5))
    truck.position.set(centre(road, truckZ), 0, -truckZ)
    const signZ = home ? (wide ? 19 : 25) : 72
    signGroup.position.set(centre(road, signZ) + 5.65, 0, -signZ)
    signGroup.rotation.y = -0.16
    for (const l of lamps) {
      const z = (l.distance - m) / range
      l.sprite.material.opacity = l.brightness * Math.exp(-z * z * 2.6)
    }
    uniforms.time.value = time
    uniforms.lamps.value = wave
    uniforms.beacon.value = Number(canSee)
    uniforms.bend.value = direction
    uniforms.truck.value = truckZ
    uniforms.range.value = range
    fog.density = 1.22 / range
    const bob = home ? 0.007 : Math.min(d.speed / 1100, 0.021)
    camera.position.set(x, (home ? 1.19 : 1.42) + Math.sin(time * 8) * bob, -m + (home ? 0 : 0.92))
    const look = home ? (wide ? -0.22 : 0.07) : heading(road, m) + d.steer * 0.039
    camera.fov = home ? (wide ? 53 : 62) : wide ? 61 : 77
    camera.updateProjectionMatrix()
    camera.rotation.order = 'YXZ'
    camera.rotation.set(
      home ? (wide ? 0.014 : canvas.clientHeight < 665 ? -0.22 : -0.17) : -0.068,
      -Math.atan(look),
      home ? 0 : -d.steer * 0.018,
    )
    shell.position.copy(camera.position)
    renderer.render(scene, camera)
  }
  function dispose() {
    observer.disconnect()
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        if (o instanceof T.InstancedMesh) o.dispose()
        if (o instanceof T.Mesh) o.geometry.dispose()
        o.material.map?.dispose()
        o.material.dispose()
      }
    })
    renderer.dispose()
  }
  return { draw, dispose }
}

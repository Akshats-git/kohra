import { gates, type SymbolName } from '../game/trip'
import { barrier, busBack, laneBoard } from './tripPaint'
import * as T from 'three'
import type { SplitFrame } from '../game/comparison'
import { passingVehicle } from './traffic'
import { Suspension } from './motion'
import { centre, fog as banks, heading, type Drive } from '../game/drive'
import { advisory, cargo, chevron, halo, noiseMap, sign, tree, verge } from './paint'
import asphalt from './asphalt.frag?raw'
import haze from './haze.frag?raw'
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
  let previous: SplitFrame | null = null
  let width = 0,
    height = 0,
    density = 0
  // Resizing a WebGL canvas clears its buffer. Do this at the start of the
  // draw that replaces it so rotation can't blank a frame after rendering.
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || (w === width && h === height && density === window.devicePixelRatio)) return
    width = w
    height = h
    density = window.devicePixelRatio
    previous = null
    aspect = w / Math.max(h, 1)
    camera.aspect = aspect
    renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio, Math.sqrt(2350000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.updateProjectionMatrix()
  }
  const glowMap = halo()
  const traffic = [passingVehicle(false, glowMap), passingVehicle(true, glowMap)]
  scene.add(...traffic.map((vehicle) => vehicle.group))
  const uniforms = {
    passing: { value: traffic.map((vehicle) => vehicle.light) },
    surface: { value: noiseMap() },
    yaw: { value: 0 },
    skyLine: { value: new T.Vector3(0.349, 0.455, 0.51) },
    truck: { value: 0 },
    lane: { value: 0 },
    range: { value: 0 },
    bankOne: { value: new T.Vector4(banks.entry, banks.first, banks.update, banks.gap) },
    bankTwo: { value: new T.Vector2(banks.return, banks.dense) },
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
  // Each lane has a matching board ahead. The driver can read both symbols
  // from the dash even when the gantry itself is still hidden by the fog.
  const boards = new Map<SymbolName, T.Texture>()
  const gantries = gates.map((distance) => {
    const frame = new T.Group()
    scene.add(frame)
    for (const x of [-2.49, 6.19]) {
      box(frame, x, 2.9, 0, 0.2, 5.8, 0.28, '#384651')
      box(frame, x, 0.33, 0, 0.44, 0.66, 0.48, '#77746d')
      for (const y of [1.1, 1.5]) box(frame, x, y, 0.15, 0.22, 0.18, 0.02, '#efad48')
    }
    for (const y of [4.8, 5.8]) box(frame, 1.85, y, 0, 8.9, 0.17, 0.18, '#26373b')
    const signs = [0, 3.7].map((x) => panel(frame, glowMap, x, 5.39, 0.17, 3.61, 2))
    return { distance, frame, signs }
  })
  function setGates(d: Drive) {
    const trip = d.trip
    gantries.forEach(({ frame, distance, signs }, i) => {
      frame.visible = !!trip
      if (!trip) return
      frame.position.set(centre(d.road, distance), 0, -distance)
      frame.rotation.y = -Math.atan(heading(d.road, distance))
      signs.forEach((sign, j) => {
        const name = trip.gates[i].signs[j]
        if (!boards.has(name)) boards.set(name, laneBoard(name))
        sign.material.map = boards.get(name)!
      })
    })
  }

  const bus = new T.Group(),
    works = new T.Group()
  scene.add(bus, works)
  function buildHazards() {
    box(bus, 0, 1.86, -4.6, 2.61, 2.92, 9.15, '#ad691e')
    panel(bus, busBack(), 0, 1.86, 0.01, 2.63, 2.96)
    box(bus, 0, 3.38, -4.5, 2.48, 0.12, 8.9, '#9c9991')
    box(bus, 0, 0.42, 0, 2.65, 0.23, 0.16, '#191e25')
    box(works, 0, 1.24, -0.11, 3.48, 1.3, 0.21, '#492924')
    panel(works, barrier(), 0, 1.24, 0.01, 3.48, 1.3)
    for (const s of [-1, 1]) {
      for (const z of [-1.9, -7]) box(bus, s * 0.96, 0.46, z, 0.5, 0.92, 0.91, '#0b1017')
      for (let j = 0; j < 7; j++)
        box(bus, 1.31 * s, 2.4, -0.69 - j * 1.27, 0.04, 1.09, 1.16, '#14222b')
      glow(bus, s * 1, 0.96, 0.18, 3.6, '#ff3007', 1.1)
      blinkers.push(glow(bus, s * 1, 1.22, 0.18, 1.9, '#ff8b07', 1.4))
      box(works, s * 1.28, 0.97, -0.24, 0.14, 1.94, 0.15, '#736153')
      box(works, s * 1.28, 0.08, -0.19, 0.58, 0.16, 0.87, '#1d2329')
      box(works, s * 1.28, 2.06, -0.21, 0.21, 0.3, 0.19, '#ff9f18')
      blinkers.push(glow(works, s * 1.28, 2.07, 0.02, 3.6, '#ff790a', 1.6))
      box(works, s * 0.98, 0.7, 0.04, 0.35, 0.1, 0.06, '#ff3010')
      glow(works, s * 0.98, 0.7, 0.17, 1.9, '#ff3a1a', 1)
      for (const z of [-1.2, -3.7, -6.2]) {
        const x = s * 1.67
        box(works, x, 0.04, z, 0.54, 0.08, 0.54, '#191a1d')
        const cone = new T.Mesh(
          new T.ConeGeometry(0.24, 0.84, 10),
          new T.MeshBasicMaterial({ color: '#ef5512' }),
        )
        cone.position.set(x, 0.48, z)
        works.add(cone)
        const band = new T.Mesh(
          new T.CylinderGeometry(0.099, 0.14, 0.14, 10),
          new T.MeshBasicMaterial({ color: '#f6e8c8' }),
        )
        band.position.set(x, 0.49, z)
        works.add(band)
      }
    }
  }
  const signGroup = new T.Group()
  scene.add(signGroup)
  panel(signGroup, sign(), 0, 4.05, 0, 4.8, 2.4)
  box(signGroup, 1.71, 1.9, -0.12, 0.16, 4.1, 0.16, '#516369')

  // Reuse a single draw call per material for the guardrails, posts, and trees.
  const roadGroup = new T.Group()
  scene.add(roadGroup)
  const maps: Record<string, T.Texture> = {
    oak: tree(19),
    grove: tree(55),
    brush: verge(),
    arrow: chevron(),
    board: advisory(),
  }
  function mistMaterial(lamp: boolean) {
    return new T.ShaderMaterial({
      vertexShader: `
        varying vec2 vUv;
        varying vec3 world;
        void main(){
          vUv=uv;
          world=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader: haze,
      uniforms,
      defines: lamp ? { LAMP: 1 } : {},
      transparent: true,
      depthWrite: false,
      blending: lamp ? T.AdditiveBlending : T.NormalBlending,
    })
  }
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
    const colors: T.Color[] = []
    function instance(
      color: string,
      x: number,
      y: number,
      m: number,
      w: number,
      h: number,
      d: number,
      yaw = 0,
      slope = 0,
    ) {
      proto.position.set(x + centre(road, m), y, -m)
      proto.rotation.set(slope, yaw, 0, 'YXZ')
      proto.scale.set(w, h, d)
      proto.updateMatrix()
      if (color.startsWith('#')) {
        colors.push(new T.Color(color))
        color = 'solid'
      }
      if (!bins.has(color)) bins.set(color, [])
      bins.get(color)!.push(proto.matrix.clone())
    }
    for (let i = -2; i < 121; i++) {
      const m = i * 4
      for (const side of [-1, 1]) {
        const x = side === -1 ? -2.98 : 6.65
        const tilt = -heading(road, m)
        const light = 0.5 + 0.5 * Math.cos(((m - 11) * Math.PI) / 13)
        instance('#253440', x, 0.58, m, 0.105, 0.23, 4.09, tilt)
        for (const y of [0.51, 0.645])
          instance(
            light > 0.65 && side < 0 ? '#927862' : '#455865',
            x - side * 0.035,
            y,
            m,
            0.146,
            0.06,
            4.09,
            tilt,
          )
        instance('#809298', x, 0.69, m, 0.115, 0.035, 4.1, tilt)
        instance('#18252e', x, 0.316, m, 0.14, 0.63, 0.17)
        if (i % 2 === 0) {
          instance('#1a262d', x, 0.89, m, 0.105, 0.52, 0.1)
          instance('#15232e', x, 1.02, m, 0.158, 0.223, 0.12)
          instance(side === 1 ? '#f27444' : '#fff0ba', x, 1.02, m - 0.066, 0.114, 0.165, 0.016)
          instance('#eee6bc', x - side * 0.91, 0.018, m, 0.105, 0.04, 0.13)
        }
        const vergeOffset = side === 1 ? 10.8 : 0
        const scale = 7 + Math.sin(i * 76 + side) * 2.6
        const height = scale * (1.2 + 0.22 * Math.cos(i * 13.7))
        instance(
          i % 3 === 0 ? 'oak' : 'grove',
          x + vergeOffset + side * (9 + 4 * Math.cos(i * 13)),
          height * 0.495,
          m,
          scale,
          height,
          1,
          -side * 0.66,
        )
        instance('brush', x + vergeOffset + side * 2.15, 0.72, m, 6.6, 1.52, 1, -side * 1.24)
        if (i % 3 === 0)
          instance('oak', x + side * 21, 0.6 * scale, m, 17, 1.23 * scale, 1, -side * 1.01)
      }
      if (i % 4 === 0 && m > 0) instance('mist', 1.8, 2.15, m, 42, 4.5, 1)
      if (i % 3 === 0 && m >= 48 && m <= 108) {
        const x = direction === 1 ? -3.36 : 7.04
        instance('#4a5053', x, 1.0, m, 0.075, 2, 0.07)
        instance('arrow', x, 1.88, m - 0.06, 0.81, 1, 1, direction === 1 ? 0.18 : Math.PI - 0.18)
      }
    }
    for (const x of [-3.3, 7.05]) instance('#293843', x, 3.09, 154, 0.22, 6.18, 0.22)
    for (const y of [5.52, 6.07]) instance('#253540', 1.875, y, 154, 10.4, 0.13, 0.18)
    instance('board', 0, 5.81, 153.83, 4.3, 1.29, 1)
    for (let i = 0; i < 20; i++) {
      const m = i * 26 + 11
      instance('#1c2931', -3.9, 4.1, m, 0.12, 8.2, 0.12)
      instance('#243039', -2.94, 8.18, m, 2.04, 0.095, 0.15)
      instance('#ffc17c', -1.78, 8.1, m, 0.82, 0.14, 0.36)
      instance('shaft', -1.78, 4, m, 10, 8.15, 1)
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
      instance('#23303a', 7.2, 3.2, m + 12, 0.14, 6.45, 0.14)
      instance('#2a353b', 7.2, 6.22, m + 12, 1.4, 0.13, 0.2)
      // Sagging overhead wires follow the actual span between the poles.
      const a = m + 12,
        b = a + 26
      const dx = centre(road, b) - centre(road, a)
      for (const side of [-0.53, 0.53]) {
        for (let j = 0; j < 8; j++) {
          const t = (j + 0.5) / 8,
            z = a + t * 26
          const x = 7.2 + side + centre(road, a) + t * dx - centre(road, z)
          const y = 6.35 - 2.45 * t * (1 - t)
          const slope = (2.45 * (2 * t - 1)) / 26
          instance(
            '#16212c',
            x,
            y,
            z,
            0.029,
            0.029,
            Math.hypot(26, dx, 26 * slope) / 8 + 0.012,
            -Math.atan(dx / 26),
            Math.atan(slope),
          )
        }
      }
    }
    for (const [key, matrices] of bins) {
      const mat =
        key === 'mist' || key === 'shaft'
          ? mistMaterial(key === 'shaft')
          : new T.MeshBasicMaterial(
              maps[key]
                ? {
                    map: maps[key],
                    alphaTest: 0.4,
                    side: key === 'arrow' ? T.DoubleSide : T.FrontSide,
                  }
                : {},
            )
      const mesh = new T.InstancedMesh(key === 'solid' ? cube : plane, mat, matrices.length)
      if (key === 'solid') colors.forEach((color, i) => mesh.setColorAt(i, color))
      matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
      mesh.computeBoundingSphere()
      roadGroup.add(mesh)
    }
  }
  let rig: Suspension, car: Drive
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  function draw(
    d: Drive,
    home: boolean,
    time: number,
    settling = 0,
    gap?: number,
    lateral = d.lateral,
  ) {
    if (gap === undefined) resize()
    if (car !== d) {
      rig = new Suspension(d)
      car = d
      setGates(d)
      if (d.trip && !bus.children.length) buildHazards()
      const sky = uniforms.skyLine.value
      if (d.trip?.leg === 0) sky.set(0.47, 0.461, 0.443)
      else if (d.trip?.leg === 2) sky.set(0.283, 0.372, 0.475)
      else sky.set(0.349, 0.455, 0.51)
      fog.color.setRGB(sky.x, sky.y, sky.z, T.SRGBColorSpace)
    }
    const steady = home || reducedMotion.matches || gap !== undefined
    const motion = steady ? null : rig.view(settling)
    const road = d.road
    if (direction !== road.direction) rebuild(road)
    const wide = camera.aspect > 1.06
    const m = home ? 0 : gap === undefined ? d.metres : road.truck - gap
    const range = home ? 69 : d.visibility
    const x = centre(road, m) + (home ? -1.2 : lateral)
    // Keep the truck and destination sign together beside the menu on narrow laptops.
    const framing = wide ? Math.min(1, aspect / 1.78) : 1
    const truckZ = home ? (wide ? 12 / framing : 16) : road.truck
    const wave = Math.sin(time * 5.8) > 0.05 ? 1 : 0.16
    const canSee = home || !!d.sight
    const hazard = d.trip?.hazard ?? 'Truck'
    const lane = d.trip && canSee ? lateral : 0
    uniforms.lane.value = lane
    truck.visible = canSee && hazard === 'Truck'
    bus.visible = canSee && hazard === 'Bus'
    works.visible = canSee && hazard === 'Roadworks'
    blinkers.forEach((s) => (s.material.opacity = wave * 1.5))
    if (canSee) {
      const obstacle = bus.visible ? bus : works.visible ? works : truck
      obstacle.position.set(centre(road, truckZ) + lane, 0, -truckZ)
    }
    const signZ = home ? (wide ? 19 / framing : 26) : 72
    signGroup.position.set(centre(road, signZ) + 5.65, 0, -signZ)
    signGroup.rotation.y = -0.16
    for (const l of lamps) {
      const z = (l.distance - m) / range
      l.sprite.visible = z > 0 && z < 1.6
      l.sprite.material.opacity = l.brightness * Math.exp(-z * z * 2.6)
    }
    for (const vehicle of traffic) vehicle.update(road, d.elapsed, m, range, !steady && !d.sight)
    uniforms.time.value = time
    uniforms.lamps.value = wave
    uniforms.beacon.value = Number(canSee)
    uniforms.bend.value = direction
    uniforms.truck.value = truckZ
    uniforms.range.value = range
    fog.density = 1.22 / range
    const height = home ? 1.19 : (motion?.height ?? 1.42)
    camera.position.set(x, height, -m + (home ? 0 : 0.92))
    const look = home
      ? wide
        ? -0.22 * framing
        : Math.max(0.07, 0.35 - aspect * 0.54)
      : heading(road, m) + (motion?.steer ?? 0)
    uniforms.yaw.value = home ? 0 : look
    camera.fov = gap !== undefined ? 60 : home ? (wide ? 53 : 62) : wide ? 61 : 77
    camera.updateProjectionMatrix()
    camera.rotation.order = 'YXZ'
    camera.rotation.set(
      home
        ? wide
          ? 0.014
          : -0.2 - Math.max(0, Math.min(0.08, (700 - canvas.clientHeight) / 1550))
        : -0.068 + (motion?.pitch ?? 0),
      -Math.atan(look),
      motion?.roll ?? 0,
    )
    shell.position.copy(camera.position)
    renderer.render(scene, camera)
  }
  // Synchronize both views at first sight. An actual previous drive keeps its
  // own lateral position. A speed experiment holds the camera offset constant.
  function drawPair(d: Drive, frame: SplitFrame) {
    resize()
    if (previous === frame) return
    previous = frame
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const stacked = w <= h
    const width = stacked ? w : w / 2,
      height = stacked ? h / 2 : h
    camera.aspect = width / height
    renderer.setScissorTest(true)
    frame.views.forEach((v, i) => {
      const x = stacked ? 0 : i * width,
        y = stacked ? (1 - i) * height : 0
      renderer.setViewport(x, y, width, height)
      renderer.setScissor(x, y, width, height)
      const lateral = frame.recordedPair && i === 1 ? d.previous?.lateral : d.lateral
      draw(d, false, d.elapsed - d.sinceSight + frame.time, 0, v.gap, lateral)
    })
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, w, h)
    camera.aspect = aspect
  }
  function dispose() {
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        if (o instanceof T.InstancedMesh) o.dispose()
        if (o instanceof T.Mesh) o.geometry.dispose()
        o.material.map?.dispose()
        o.material.dispose()
      }
    })
    boards.forEach((map) => map.dispose())
    uniforms.surface.value.dispose()
    renderer.dispose()
  }
  return { draw, drawPair, dispose }
}

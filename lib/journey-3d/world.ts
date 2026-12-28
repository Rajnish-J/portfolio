/* Assembles the scene and runs its loop. Plain three.js on purpose: nothing here changes at
   React's pace, and leaving the React renderer out roughly halves what the page downloads. */

import {
  AdditiveBlending,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three'
import { createBridge } from './bridge'
import { applyFrame, frameAt } from './camera'
import { createCastle } from './castle'
import { createGateway } from './gateway'
import { createLandscape } from './landscape'
import { palettes } from './palette'
import { clamp01, damp, headingAt, rnd, roadAt, roadPoint, smooth } from './path'
import { createRidges } from './ridges'
import { createRobot } from './robot'
import { createTraveller } from './traveller'

const PRINTS = 90

export type JourneyWorld = ReturnType<typeof createJourneyWorld>

export function createJourneyWorld(canvas: HTMLCanvasElement, { heavy }: { heavy: boolean }) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, heavy ? 1.75 : 1.5))
  renderer.shadowMap.enabled = true

  const scene = new Scene()
  const sky = new Color()
  const fog = new Fog(0xffffff, 9, 72)
  scene.background = sky
  scene.fog = fog
  const camera = new PerspectiveCamera(32, 1, 0.1, 760)

  // morning sun from beyond the castle, so shadows run back toward the reader
  const sun = new DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(heavy ? 2048 : 1024)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.012
  const reach = heavy ? 28 : 18
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 1,
    far: 120,
  })
  const SUN_FROM = new Vector3(31, 42, -19)
  const fill = new HemisphereLight()
  scene.add(sun, sun.target, fill)

  const shared = { time: { value: 0 } }
  const landscape = createLandscape(shared, heavy)
  const castle = createCastle(shared.time, heavy)
  const ridges = createRidges()
  const gateway = createGateway()
  const bridge = createBridge(shared.time)
  const traveller = createTraveller()
  const robot = createRobot(heavy)
  scene.add(
    ridges.group,
    landscape.group,
    castle.group,
    gateway.group,
    bridge.group,
    traveller.root,
    robot.group,
  )

  /* ---------- footprints ---------- */
  const printGeometry = new CircleGeometry(1, 14)
  printGeometry.rotateX(-Math.PI / 2)
  printGeometry.scale(0.13, 1, 0.048)
  const printMaterial = new MeshBasicMaterial({
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
  })
  const prints = new InstancedMesh(printGeometry, printMaterial, PRINTS)
  prints.count = 0
  prints.frustumCulled = false
  scene.add(prints)
  const place = new Matrix4(),
    spot = new Vector3(),
    turn = new Quaternion(),
    up = new Vector3(0, 1, 0),
    one = new Vector3(1, 1, 1)
  let printed = 0
  traveller.onPlant = (s, side, direction) => {
    roadPoint(s, side * direction * 0.075, spot)
    spot.y += 0.012
    spot.x += direction * 0.05
    turn.setFromAxisAngle(up, headingAt(s))
    prints.setMatrixAt(printed % PRINTS, place.compose(spot, turn, one.setScalar(traveller.size)))
    printed++
    prints.count = Math.min(printed, PRINTS)
    prints.instanceMatrix.needsUpdate = true
  }

  /* ---------- drifting motes ---------- */
  const MOTES = heavy ? 260 : 110
  const moteAt = new Float32Array(MOTES * 3)
  const motes = new Points(
    new BufferGeometry().setAttribute('position', new Float32BufferAttribute(moteAt, 3)),
    new PointsMaterial({ size: 0.035, transparent: true, opacity: 0.55, depthWrite: false }),
  )
  motes.frustumCulled = false
  scene.add(motes)

  const eye = new Vector3(),
    at = new Vector3()
  let goal = 0, // story time the reader has scrolled to
    moment = -1, // eased toward it, with the same weight as the traveller
    time = 0,
    narrow = 0,
    pointer = { x: 0, y: 0 }
  const drift = { x: 0, y: 0 }

  /* One tick of the world. `draw` is off when fast-forwarding. */
  function advance(dt: number, draw = true) {
    time += dt
    shared.time.value = time
    moment = moment < 0 ? goal : damp(moment, goal, 5, dt)
    const beside = robot.group.visible && robot.top.distanceTo(at) < 1.9 && robot.awake
    traveller.step(roadAt(goal), time, dt, moment, beside ? robot.top : null)
    const s = traveller.s
    robot.step(s, traveller.resting, time, dt)
    bridge.bear(s, traveller.moving, dt)
    gateway.update(time, s)
    castle.update(time, moment)

    const frame = frameAt(moment, s, narrow, eye)
    applyFrame(camera, eye, frame)
    drift.x = damp(drift.x, pointer.x, 2.5, dt)
    drift.y = damp(drift.y, pointer.y, 2.5, dt)
    camera.translateX(drift.x * 0.3 + Math.sin(time * 0.37) * 0.025)
    camera.translateY(Math.sin(time * 0.5) * 0.02 - drift.y * 0.16)
    fog.near = frame.near
    fog.far = frame.far
    ridges.update(smooth(62, 125, frame.far))

    roadPoint(s, 0, at)
    ridges.group.position.copy(at)
    sun.target.position.copy(at).x += 7
    sun.position.copy(sun.target.position).add(SUN_FROM)

    const p = motes.geometry.attributes.position as Float32BufferAttribute
    const wrap = (v: number, size: number) => ((v % size) + size) % size
    for (let i = 0; i < MOTES; i++) {
      p.setXYZ(
        i,
        at.x - 7 + wrap(rnd(i) * 22 - time * (0.12 + rnd(i * 3) * 0.2) - at.x, 22),
        at.y + wrap(rnd(i * 1.7) * 5 - time * 0.07 + Math.sin(time * 0.6 + i) * 0.1, 5),
        at.z - 8 + wrap(rnd(i * 2.9) * 16 + Math.sin(time * 0.3 + i) * 0.4 - at.z, 16),
      )
    }
    p.needsUpdate = true
    if (draw) renderer.render(scene, camera)
  }

  let frame = 0,
    last = 0
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop)
    // a long gap means the tab was hidden — resume gently instead of leaping forward
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
    last = now
    advance(dt)
  }

  return {
    advance,
    /* T in authored seconds, 0..TOTAL. */
    setMoment(T: number) {
      goal = T
    },
    setPointer(x: number, y: number) {
      pointer = { x, y }
    },
    setTheme(dark: boolean) {
      const p = dark ? palettes.dark : palettes.light
      sky.set(p.sky)
      fog.color.set(p.sky)
      sun.color.set(p.sun)
      sun.intensity = p.sunPower
      fill.color.set(p.fill)
      fill.groundColor.set(p.bounce)
      fill.intensity = p.fillPower
      printMaterial.color.set(p.hair)
      motes.material.color.set(p.pollen)
      motes.material.blending = dark ? AdditiveBlending : 1
      landscape.paint(p)
      gateway.paint(p)
      bridge.paint(p)
      ridges.paint(p)
      castle.paint(p, dark)
      traveller.paint(p)
      robot.paint(p)
    },
    resize(width: number, height: number) {
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      narrow = clamp01((1.35 - camera.aspect) / 0.8)
    },
    start() {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(loop)
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
    },
    dispose() {
      cancelAnimationFrame(frame)
      scene.traverse((o) => {
        const m = o as Mesh
        m.geometry?.dispose()
        const list = (Array.isArray(m.material) ? m.material : [m.material]) as Material[]
        list.forEach((one) => {
          ;(one as { map?: { dispose(): void } } | undefined)?.map?.dispose()
          one?.dispose()
        })
        if (o instanceof InstancedMesh) o.dispose()
      })
      sun.dispose()
      renderer.dispose()
    },
  }
}

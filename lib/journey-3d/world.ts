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
import { createCastle } from './castle'
import { createLandscape } from './landscape'
import { palettes } from './palette'
import {
  PATH_LENGTH,
  cameraAt,
  clamp01,
  damp,
  groundY,
  headingAt,
  mix,
  rnd,
  roadPoint,
} from './path'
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
  const camera = new PerspectiveCamera(32, 1, 0.1, 520)

  // low light from beyond the castle, so shadows run back toward the reader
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
  const SUN_FROM = new Vector3(39, 32, -20)
  const fill = new HemisphereLight()
  scene.add(sun, sun.target, fill)

  const shared = { time: { value: 0 } }
  const landscape = createLandscape(shared, heavy)
  const castle = createCastle()
  const traveller = createTraveller()
  scene.add(landscape.group, castle.group, traveller.root)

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
    spot.y = groundY(spot.x, spot.z) + 0.012
    spot.x += direction * 0.05
    turn.setFromAxisAngle(up, headingAt(s))
    prints.setMatrixAt(printed % PRINTS, place.compose(spot, turn, one))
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
    target = new Vector3(),
    at = new Vector3()
  let goal = 0,
    time = 0,
    narrow = 0,
    pointer = { x: 0, y: 0 }
  const drift = { x: 0, y: 0 }

  function advance(dt: number) {
    time += dt
    shared.time.value = time
    traveller.step(goal * PATH_LENGTH, time, dt)
    const s = traveller.s
    const progress = clamp01(s / PATH_LENGTH)
    castle.update(time, progress)

    camera.fov = cameraAt(s, narrow, eye, target)
    camera.updateProjectionMatrix()
    drift.x = damp(drift.x, pointer.x, 2.5, dt)
    drift.y = damp(drift.y, pointer.y, 2.5, dt)
    camera.position.copy(eye)
    camera.position.y += Math.sin(time * 0.5) * 0.02 - drift.y * 0.16
    camera.lookAt(target)
    camera.translateX(drift.x * 0.3 + Math.sin(time * 0.37) * 0.025)

    roadPoint(s, 0, at)
    // the mist lifts a little as the road goes on
    fog.near = mix(9, 14, progress)
    fog.far = mix(44, 92, progress)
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
    renderer.render(scene, camera)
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
    setProgress(p: number) {
      goal = clamp01(p)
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
      motes.material.color.set(dark ? p.glow : p.rock)
      motes.material.blending = dark ? AdditiveBlending : 1
      landscape.paint(p)
      castle.paint(p)
      traveller.paint(p)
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

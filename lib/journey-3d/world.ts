/* Assembles the scene and runs its loop. Plain three.js on purpose: nothing here changes at
   React's pace, and leaving the React renderer out roughly halves what the page downloads. */

import type { CampName } from '@/lib/journey-checkpoints'
import { air, breathe } from './air'
import {
  ACESFilmicToneMapping,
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
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from 'three'
import { createBridge } from './bridge'
import { createCamps } from './camps'
import { applyFrame, frameAt } from './camera'
import { createClock } from './clock'
import { createCreatures } from './creatures'
import { createDebris } from './debris'
import { foliage } from './foliage'
import { createGovernor } from './governor'
import { createGateway } from './gateway'
import { createHelpers } from './helpers'
import { createKeepsakes } from './keepsakes'
import { createLandscape } from './landscape'
import { moodAt } from './moods'
import { createPalace } from './palace'
import { palettes, type Palette } from './palette'
import {
  BRIDGE_HALF,
  LANDMARKS,
  X_BRIDGE,
  clamp01,
  damp,
  groundY,
  headingAt,
  mix,
  pathZ,
  rnd,
  roadAt,
  roadPoint,
  smooth,
  walkY,
} from './path'
import { createRelics } from './relics'
import { createRidges } from './ridges'
import { createRobot } from './robot'
import { createSky } from './sky'
import { sightAt } from './stops'
import { loadSurfaces } from './surfaces'
import { createPerson } from './person'
import { createTraveller } from './traveller'
import { softDisc } from './water'
import { createWaypoints } from './waypoints'
import { createWeather } from './weather'
import { gustAt, wind } from './wind'

const PRINTS = 90

/* The reader's own zoom, on top of the route's shot: all the way in, he fills more of the picture;
   all the way out, the lens is up over the trees. `near` draws it in, `lift` raises it. */
const CLOSE = { near: 0.35 },
  NARROW = 4.3, // metres from him the lens may be when it is turned right round
  ABOVE = { near: -0.15, lift: 7 }

export type JourneyWorld = Awaited<ReturnType<typeof createJourneyWorld>>

/* Lets the page draw and answer between one piece of the scene and the next, whenever the making
   of it has gone on for long enough to be felt. */
export type Pause = () => Promise<void> | void
function pacer(): Pause {
  let since = performance.now()
  return () => {
    if (performance.now() - since < 8) return
    return new Promise((go) =>
      setTimeout(() => {
        since = performance.now()
        go()
      }),
    )
  }
}

/* Where a campfire is on the screen, in pixels, each time that changes; `shown` once it is lit, and
   for as long as it is in the picture. */
export type OnCamp = (name: CampName, x: number, y: number, shown: boolean) => void

/* A relic has been picked up: how many that makes, and the milestone it stood for. */
export type OnRelic = (found: number, name: string) => void

export async function createJourneyWorld(
  canvas: HTMLCanvasElement,
  {
    heavy,
    onSky,
    onCamp,
    onRelic,
  }: { heavy: boolean; onSky?: (colour: string) => void; onCamp?: OnCamp; onRelic?: OnRelic },
) {
  await loadSurfaces(heavy)
  const pause = pacer()
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  // asking after every program makes the page wait for the graphics card, each time a new one is used
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'
  const sharpest = Math.min(window.devicePixelRatio, heavy ? 1.75 : 1.5)
  renderer.setPixelRatio(sharpest)
  renderer.shadowMap.enabled = true
  // bright and dark both keep their shape, as they do on film
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1

  const scene = new Scene()
  const sky = new Color()
  const fog = new Fog(0xffffff, 9, 72)
  scene.background = sky
  scene.fog = fog
  const camera = new PerspectiveCamera(32, 1, 0.1, 760)

  const sun = new DirectionalLight()
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(heavy ? 1536 : 1024)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.012
  const reach = heavy ? 21 : 16
  Object.assign(sun.shadow.camera, {
    left: -reach,
    right: reach,
    top: reach,
    bottom: -reach,
    near: 1,
    far: 120,
  })
  const sunWay = air.uSunWay.value // where it stands: sky.ts moves it through the day
  const fill = new HemisphereLight()
  // by night one small warm light keeps the traveller company: the gate's eyes, the robot's, and
  // from graduation on the lantern they carry, or a campfire while they are beside one
  const ember = new PointLight(0xffffff, 0, 13, 1.5)
  scene.add(sun, sun.target, fill, ember)

  const shared = { time: { value: 0 } }
  const green = foliage(shared.time)
  const landscape = await createLandscape(renderer, green, heavy, pause)
  const palace = await createPalace(shared.time, green, heavy, pause)
  await pause()
  const ridges = createRidges()
  await pause()
  const gateway = createGateway(green)
  await pause()
  const bridge = createBridge(shared.time)
  await pause()
  // without his model he is still himself, only plainer
  const traveller = createTraveller(await createPerson(heavy).catch(() => null))
  await pause()
  const robot = createRobot(heavy)
  await pause()
  const keepsakes = createKeepsakes(green)
  await pause()
  const waypoints = createWaypoints(green, shared.time)
  await pause()
  const helpers = createHelpers()
  await pause()
  const camps = createCamps(shared.time, green, heavy)
  await pause()
  const relics = createRelics((found, name) => {
    // those already behind him when the page opens are his without a word
    if (frame) onRelic?.(found, name)
  })
  await pause()
  const weather = createWeather(heavy, sunWay)
  const heavens = createSky()
  const creatures = createCreatures()
  const debris = createDebris(heavy)
  scene.add(
    heavens.dome,
    ridges.group,
    landscape.group,
    palace.group,
    gateway.group,
    bridge.group,
    traveller.root,
    robot.group,
    keepsakes.group,
    waypoints.group,
    helpers.group,
    camps.group,
    relics.group,
    weather.group,
    creatures.group,
    debris.group,
  )
  breathe(scene)
  await pause()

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
    new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(moteAt, 3))
      .setAttribute('color', new Float32BufferAttribute(new Float32Array(MOTES * 4).fill(1), 4)),
    new PointsMaterial({
      size: 0.055,
      map: softDisc(),
      transparent: true,
      depthWrite: false,
      vertexColors: true,
    }),
  )
  motes.frustumCulled = false
  scene.add(motes)

  /* The square of shadow keeps up with the traveller in whole steps of its own grain, or the edge
     of every shadow in it would crawl as they walk. */
  const grain = (reach * 2) / sun.shadow.mapSize.x
  const level = new Vector3(),
    upright = new Vector3(),
    beam = new Vector3()
  const aimSun = (walker: Vector3) => {
    beam.copy(sunWay)
    level.crossVectors(up, beam).normalize()
    upright.crossVectors(beam, level)
    const target = sun.target.position.copy(walker)
    target.x += 7
    for (const axis of [level, upright]) {
      const along = target.dot(axis)
      target.addScaledVector(axis, Math.round(along / grain) * grain - along)
    }
    sun.position.copy(target).addScaledVector(sunWay, 58)
  }

  const cloud = new Color(),
    warmth = new Vector3()
  const eye = new Vector3(),
    at = new Vector3()
  const clock = createClock()
  let goal = 0, // story time the reader has scrolled to
    moment = 0, // and where the traveller has got to
    time = 0,
    narrow = 0,
    wide = 1, // the canvas, in the page's own pixels
    tall = 1,
    pointer = { x: 0, y: 0 },
    dark = false,
    palette: Palette = palettes.light,
    shownSky = ''
  const drift = { x: 0, y: 0 }
  let zoom = 0, // -1 is close, 0 the route's own shot, 1 high above
    orbit = 0, // radians the reader has turned the lens round the traveller, as many times as they like
    held = false // whether they have hold of it now
  const lens = { lift: 0, near: 0, orbit: 0 }
  const focus = new Vector3()
  /* Every change is made about the traveller, so he keeps his place in the picture. */
  function direct(dt: number) {
    // under the leaves and the gateway's lintel until the road comes out of the forest
    const room = mix(0.3, 1, smooth(12.6, 14.6, moment))
    lens.lift = damp(lens.lift, Math.max(0, zoom) * ABOVE.lift * room, 3, dt)
    lens.near = damp(lens.near, zoom > 0 ? zoom * ABOVE.near : -zoom * CLOSE.near, 3, dt)
    // left alone it stays where it was put, until he walks on: then it comes round behind him again,
    // the short way
    if (!held) {
      const home = Math.round(orbit / (Math.PI * 2)) * Math.PI * 2
      orbit = damp(orbit, home, 1.6 * traveller.moving, dt)
    }
    lens.orbit = damp(lens.orbit, orbit, held ? 14 : 5, dt)
    // the jungle is only kept clear on the side the route is seen from: anywhere else, closer in
    const round = Math.abs(Math.atan2(Math.sin(lens.orbit), Math.cos(lens.orbit)))
    const astray = smooth(0.6, 1.7, round)
    roadPoint(traveller.s, 0, focus)
    focus.y += 1.2
    const arm = camera.position.sub(focus)
    const before = Math.atan2(arm.y, Math.hypot(arm.x, arm.z))
    arm.y += lens.lift
    arm.multiplyScalar(1 - lens.near)
    arm.multiplyScalar(mix(1, Math.min(1, NARROW / arm.length()), astray))
    arm.y += 0.9 * astray // and over the undergrowth
    arm.applyAxisAngle(up, lens.orbit)
    // over the ground, wherever it has been swung to, and over the bridge and its posts
    const x = focus.x + arm.x,
      z = focus.z + arm.z
    const deck = Math.abs(x - X_BRIDGE) < BRIDGE_HALF + 2 ? walkY(x, pathZ(x)) + 1.6 : 0
    const ground = groundY(x, z)
    const floor = Math.max(ground + 0.7, deck ? mix(ground, deck, astray) : ground) - focus.y
    arm.y = Math.max(arm.y, floor)
    camera.rotation.x -= Math.atan2(arm.y, Math.hypot(arm.x, arm.z)) - before
    camera.rotation.y += lens.orbit
    eye.copy(camera.position.add(focus))
  }
  let carried = 0 // how far the wind has taken what floats on it
  /* 0 at either end of 0..1, and 1 for most of the way between. */
  const rim = (u: number) => smooth(0, 0.15, u) * smooth(0, 0.15, 1 - u)

  /* One tick of the world. `draw` is off when fast-forwarding. */
  function advance(dt: number, draw = true) {
    time += dt
    shared.time.value = time
    moment = clock.tick(goal, traveller.size, traveller.facing, dt)
    const mood = moodAt(moment, dark)
    wind.value = traveller.wind = mood.wind
    const beside = robot.group.visible && robot.top.distanceTo(at) < 1.9 && robot.awake
    traveller.step(
      roadAt(moment),
      time,
      dt,
      moment,
      beside ? robot.top : null,
      sightAt(traveller.s),
    )
    const s = traveller.s
    robot.step(s, traveller.resting, time, dt)
    bridge.bear(s, traveller.moving, dt)
    gateway.update(time, s)
    palace.update(time, moment)

    const frame = frameAt(moment, s, narrow, eye)
    applyFrame(camera, eye, frame)
    direct(dt)
    frame.yaw += lens.orbit
    drift.x = damp(drift.x, pointer.x, 2.5, dt)
    drift.y = damp(drift.y, pointer.y, 2.5, dt)
    camera.translateX(drift.x * 0.3 + Math.sin(time * 0.37) * 0.025)
    camera.translateY(Math.sin(time * 0.5) * 0.02 - drift.y * 0.16)
    keepsakes.update(s, frame.far, time)
    waypoints.update(s, eye, frame.near, frame.far, time)
    helpers.update(s, frame.far, time, dt)
    camps.update(s, eye, frame.near, frame.far, time)
    relics.update(s, time, dt)
    fog.near = frame.near
    fog.far = frame.far

    roadPoint(s, 0, at)
    ridges.group.position.copy(at)
    green.veil.value = heavens.update(moment, dark, mood.sky, sunWay)
    heavens.banks.look(eye, -frame.yaw, frame.near, frame.far)
    aimSun(at)
    if (draw) landscape.update(camera, frame, sun.target.position, reach, mood.rain)

    /* ---------- light and weather ---------- */
    weather.update(mood, at, eye, time, dt)
    creatures.update(s, at, mood, time, dt)
    debris.update(at, eye, time, dt)
    // a stroke lights the cloud as well; everything below takes its air from the same colour
    mood.sky.lerp(cloud, weather.flash * 0.4)
    sky.copy(mood.sky)
    fog.color.copy(mood.sky)
    bridge.air(mood.sky)
    ridges.update(smooth(62, 125, frame.far), mood.sky)
    sun.color.copy(mood.sun)
    sun.intensity = palette.sunPower * mood.sunPower + weather.flash * (dark ? 3.4 : 2.6)
    fill.intensity = palette.fillPower * mood.fillPower + weather.flash * 1.1
    motes.material.opacity = (dark ? 0.95 : 0.7) * (1 - mood.rain)
    if (dark) {
      if (moment < 12) roadPoint(LANDMARKS.gateway - 2.6, 0, ember.position).y += 4.6
      else if (moment < 18.6) ember.position.copy(robot.top)
      else {
        // held a little off the hip, or it would burn out the shirt it hangs against
        const lit = traveller.lanternAt(ember.position)
        lit.set(lit.x + 0.3, lit.y + 0.3, lit.z + 0.8)
      }
      ember.intensity =
        9 * smooth(3.2, 6, moment) * (1 - smooth(9, 11, moment)) +
        2.2 * smooth(13.8, 14.8, moment) * (1 - smooth(17.6, 18.6, moment)) +
        2.6 * smooth(23, 24.6, moment) * (0.94 + 0.06 * Math.sin(time * 7))
      for (const fire of camps.fires) {
        if (!fire.lit) continue
        // from over the flames, or it would light nothing but the stones about them
        ember.position.lerp(warmth.copy(fire.at).setY(fire.at.y + 0.55), fire.lit)
        ember.intensity = mix(
          ember.intensity,
          13 * (0.88 + 0.08 * Math.sin(time * 11) + 0.06 * Math.sin(time * 17.3)),
          fire.lit,
        )
      }
    }
    if (draw && onSky) {
      const now = `#${sky.getHexString()}`
      if (now !== shownSky) onSky((shownSky = now))
    }

    const p = motes.geometry.attributes.position as Float32BufferAttribute
    const tone = motes.geometry.attributes.color as Float32BufferAttribute
    const wrap = (v: number, size: number) => ((v % size) + size) % size
    // carried on the wind, and gone from sight before they are carried round again
    carried += dt * wind.value * (0.25 + 0.9 * gustAt(at.x, at.z, time))
    for (let i = 0; i < MOTES; i++) {
      const x = wrap(rnd(i) * 22 - carried * (0.6 + rnd(i * 3) * 0.7) - at.x, 22),
        y = wrap(rnd(i * 1.7) * 5 - time * 0.07 + Math.sin(time * 0.6 + i) * 0.1, 5),
        z = wrap(rnd(i * 2.9) * 16 + carried * 0.3 + Math.sin(time * 0.3 + i) * 0.4 - at.z, 16)
      p.setXYZ(i, at.x - 7 + x, at.y + y, at.z - 8 + z)
      tone.setW(i, rim(x / 22) * rim(y / 5) * rim(z / 16))
    }
    p.needsUpdate = tone.needsUpdate = true
    if (draw) {
      palace.shade(renderer)
      if (cold.length) warm(1)
      renderer.render(scene, camera)
      if (onCamp)
        for (const { name, at: fire, lit } of camps.fires) {
          warmth.copy(fire).project(camera)
          const { x, y, z } = warmth
          const shown = lit > 0.2 && z < 1 && Math.abs(x) < 0.97 && Math.abs(y) < 0.97
          onCamp(name, (x * 0.5 + 0.5) * wide, (0.5 - y * 0.5) * tall, shown)
        }
    }
  }

  /* What there is to touch at a point of the canvas, in the page's pixels: whatever is nearest to
     it, within its own size or a fingertip, whichever is the larger. */
  function touchable(x: number, y: number) {
    let best: (() => void) | null = null,
      least = 1
    const offer = (at: Vector3, radius: number, act: () => void) => {
      const away = camera.position.distanceTo(at)
      warmth.copy(at).project(camera)
      if (warmth.z > 1) return
      const size = (radius / away / Math.tan((camera.fov * Math.PI) / 360)) * (tall / 2)
      const off = Math.hypot((warmth.x * 0.5 + 0.5) * wide - x, (0.5 - warmth.y * 0.5) * tall - y)
      const share = off / Math.max(size, 26)
      if (share < least) {
        least = share
        best = act
      }
    }
    relics.within(traveller.s).forEach((i) => offer(relics.at[i], 0.35, () => relics.take(i)))
    if (robot.group.visible && robot.awake) offer(robot.top, 0.4, () => robot.poke())
    helpers.faces().forEach((at, i) => offer(at, 0.6, () => helpers.poke(i)))
    return best as (() => void) | null
  }

  /* A thing is only really handed to the graphics card the first time it is drawn, and the walk would
     catch on that each time something new came round a bend. So everything is drawn once ahead of
     time, in view or not, into a corner that the picture proper then covers. */
  const things: Object3D[] = [],
    cold: Object3D[] = []
  function warm(count: number) {
    const some = new Set<Object3D | null>()
    for (const one of cold.splice(0, count))
      for (let o: Object3D | null = one; o; o = o.parent) some.add(o)
    const before = things.map(({ visible, frustumCulled }) => ({ visible, frustumCulled }))
    for (const one of things) {
      one.visible = some.has(one)
      one.frustumCulled = false
    }
    const shadows = renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate = false
    renderer.setScissor(0, 0, 8, 8)
    renderer.setScissorTest(true)
    renderer.render(scene, camera)
    renderer.setScissorTest(false)
    renderer.shadowMap.needsUpdate = shadows
    things.forEach((one, i) => Object.assign(one, before[i]))
  }

  let disposed = false
  let frame = 0,
    last = 0,
    drawn = 0,
    shadows = 1
  renderer.shadowMap.autoUpdate = false
  const governor = createGovernor(heavy, (effort) => {
    renderer.setPixelRatio(sharpest * effort.sharpness)
    shadows = effort.shadows
    landscape.thin(effort.reach)
  })
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop)
    // a long gap means the tab was hidden — resume gently instead of leaping forward
    if (last) governor.frame(now - last)
    renderer.shadowMap.needsUpdate = drawn++ % shadows === 0
    let left = Math.min(0.25, (now - last) / 1000 || 0.016)
    last = now
    // where drawing is slow the traveller still walks at the same speed, in steps small enough
    // to be steady; only the last of them is drawn
    for (; left > 0.05; left -= 0.04) advance(0.04, false)
    advance(left)
  }

  return {
    advance,
    /* Everything the walk will need, readied before it starts rather than as it comes in sight.
       What cannot be got through in the time there is follows a little with every frame. */
    async prepare() {
      await renderer.compileAsync(scene, camera)
      scene.traverse((one) => {
        if (one === scene || (one as { isLight?: boolean }).isLight) return
        things.push(one)
        if ((one as { material?: unknown }).material) cold.push(one)
      })
      const until = performance.now() + 900
      while (cold.length && !disposed && performance.now() < until) {
        warm(12)
        await pause()
      }
      renderer.shadowMap.needsUpdate = true
    },
    /* Where the reader is and the traveller should make for, in authored seconds, 0..TOTAL. */
    setGoal(T: number) {
      goal = T
    },
    /* Where the traveller is, on the same clock. */
    get moment() {
      return moment
    },
    /* Be at `T` at once, unseen: for a jump rather than a walk. */
    settle(T: number) {
      clock.set((goal = T))
      for (let i = 0; i < 70; i++) advance(1 / 30, false)
    },
    /* Whether there is something at this point to touch, and touching it. */
    canTouch: (x: number, y: number) => touchable(x, y) !== null,
    touch(x: number, y: number) {
      touchable(x, y)?.()
    },
    stir: camps.poke,
    /* In (less than 0) or out by so much, as far as it goes either way. */
    zoomBy(amount: number) {
      zoom = Math.max(-1, Math.min(1, zoom + amount))
    },
    turnBy(radians: number) {
      orbit += radians
    },
    hold(on: boolean) {
      held = on
    },
    setPointer(x: number, y: number) {
      pointer = { x, y }
    },
    setTheme(isDark: boolean) {
      dark = isDark
      const p = (palette = dark ? palettes.dark : palettes.light)
      cloud.set(dark ? '#5d8593' : '#eef6ee')
      ember.visible = dark
      ember.color.set(p.glow)
      fill.color.set(p.fill)
      fill.groundColor.set(p.bounce)
      motes.material.size = dark ? 0.085 : 0.055
      printMaterial.color.set(p.hair)
      motes.material.color.set(p.pollen)
      motes.material.blending = dark ? AdditiveBlending : 1
      landscape.paint(p)
      gateway.paint(p)
      bridge.paint(p)
      ridges.paint(p)
      palace.paint(p, dark)
      traveller.paint(p)
      robot.paint(p)
      keepsakes.paint(p)
      waypoints.paint(p, dark)
      helpers.paint(p, dark)
      camps.paint(p, dark)
      relics.paint(p, dark)
      debris.paint(p)
      weather.paint(dark)
      creatures.paint(dark)
    },
    /* `seen` is how much of the height always shows. The picture is composed to that, and carries on
       below it: more of the ground at his feet, for when a phone's address bar is out of the way. */
    resize(width: number, height: number, seen = height) {
      renderer.setSize((wide = width), (tall = height), false)
      camera.aspect = width / seen
      camera.setViewOffset(width, seen, 0, 0, width, height)
      narrow = clamp01((1.35 - camera.aspect) / 0.8)
      waypoints.fit(narrow)
      helpers.fit(narrow)
      landscape.again()
      // a new size wipes the canvas, which would show for a moment as a flash
      if (frame) advance(0.004)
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
      disposed = true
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
      weather.dispose()
      landscape.dispose()
      palace.dispose()
      green.shadow.dispose()
      sun.dispose()
      renderer.dispose()
    },
  }
}

/* The rope bridge over the ravine, and the fall that cut it. The deck gives a little under the
   traveller: `sag` in path.ts carries their weight to the planks, the ropes and their own feet. */

import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Points,
  PointsMaterial,
  Quaternion,
  Euler,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Plant, foliage } from './foliage'
import type { Palette } from './palette'
import {
  BRIDGE_HALF,
  LANDMARKS,
  X_BRIDGE,
  damp,
  groundY,
  headingAt,
  mix,
  pathZ,
  rnd,
  roadPoint,
  sAt,
  sag,
  smooth,
  walkY,
  xAt,
} from './path'
import { flowing, grained, mossy, sagging } from './shader'
import { Masonry } from './stonework'
import { ribbon, softDisc } from './water'

const RAIL = 0.74

export function createBridge(time: { value: number }) {
  const group = new Group()
  const along = (u: number, side: number, up: number) => {
    const x = X_BRIDGE + u * BRIDGE_HALF
    const p = roadPoint(sAt(x), side)
    p.y = walkY(x, pathZ(x)) + up
    return p
  }
  const timber = new MeshLambertMaterial({ flatShading: true }),
    rope = new MeshLambertMaterial(),
    posts = new MeshLambertMaterial({ flatShading: true })
  sagging(timber)
  sagging(rope)
  grained(timber, { size: 0.9 })
  grained(posts, { size: 0.9 })

  /* ---------- deck ---------- */
  const PLANKS = 60
  const planks = new InstancedMesh(new BoxGeometry(1, 0.065, 1), timber, PLANKS)
  const m = new Matrix4(),
    q = new Quaternion(),
    tone = new Color()
  for (let i = 0; i < PLANKS; i++) {
    const p = along(((i + 0.5) / PLANKS) * 2 - 1, (rnd(i * 5) - 0.5) * 0.09, -0.035)
    q.setFromEuler(
      new Euler(
        (rnd(i * 3) - 0.5) * 0.05,
        headingAt(sAt(p.x)) + (rnd(i * 7) - 0.5) * 0.09,
        (rnd(i * 9) - 0.5) * 0.05,
      ),
    )
    m.compose(p, q, new Vector3(mix(0.21, 0.29, rnd(i)), 1, mix(1.36, 1.66, rnd(i * 11))))
    planks.setMatrixAt(i, m)
    planks.setColorAt(i, tone.setScalar(mix(0.72, 1.18, rnd(i * 13))))
  }
  planks.castShadow = planks.receiveShadow = true
  group.add(planks)

  /* ---------- ropes ---------- */
  const cords: BufferGeometry[] = []
  const rail = (u: number, side: number) => along(u, side * RAIL, 1.4 - 0.45 * (1 - u * u))
  const line = (points: Vector3[], r: number, steps: number, sides = 5) =>
    cords.push(new TubeGeometry(new CatmullRomCurve3(points), steps, r, sides))
  const us = Array.from({ length: 25 }, (_, i) => (i / 24) * 2.04 - 1.02)
  for (const side of [-1, 1]) {
    line(
      us.map((u) => rail(u, side)),
      0.03,
      72,
      6,
    )
    line(
      us.map((u) => along(u, side * 0.62, -0.09)),
      0.034,
      72,
    )
    const N = 19
    for (let i = 0; i < N; i++) {
      const u = ((i + 0.5) / N) * 2 - 1
      const top = rail(u, side),
        foot = along(u, side * 0.62, -0.08)
      line([top, top.clone().lerp(foot, 0.5), foot], 0.012, 2, 4)
      // a turn of cord where it is tied on, with an end left hanging
      const knot = new TorusGeometry(0.036, 0.014, 5, 8).rotateY(Math.PI / 2)
      cords.push(knot.translate(top.x, top.y, top.z))
      if (i % 3 === 0)
        line(
          [top, along(u + 0.006, side * 0.78, 0).setY(top.y - 0.14 - rnd(i) * 0.16)],
          0.009,
          1,
          4,
        )
    }
  }
  const ropes = new Mesh(mergeGeometries(cords), rope)
  ropes.castShadow = true
  group.add(ropes)

  /* ---------- posts and footings ---------- */
  const poles: BufferGeometry[] = [],
    footing = new Masonry()
  for (const u of [-1.02, 1.02])
    for (const side of [-1, 1]) {
      const p = along(u, side * 0.8, 0)
      const base = groundY(p.x, p.z)
      const lean = u * 0.05
      const pole = (r0: number, r1: number, h: number, y: number) =>
        poles.push(
          new CylinderGeometry(r1, r0, h, 8)
            .translate(0, y, 0)
            .rotateZ(-lean)
            .translate(p.x, base, p.z),
        )
      pole(0.13, 0.1, 2.3, 0.75)
      pole(0.12, 0.15, 0.12, 1.94)
      pole(0.15, 0.03, 0.2, 2.1)
      for (const y of [1.34, 1.4, 1.46])
        poles.push(
          new TorusGeometry(0.115, 0.022, 5, 12).rotateX(Math.PI / 2).translate(p.x, base + y, p.z),
        )
      const yaw = headingAt(sAt(p.x))
      footing.block([0.72, 0.5, 0.62], [p.x, base + 0.05, p.z], { turn: [0, yaw, 0], wear: 0.1 })
      footing.block([0.5, 0.36, 0.46], [p.x + u * 0.62, base, p.z + side * 0.2], {
        turn: [0.1, yaw + 0.5, 0.1],
        wear: 0.12,
      })
    }
  const uprights = new Mesh(mergeGeometries(poles.map((g) => g.toNonIndexed())), posts)
  const moss = { value: new Color() }
  const rock = new MeshLambertMaterial({ vertexColors: true, flatShading: true })
  mossy(rock, moss)
  const blocks = new Mesh(footing.build(), rock)
  ;[uprights, blocks].forEach((one) => (one.castShadow = one.receiveShadow = true))
  group.add(uprights, blocks)

  /* ---------- creepers ---------- */
  const green = foliage(time), // its own, for it gives with the bridge
    leaf = green.dress()
  sagging(leaf)
  const growth = new Plant()
  for (let i = 0; i < 20; i++) {
    const u = mix(-1, 1, rnd(i * 3.7 + 1)) // thickest near the ends
    const end = Math.abs(u)
    if (rnd(i * 5.1) > 0.35 + end) continue
    growth.vine(along(u, (i % 2 ? 1 : -1) * 0.62, -0.1), mix(0.5, 2.3, rnd(i * 2.2) * end), i)
  }
  const creepers = new InstancedMesh(growth.build(), leaf, 1)
  creepers.setMatrixAt(0, new Matrix4())
  creepers.castShadow = true
  creepers.customDepthMaterial = green.shadow
  creepers.frustumCulled = false
  group.add(creepers)

  /* ---------- the fall ---------- */
  const water = new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide })
  flowing(water, time)
  const OFF = -8.5 // beyond the bridge, over the far wall of the ravine
  const middle = X_BRIDGE + 5 * Math.sin(OFF * 0.055)
  const stream: Vector3[] = []
  const surface = (x: number) => {
    const z = pathZ(x) + OFF + Math.sin(x * 0.5) * 0.3
    return new Vector3(x, groundY(x, z) + 0.07, z)
  }
  for (let d = 17; d > 8; d -= 0.75) stream.push(surface(middle + d))
  const lip = stream[stream.length - 1]
  for (let k = 1; k <= 16; k++) {
    // thrown clear of the rock, then straight down
    const t = k / 16
    const p = lip.clone()
    p.x -= 3.4 * Math.sqrt(t) + 0.2 * k * t * 0.4
    p.y -= 15 * t * t * 0.55 + 15 * t * 0.45
    stream.push(p)
  }
  const fall = new Mesh(
    ribbon(stream, new Vector3(0, 0, 1), (t) => mix(1.5, 3.1, smooth(0.35, 1, t))),
    water,
  )
  fall.renderOrder = 2
  group.add(fall)
  // spray, drifting up from where it lands
  const foot = stream[stream.length - 1]
  const puffs = Array.from({ length: 14 }, (_, i) => ({
    x: foot.x - 0.6 + (rnd(i) - 0.5) * 3.4,
    z: foot.z + (rnd(i * 3) - 0.5) * 5,
    phase: rnd(i * 7),
  }))
  const spray = new BufferGeometry()
  const sprayAt = new Float32BufferAttribute(new Float32Array(puffs.length * 3), 3)
  spray.setAttribute('position', sprayAt)
  const mist = new PointsMaterial({
    size: 5.5,
    map: softDisc(),
    transparent: true,
    depthWrite: false,
    opacity: 0.32,
  })
  const cloud = new Points(spray, mist)
  cloud.frustumCulled = false
  cloud.renderOrder = 3
  group.add(cloud)

  const spume = new Color()
  return {
    group,
    /* Weight on the deck, eased, with a little give at each step. */
    bear(s: number, moving: number, dt: number) {
      const on = Math.abs(s - LANDMARKS.bridge) < BRIDGE_HALF + 0.6
      sag.x = xAt(s)
      const spring = 0.035 * moving * Math.sin(time.value * 9)
      sag.depth = damp(sag.depth, on ? 0.2 + spring : 0, 7, dt)
      group.visible = Math.abs(s - LANDMARKS.bridge) < 75
      puffs.forEach(({ x, z, phase }, i) => {
        const rise = (time.value * 0.09 + phase) % 1
        sprayAt.setXYZ(i, x - rise * 1.5, foot.y + 1 + rise * 5, z + Math.sin(rise * 4 + i) * 0.8)
      })
      sprayAt.needsUpdate = true
    },
    paint(p: Palette) {
      timber.color.set(p.timber)
      posts.color.set(p.timber)
      rope.color.set(p.rope)
      rock.color.set(p.stone)
      moss.value.set(p.moss)
      green.tint.value.set(p.leaf)
      water.color.set(p.water)
      spume.set(p.water)
    },
    /* The spray hangs in whatever air the weather makes. */
    air(sky: Color) {
      mist.color.copy(spume).lerp(sky, 0.5)
    },
  }
}

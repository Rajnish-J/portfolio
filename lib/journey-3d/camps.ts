/* The two camps: one on the first summit, where college ends, and one in the middle of the helpers,
   where the job he has now begins. Each is a fire in a ring of stones with somewhere to sit and
   something to sleep under. The page hangs a tag on each fire (journey-3d-scene.tsx), and what is
   written there is in lib/journey-checkpoints.ts.

   A fire is embers until he comes near, then it flares up; how much follows from where he is, so
   it dies down again when the reader goes back. */

import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  AdditiveBlending,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
  type BufferAttribute,
  type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { CampName } from '@/lib/journey-checkpoints'
import { assembly, frozen } from './assembly'
import { createFlames, createRising } from './fire'
import { Plant, type Green } from './foliage'
import { bamboo, grown, lash, log, thatch } from './jungle-kit'
import { inView, setDown } from './keepsakes'
import { boulder } from './landscape'
import type { Palette } from './palette'
import { groundY, mix, rnd, smooth } from './path'
import { gilded, grained, mossy, worn } from './shader'
import { STOPS, type Stop } from './stops'
import { softDisc } from './water'

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const LAID = {
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
} as const
const NEAR = 3, // how close he is, in metres, when a fire is burning at its best
  FAR = 10 // and when it begins to catch

/* Where each camp is, and where its shelter stands from the fire: x along the road, z away from
   it, and which way the open side looks. */
const CAMPS: {
  name: CampName
  stop: Stop
  shelter: [number, number, number]
  seats: number[][]
}[] = [
  {
    name: 'college',
    stop: STOPS.summit,
    shelter: [1.5, 1.9, -1.15],
    seats: [
      [1.05, -0.75, 0.6],
      [-0.35, 1.25, 1.35],
    ],
  },
  {
    name: 'associate',
    stop: STOPS.helpers,
    // across the road from the fire: on this side it would come between him and the lens
    shelter: [1.3, -4.7, 0.3],
    seats: [],
  },
]

export function createCamps(time: { value: number }, green: Green, heavy: boolean) {
  const group = new Group()
  const bark = new MeshLambertMaterial(),
    cut = new MeshLambertMaterial(),
    cane = new MeshLambertMaterial(),
    rope = new MeshLambertMaterial(),
    stone = new MeshLambertMaterial(),
    cloth = new MeshLambertMaterial(),
    blue = new MeshLambertMaterial(),
    paper = new MeshLambertMaterial(),
    black = new MeshLambertMaterial(),
    gold = new MeshLambertMaterial(),
    coal = new MeshBasicMaterial(),
    ash = new MeshBasicMaterial({ ...LAID, map: softDisc() })
  const moss = { value: new Color() }
  grained(bark, { size: 0.7 })
  grained(cut, { size: 0.5, strength: 0.4 })
  grained(cane, { size: 1.3, strength: 0.35 })
  mossy(stone, moss, { of: 'rock', size: 1.1 })
  worn(cloth)
  worn(blue)
  worn(black, 0.2)
  gilded(gold, { size: 1.3 })
  const pebble = boulder()

  const camps = CAMPS.map(({ name, stop, shelter, seats }, id) => {
    const place = new Group(),
      spot = setDown(place, stop)
    place.updateWorldMatrix(true, true)
    const probe = V(0, 0, 0)
    /* Stands `x`, `z` from the fire, on whatever ground there is. */
    const floor = (x: number, z: number) => {
      spot.localToWorld(probe.set(x, 0, z))
      return groundY(probe.x, probe.z) - place.position.y
    }
    const models: Object3D[] = []
    const model = (x = 0, z = 0, turn = 0) => {
      const one = new Group()
      one.position.set(x, floor(x, z), z)
      one.rotation.y = turn
      spot.add(one)
      models.push(one)
      return one
    }

    /* ---------- the hearth ---------- */
    const hearth = assembly()
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rnd(i + id) * 0.2,
        r = mix(0.095, 0.14, rnd(i * 3.7 + id))
      const x = Math.cos(a) * 0.45,
        z = Math.sin(a) * 0.45
      hearth.add(
        stone,
        pebble.clone().scale(r * 1.15, r * 0.85, r),
        [x, floor(x, z) - floor(0, 0) + r * 0.32, z],
        [rnd(i) * 0.5, rnd(i * 5) * 6, 0],
      )
    }
    // logs leaning together over the coals
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3 + rnd(i * 2.1 + id) * 0.4,
        foot = mix(0.27, 0.36, rnd(i * 4.3))
      log(
        hearth,
        bark,
        cut,
        [Math.cos(a) * foot, 0.03, Math.sin(a) * foot],
        [-Math.cos(a) * 0.05, mix(0.3, 0.4, rnd(i * 1.9)), -Math.sin(a) * 0.05],
        mix(0.034, 0.05, rnd(i * 7.7)),
      )
    }
    for (let i = 0; i < 16; i++) {
      const a = rnd(i * 2.9) * 6.3,
        r = Math.sqrt(rnd(i * 5.3)) * 0.26
      hearth.add(
        coal,
        new IcosahedronGeometry(mix(0.028, 0.055, rnd(i * 7.1)), 0),
        [Math.cos(a) * r, 0.04, Math.sin(a) * r],
        [rnd(i) * 3, rnd(i + 5) * 3, 0],
      )
    }
    hearth.build(model())

    /* ---------- somewhere to sit ---------- */
    seats.forEach(([x, z, turn], i) => {
      const r = mix(0.15, 0.17, rnd(i))
      log(assembly(), bark, cut, [-0.55, r * 0.75, 0], [0.55, r * 0.7, 0], r).build(
        model(x, z, turn),
      )
    })

    /* ---------- and to sleep under ---------- */
    const [sx, sz, facing] = shelter
    const roof = model(sx, sz, facing)
    const under = (x: number, z: number) => {
      const c = Math.cos(facing),
        s = Math.sin(facing)
      return floor(sx + x * c + z * s, sz - x * s + z * c) - roof.position.y
    }
    const frame = assembly()
    const RIDGE = 1.5,
      WIDE = 0.98
    for (const x of [-WIDE, WIDE]) {
      const y = under(x, 0.55)
      bamboo(frame, cane, [x * 1.04, y - 0.15, 0.62], [x, RIDGE, 0.5], 0.036)
      // the fork that the ridge lies in
      frame.rod(cane, [x, RIDGE - 0.16, 0.51], [x * 1.09, RIDGE + 0.13, 0.42], 0.018)
      lash(frame, rope, [x, RIDGE - 0.03, 0.5], 0.05, [1, 0, 0.2])
    }
    bamboo(frame, cane, [-WIDE - 0.2, RIDGE, 0.5], [WIDE + 0.2, RIDGE + 0.02, 0.5], 0.032)
    const back = Math.max(...[-WIDE, 0, WIDE].map((x) => under(x, -1.25)))
    for (const x of [-0.95, -0.32, 0.32, 0.95])
      bamboo(frame, cane, [x, back - 0.05, -1.3], [x, RIDGE + 0.03, 0.55], 0.021)
    for (const t of [0.3, 0.62])
      frame.rod(
        cane,
        [-1.05, mix(RIDGE, back, t) + 0.03, mix(0.55, -1.3, t)],
        [1.05, mix(RIDGE, back, t) + 0.03, mix(0.55, -1.3, t)],
        0.014,
      )
    // his bed: a mat, and a blanket still rolled
    frame
      .add(cane, new BoxGeometry(1.5, 0.02, 0.62), [0, under(0, -0.3) + 0.05, -0.3])
      .add(cloth, new CylinderGeometry(0.1, 0.1, 0.52, 12).rotateX(Math.PI / 2), [
        -0.62,
        under(-0.62, -0.3) + 0.15,
        -0.3,
      ])
    frame.build(roof)
    const leaves = new Plant()
    thatch(
      leaves,
      V(-1.14, RIDGE + 0.05, 0.66),
      V(1.14, RIDGE + 0.05, 0.66),
      V(0, back - RIDGE + 0.04, -2),
      id * 71 + 5,
    )

    /* ---------- what college left him with ---------- */
    if (name === 'college') {
      const seat = model(0.12, -1.18, 0.5)
      const pile = assembly().add(stone, pebble.clone().scale(0.32, 0.13, 0.25), [0, 0.03, 0])
      ;[
        [0.36, 0.07, 0.27, blue, 0.1],
        [0.33, 0.055, 0.25, cloth, -0.25],
        [0.31, 0.065, 0.24, black, 0.3],
        [0.27, 0.045, 0.2, blue, -0.05],
      ].reduce((y, [w, h, d, cover, turn]) => {
        const [wide, high, deep, yaw] = [w, h, d, turn] as number[]
        for (const side of [-1, 1])
          pile.add(
            cover as MeshLambertMaterial,
            new BoxGeometry(wide, 0.009, deep),
            [0, y + high / 2 + (side * (high - 0.009)) / 2, 0],
            [0, yaw, 0],
          )
        pile
          .add(
            paper,
            new BoxGeometry(wide - 0.03, high - 0.018, deep - 0.02),
            [0, y + high / 2, 0],
            [0, yaw, 0],
          )
          .add(
            cover as MeshLambertMaterial,
            new BoxGeometry(0.012, high, deep).translate(-wide / 2, 0, 0),
            [0, y + high / 2, 0],
            [0, yaw, 0],
          )
        return y + high
      }, 0.15)
      pile.build(seat)

      // the cap he threw, on a pole where it can be seen from the road
      const mast = model(0.75, 0.95, 0.4)
      const pole = assembly()
      bamboo(pole, cane, [0, -0.3, 0], [0.04, 1.72, 0], 0.028)
      lash(pole, rope, [0.035, 1.5, 0], 0.028)
      pole.build(mast)
      const cap = new Group()
      cap.position.set(0.04, 1.72, 0)
      cap.rotation.set(0.16, 0.5, -0.22)
      mast.add(cap)
      assembly()
        .add(black, new CylinderGeometry(0.135, 0.15, 0.12, 18), [0, 0.03, 0])
        .add(black, new RoundedBoxGeometry(0.5, 0.022, 0.5, 2, 0.008), [0, 0.1, 0])
        .add(gold, new SphereGeometry(0.02, 8, 6), [0, 0.115, 0])
        .rod(gold, [0, 0.118, 0], [0.24, 0.114, 0.13], 0.007, 5)
        .rod(gold, [0.24, 0.114, 0.13], [0.262, -0.05, 0.142], 0.007, 5)
        .add(gold, new CylinderGeometry(0.012, 0.03, 0.1, 8), [0.265, -0.09, 0.144])
        .build(cap)
    }

    const still = frozen(models, spot)
    still.traverse((o) => (o.receiveShadow = true))
    models.forEach((one) => one.removeFromParent())
    spot.add(still)
    // `roof` is only taken out of the drawing: its place is still wanted, for the leaves
    spot.add(roof)
    const cover = grown(leaves, green, roof)
    roof.removeFromParent()

    /* ---------- scorched ground, and the light on it ---------- */
    const disc = softDisc()
    /* A round patch laid over the ground, following the lie of it. */
    const patch = (across: number, material: MeshBasicMaterial, order: number) => {
      const g = new PlaneGeometry(across, across, 14, 14).rotateX(-Math.PI / 2)
      const p = g.attributes.position as BufferAttribute
      for (let i = 0; i < p.count; i++)
        p.setY(i, floor(p.getX(i), p.getZ(i)) + 0.012 + order * 0.006)
      const mesh = new Mesh(g, material)
      mesh.renderOrder = order
      spot.add(mesh)
    }
    const pool = new MeshBasicMaterial({ ...LAID, map: disc, blending: AdditiveBlending })
    patch(1.7, ash, 1)
    patch(5.4, pool, 2)

    /* ---------- the fire itself ---------- */
    const now = { value: 0 },
      thin = { value: 0 }
    const middle = spot.localToWorld(V(0, floor(0, 0) + 0.05, 0))
    const fire = createFlames(
      [
        [0, 0, 0.56],
        [0.13, 0.05, 0.42],
        [-0.12, 0.09, 0.38],
        [0.03, -0.15, 0.36],
        [-0.06, 0.02, 0.48],
      ].map(([x, z, size]) => ({
        at: middle.clone().add(V(x, 0, z)),
        size,
        litAt: 0,
      })),
      { time, now, thin, bloom: 1.5 },
    )
    const sparks = createRising(middle.clone().add(V(0, 0.4, 0)), {
      time,
      now,
      thin,
      count: heavy ? 22 : 12,
      size: 0.035,
      climb: 1.9,
      seconds: 2.4,
    })
    const smoke = createRising(middle.clone().add(V(0, 0.75, 0)), {
      time,
      now,
      thin,
      count: heavy ? 14 : 9,
      size: 0.42,
      climb: 3.6,
      swell: 3.4,
      seconds: 7,
    })
    const all = new Group()
    all.add(place, cover, ...fire.parts, smoke.rising, sparks.rising)
    group.add(all)
    return { name, stop, all, now, thin, middle, fire, sparks, smoke, pool }
  })

  const flare = camps.map(() => 0) // 1 when a fire has just been stirred, and then less
  let before = 0
  let shine = 0 // how much of the fire's light shows on the ground
  const embers = new Color(),
    ablaze = new Color(),
    /* The middle of the flames, where a hand or a light would go. */
    heart = camps.map(({ middle }) => middle.clone().add(V(0, 0.42, 0)))

  return {
    group,
    fires: camps.map(({ name }, i) => ({ name, at: heart[i], lit: 0 })),
    /* A stirred fire throws its light wide for a moment. */
    poke(name: CampName) {
      flare[camps.findIndex((one) => one.name === name)] = 1
    },
    update(s: number, eye: Vector3, near: number, far: number, clock: number) {
      const flicker = 0.88 + 0.08 * Math.sin(clock * 11) + 0.05 * Math.sin(clock * 17.3)
      const dt = Math.max(0, clock - before)
      before = clock
      camps.forEach(({ stop, all, now, thin, middle, pool }, i) => {
        all.visible = inView(stop, s, far)
        const caught = all.visible ? smooth(FAR, NEAR, stop.s - s) : 0
        this.fires[i].lit = caught
        if (!all.visible) return
        flare[i] = Math.max(0, flare[i] - dt / 1.4)
        // 0.45 is where the flames themselves flare (LIT in fire.ts)
        now.value = mix(mix(0.13, 1.2, caught), 0.45, flare[i])
        thin.value = smooth(near, far, eye.distanceTo(middle))
        pool.opacity = shine * flicker * mix(0.12, 1, caught) * (1 + flare[i]) * (1 - thin.value)
      })
      // one lot of coals between them, for he is never near both
      const lit = Math.max(...this.fires.map((one) => one.lit))
      coal.color
        .lerpColors(embers, ablaze, lit)
        .multiplyScalar(0.86 + 0.14 * Math.sin(clock * 3.1) * Math.sin(clock * 1.3))
    },
    paint(p: Palette, isDark: boolean) {
      bark.color.set(p.timber)
      cut.color.set(p.willow)
      cane.color.set(p.cane)
      rope.color.set(p.rope)
      stone.color.set(p.rock)
      moss.value.set(p.moss)
      cloth.color.set(p.warm).multiplyScalar(0.62)
      blue.color.set(p.banner)
      paper.color.set(p.uniform)
      black.color.set(p.boots).multiplyScalar(0.7)
      gold.color.set(p.gold)
      ash.color.set('#17110c')
      ash.opacity = 0.75
      embers.set('#a8380f')
      ablaze.set('#ff9a3c')
      shine = isDark ? 0.5 : 0.16
      for (const { fire, sparks, smoke, pool } of camps) {
        fire.paint(p, isDark)
        pool.color.set('#ff7a24')
        sparks.material.color.set('#ffb65c')
        sparks.material.blending = AdditiveBlending
        smoke.material.color.set(isDark ? '#5b6a6e' : '#d9dccf')
        smoke.material.blending = NormalBlending
        smoke.material.opacity = isDark ? 0.16 : 0.26
      }
    },
  }
}

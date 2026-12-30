/* The traveller. No baked animation: the walk is worked out every frame from the distance
   actually covered, so it holds up at any scroll speed, uphill, backwards, or stopped dead.

   - A planted foot is pinned to a spot on the ground and stays there until its next step.
   - Legs are solved from hip to foot (two-bone IK); the hips ride on whatever the legs allow.
   - Stopping mid-stride finishes the step and settles into a breathing idle.
   - Hands are placed the same way when they have something to hold: pack straps, the bridge's
     ropes, a walking stick, the brow, the robot's back.
   - The body and the clothes are shaped in figure.ts, and which of them are worn is up to
     stages.ts; every length below is for a grown traveller.

   Model axes: +x forward, +y up, +z the traveller's right. */

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  Vector2,
  Vector3,
  type Material,
  type Object3D,
} from 'three'
import {
  bandGeometry,
  bedrollGeometry,
  beltGeometry,
  bootGeometry,
  coatGeometry,
  eyesGeometry,
  hairGeometry,
  handGeometry,
  hatGeometry,
  headGeometry,
  jacketGeometry,
  lanternGeometry,
  limbGeometry,
  mopGeometry,
  packGeometry,
  scarfGeometry,
  seatGeometry,
  strapsGeometry,
} from './figure'
import type { Palette } from './palette'
import type { Person } from './person'
import { track } from './camera'
import {
  BRIDGE_HALF,
  LANDMARKS,
  clamp01,
  damp,
  headingAt,
  mix,
  roadPoint,
  smooth,
  walkY,
} from './path'
import { worn } from './shader'
import { stageAt } from './stages'
import { gustAt } from './wind'

const TAU = Math.PI * 2
const THIGH = 0.43,
  SHIN = 0.42,
  ANKLE = 0.085,
  LEG = THIGH + SHIN,
  STANCE_HALF = 0.075,
  CHEST = 0.43,
  UPPER_ARM = 0.27,
  FOREARM = 0.25

/* The lengths he is made to: these for the figure shaped here, and a person's own (person.ts)
   where there is one. A boy's are not a man's made smaller, so they change as he grows. */
export type Build = typeof SHAPED
const SHAPED = {
  thigh: THIGH,
  shin: SHIN,
  ankle: ANKLE, // over the ground, in its boot
  hip: 0.092, // from the middle
  shoulder: new Vector3(0, CHEST - 0.035, 0.182), // from the foot of the spine, his right
  upper: UPPER_ARM,
  hand: 0.3, // elbow to the middle of the palm
  neck: new Vector3(0.012, 0.49, 0),
  head: 0.085,
  heel: -0.075, // behind the ankle, and the ball of the foot before it
  ball: 0.105,
}
const HEEL = new Vector2(),
  BALL = new Vector2()
const SOFT = 70 // how sharply the shorter leg takes the hips from the longer; higher is sharper

type Foot = {
  side: 1 | -1
  offset: number // where in the stride cycle this foot lives
  s: number // position along the road
  from: number // where the current step left the ground
  air: number // 0..1 through a step, or -1 while planted
  settling: boolean // stepping on the clock (coming to rest) rather than with the stride
  pitch: number
  slope: number // of the ground under it
  lift: number
  ankle: Vector3
}

/* One foot's pitch around a whole stride: heel strike, foot flat, rolling off the ball, then
   swinging through to the next heel strike. 0..1 is on the ground and 1..2 in the air. */
const PITCH = [
  [0, 0.3],
  [0.2, 0],
  [0.5, 0],
  [1, -0.72],
  [1.2, -0.78],
  [1.72, 0.12],
  [2, 0.3],
]

export function createTraveller(person: Person | null = null) {
  const root = new Group()
  if (person) root.add(person.group)
  const build = person?.build ?? SHAPED
  const dyed = () => new MeshLambertMaterial({ vertexColors: true })
  const mat = {
    shirt: dyed(),
    hat: dyed(),
    trousers: dyed(),
    shin: dyed(), // bare below a schoolchild's shorts
    timber: new MeshLambertMaterial(),
    glass: new MeshBasicMaterial(),
    boots: dyed(),
    pack: dyed(),
    skin: dyed(),
    hair: dyed(),
    white: dyed(), // of the eyes
    warm: new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }),
  }
  for (const cloth of [mat.shirt, mat.trousers, mat.shin]) worn(cloth, 0.16)
  for (const hide of [mat.pack, mat.hat, mat.boots]) worn(hide, 0.28)
  const add = (
    parent: Object3D,
    geometry: BufferGeometry,
    material: Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const m = new Mesh(geometry, material)
    m.position.set(x, y, z)
    m.castShadow = true
    parent.add(m)
    return m
  }

  /* A part of the body itself: only where it hangs from, if there is a person to be it. */
  const flesh = (parent: Object3D, shape: () => BufferGeometry, material: Material) => {
    if (!person) return add(parent, shape(), material)
    const joint = new Group()
    parent.add(joint)
    return joint
  }

  /* ---------- body ---------- */
  const pelvis = new Group(),
    spine = new Group(),
    neck = new Group()
  root.add(pelvis)
  pelvis.add(spine)
  spine.position.y = 0.06
  flesh(spine, coatGeometry, mat.shirt)
  flesh(pelvis, seatGeometry, mat.trousers)
  add(spine, scarfGeometry(), mat.warm)
  // what turns the shirt into a field jacket
  const jacket = new Group()
  spine.add(jacket)
  flesh(jacket, jacketGeometry, mat.shirt)
  flesh(jacket, beltGeometry, mat.boots)

  const pack = new Group()
  pack.position.set(-0.19, 0.24, 0)
  spine.add(pack)
  add(pack, packGeometry(), mat.pack)
  flesh(spine, strapsGeometry, mat.pack)
  const bedroll = add(pack, bedrollGeometry(), mat.hat, 0, 0.28, 0)
  // a lantern slung from the pack, swinging with the walk
  const lantern = new Group()
  lantern.position.set(-0.06, 0.02, 0.2)
  pack.add(lantern)
  add(lantern, lanternGeometry(), mat.boots)
  add(lantern, new CylinderGeometry(0.031, 0.031, 0.08, 12), mat.glass, 0, -0.1, 0)

  // head
  spine.add(neck)
  const head = new Group()
  neck.add(head)
  flesh(head, headGeometry, mat.skin)
  flesh(head, eyesGeometry, mat.white)
  flesh(head, hairGeometry, mat.hair)
  const mop = flesh(head, mopGeometry, mat.hair) // what the hat will flatten
  // tipped back a little, with a band to match the scarf
  const hat = new Group()
  hat.position.set(-0.012, 0.185, 0)
  hat.rotation.z = 0.1
  head.add(hat)
  flesh(hat, hatGeometry, mat.hat)
  flesh(hat, bandGeometry, mat.warm)

  /* ---------- limbs ---------- */
  const arms = ([1, -1] as const).map((side) => {
    const shoulder = new Group(),
      elbow = new Group()
    spine.add(shoulder)
    shoulder.add(elbow)
    flesh(
      shoulder,
      () =>
        limbGeometry(UPPER_ARM, [0.062, 0.061, 0.055], (t) => 0.0035 + 0.005 * smooth(0.5, 1, t), {
          seed: side * 2 + 3,
        }),
      mat.shirt,
    )
    flesh(
      elbow,
      () =>
        limbGeometry(
          FOREARM - 0.018,
          [0.055, 0.053, 0.043],
          (t) => 0.006 * (1 - smooth(0.1, 0.8, t)),
          {
            seed: side * 3 + 5,
            hem: 0.14,
          },
        ),
      mat.shirt,
    )
    flesh(elbow, () => handGeometry(side), mat.skin)
    return { side, shoulder, elbow }
  })
  const legs = ([1, -1] as const).map((side) => {
    const thigh = flesh(
      root,
      () =>
        limbGeometry(THIGH, [0.08, 0.09, 0.083, 0.074], (t) => 0.004 + 0.005 * smooth(0.55, 1, t), {
          seed: side + 7,
        }),
      mat.trousers,
    )
    const shin = flesh(
      root,
      () =>
        limbGeometry(
          SHIN,
          [0.074, 0.073, 0.071, 0.067, 0.062, 0.043, 0.038],
          (t) =>
            0.005 * (1 - smooth(0, 0.3, t)) +
            0.006 * smooth(0.5, 0.7, t) * (1 - smooth(0.74, 0.85, t)),
          { seed: side * 2 + 9 },
        ),
      mat.shin,
    )
    const boot = flesh(root, () => bootGeometry(ANKLE), mat.boots)
    return { side, thigh, shin, boot }
  })

  // walking stick: a peeled branch, longer than it needs to be
  const STICK = 1.32
  const stick = add(root, new CylinderGeometry(0.02, 0.013, STICK, 7), mat.timber)
  stick.geometry.translate(0, STICK / 2, 0)

  /* ---------- scarf tail ---------- */
  const LINKS = 11,
    LINK = 0.062
  const chain = Array.from({ length: LINKS }, () => ({ now: new Vector3(), was: new Vector3() }))
  const ribbon = new BufferGeometry()
  const FINE = 4, // drawn in this many pieces for every link that is worked out
    ROWS = (LINKS - 1) * FINE + 1
  const ribbonPos = new BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(DynamicDrawUsage)
  ribbon.setAttribute('position', ribbonPos)
  ribbon.setAttribute('color', new BufferAttribute(new Float32Array(ROWS * 6).fill(1), 3))
  ribbon.setIndex(
    Array.from({ length: ROWS - 1 }, (_, i) => {
      const a = i * 2
      return [a, a + 1, a + 2, a + 1, a + 3, a + 2]
    }).flat(),
  )
  const tail = new Mesh(ribbon, mat.warm)
  tail.castShadow = true
  tail.frustumCulled = false
  root.add(tail)

  /* ---------- state ---------- */
  const feet: Foot[] = ([1, -1] as const).map((side) => ({
    side,
    offset: side === 1 ? 0 : 0.5,
    s: 0,
    from: 0,
    air: -1,
    settling: false,
    pitch: 0,
    slope: 0,
    lift: 0,
    ankle: new Vector3(),
  }))
  let s = 0,
    speed = 0,
    phase = 0,
    facing = 1, // eased -1..1: which way along the road they are looking
    wantFacing = 1,
    moving = 0, // eased 0..1
    still = 1, // seconds since last movement
    hipY = NaN,
    walking = false,
    started = false,
    wind = 1
  let stage = stageAt(0),
    size = stage.size,
    leg = LEG,
    crouch = 0,
    glance = 0, // how far the head is turned to something beside the road
    grade = 0 // how steeply the road rises ahead of them
  const hands = arms.map(() => ({ hold: 0, at: new Vector3() }))
  const tip = { s: 0, from: 0, air: -1 } // the stick's foot, planted with the opposite boot
  let onPlant: ((s: number, side: number, direction: number) => void) | null = null

  const hip = new Vector3(),
    knee = new Vector3(),
    fwd = new Vector3(),
    right = new Vector3(),
    x = new Vector3(),
    y = new Vector3(),
    z = new Vector3(),
    tmp = new Vector3(),
    ground = new Vector3(),
    basis = new Matrix4()

  /* Lay a limb from a to b with its front turned toward `front`. */
  const lay = (mesh: Object3D, a: Vector3, b: Vector3, front: Vector3) => {
    y.subVectors(a, b).normalize()
    z.crossVectors(front, y).normalize()
    x.crossVectors(y, z)
    mesh.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z))
    mesh.position.copy(a)
  }

  /* Bring a hand to a point in the chest's own space, by as much as `amount`. */
  const inward = new Vector3(),
    upper = new Vector3(),
    fore = new Vector3(),
    bent = new Quaternion()
  const hold = (i: number, target: Vector3, amount: number) => {
    const UPPER_ARM = build.upper,
      HAND = build.hand
    const { side, shoulder, elbow } = arms[i]
    if (amount < 0.002) return
    inward.subVectors(target, shoulder.position)
    const far = inward.length() || 1
    const d = Math.min(far, (UPPER_ARM + HAND) * 0.995)
    inward.divideScalar(far)
    const along = (UPPER_ARM * UPPER_ARM - HAND * HAND + d * d) / (2 * d)
    const out = Math.sqrt(Math.max(0, UPPER_ARM * UPPER_ARM - along * along))
    // elbows hang down, a little back and out
    tmp.set(-0.55, -1, side * 0.45)
    tmp.addScaledVector(inward, -tmp.dot(inward)).normalize()
    upper.copy(tmp).multiplyScalar(out).addScaledVector(inward, along)
    fore.copy(inward).multiplyScalar(d).sub(upper).normalize()
    y.copy(upper).normalize().negate()
    x.copy(fore).addScaledVector(y, -fore.dot(y))
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0).addScaledVector(y, -y.x)
    x.normalize()
    z.crossVectors(x, y)
    bent.setFromRotationMatrix(basis.makeBasis(x, y, z))
    shoulder.quaternion.slerp(bent, amount)
    elbow.rotation.z = mix(
      elbow.rotation.z,
      Math.acos(Math.max(-1, Math.min(1, -fore.dot(y)))),
      amount,
    )
  }

  const tone = {
    uniform: new Color(),
    student: new Color(),
    jacket: new Color(),
    skin: new Color(),
    trousers: new Color(),
  }
  /* A part that has not been picked up yet takes no space and casts no shadow. */
  const show = (part: Object3D, amount: number, full = 1) => {
    part.visible = amount > 0.01
    part.scale.setScalar(Math.max(0.01, amount) * full)
  }
  function dress(T: number) {
    stage = stageAt(T)
    size = stage.size
    const { young } = stage
    if (person) person.grow(young)
    const { shoulder, neck: nape } = build
    leg = person ? (build.thigh + build.shin) * size : LEG * size * mix(1, 0.93, young)
    HEEL.set(build.heel, -build.ankle)
    BALL.set(build.ball, -build.ankle)
    neck.position.copy(nape)
    head.position.y = build.head
    arms.forEach((arm) => {
      arm.shoulder.position.set(shoulder.x, shoulder.y, arm.side * shoulder.z)
      arm.elbow.position.y = -build.upper
    })
    pelvis.scale.setScalar(size)
    if (!person) head.scale.setScalar(mix(1, 1.2, young))
    mat.shirt.color
      .lerpColors(tone.uniform, tone.student, stage.student)
      .lerp(tone.jacket, stage.grown)
    mat.shin.color.lerpColors(tone.skin, tone.trousers, stage.trousers)
    show(hat, stage.hat)
    show(mop, 1 - stage.hat)
    show(bedroll, stage.bedroll)
    show(lantern, stage.lantern)
    show(jacket, stage.grown)
    show(stick, stage.stick)
    const load = mix(0.84, 1, stage.bedroll)
    pack.scale.set(load, load, load)
  }

  const reached = new Vector3()
  /* `T` is the moment in the story, which decides who they are; `pet` is something within reach
     to crouch down to, if there is one, and `sight` something beside the road worth a look. */
  function step(
    targetS: number,
    time: number,
    dt: number,
    T: number,
    pet: Vector3 | null = null,
    sight: { focus: Vector3; pull: number } | null = null,
  ) {
    dress(T)
    const whole = build.thigh + build.shin
    const thighLength = (build.thigh * leg) / whole,
      shinLength = (build.shin * leg) / whole,
      ankle = build.ankle * size
    if (!started) {
      s = targetS
      feet.forEach((f) => (f.s = s))
      started = true
    }
    // the pace is already set (clock.ts); this only takes the last of the edge off it
    const before = s
    s = damp(s, targetS, 14, dt)
    let ds = s - before
    if (Math.abs(ds) > 1.2) {
      // jumped rather than walked: arrive standing, don't drag the feet across the map
      feet.forEach((f) => {
        f.s = s
        f.air = -1
      })
      ds = 0
    }
    const v = Math.abs(ds) / dt
    speed = damp(speed, v, 6, dt)
    walking = v > (walking ? 0.12 : 0.06) && Math.abs(facing) > 0.45
    const going = walking
    still = going ? 0 : still + dt
    if (v > 0.05) wantFacing = Math.sign(ds)
    facing = damp(facing, wantFacing, 5, dt)
    const dir = wantFacing
    moving = damp(moving, going ? smooth(0, 0.9, speed) : 0, going ? 6 : 4, dt)

    const pace = speed / size // a child's trot is a grown-up's stroll
    const run = smooth(2, 3.7, pace)
    const rise = roadPoint(s + 0.7, 0, ground).y - roadPoint(s - 0.7, 0, tmp).y
    grade = damp(grade, (rise / 1.4) * dir, 5, dt)
    const steep = smooth(0.08, 0.5, Math.abs(grade))
    const stride =
      (mix(0.8, 1.6, smooth(0, 1.7, pace)) + Math.max(0, pace - 1.6) * 0.42) *
      mix(1, 0.85, steep) *
      size
    const planted = mix(0.62, 0.42, run) // share of the cycle a foot spends on the ground

    /* ---------- feet ---------- */
    if (going) {
      if (moving < 0.12 && feet.every((f) => f.air < 0)) phase = planted - 0.02 // step off cleanly
      phase = (phase + Math.abs(ds) / stride) % 1
    }
    const reach = (stride * planted) / 2
    feet.forEach((f, i) => {
      const u = (phase + f.offset) % 1
      const amp = smooth(0, 1.1, pace)
      if (going) {
        f.settling = false
        if (u >= planted) {
          if (f.air < 0) f.from = f.s
          f.air = (u - planted) / (1 - planted)
          const t = f.air
          const landing = s + dir * reach
          f.s = mix(f.from, landing, smooth(0, 1, t))
          f.lift =
            Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 1.4) *
            mix(0.055, 0.15, run) *
            mix(0.5, 1, amp) *
            mix(1, 1.5, steep)
          f.pitch = track(PITCH, 1, 1 + t) * amp
        } else {
          if (f.air >= 0) onPlant?.(f.s, f.side, dir)
          f.air = -1
          f.lift = 0
          f.pitch = track(PITCH, 1, u / planted) * amp
          if (Math.abs(f.s - s) > reach * 1.7) f.s = s + dir * (reach - (u / planted) * 2 * reach)
        }
      } else {
        // coming to rest: one tidy step per foot until both are underneath
        const home = s + dir * ((f.side === 1 ? 0.07 : -0.05) * mix(1, 3.4, crouch))
        const other = feet[1 - i]
        if (f.air < 0 && Math.abs(f.s - home) > 0.05 && other.air < 0 && still > 0.05) {
          f.air = 0
          f.from = f.s
          f.settling = true
        } else if (f.air >= 0 && !f.settling) {
          f.settling = true
          f.from = f.s
          f.air = Math.min(f.air, 0.6)
        }
        if (f.air >= 0) {
          f.air += dt / 0.42
          f.s = mix(f.from, home, smooth(0, 1, f.air))
          f.lift = damp(f.lift, Math.sin(Math.PI * clamp01(f.air)) * 0.055, 14, dt)
          if (f.air >= 1) {
            f.air = -1
            onPlant?.(f.s, f.side, dir)
          }
        } else f.lift = damp(f.lift, 0, 14, dt)
        f.pitch = damp(f.pitch, f.air >= 0 ? -0.22 * Math.sin(Math.PI * f.air) : 0, 12, dt)
      }
    })

    /* ---------- hips ---------- */
    // turning round goes by way of the camera, so the face is seen on the way
    const yaw = headingAt(s, 1.2) - (1 - facing) * (Math.PI / 2)
    fwd.set(Math.cos(yaw), 0, -Math.sin(yaw))
    right.set(Math.sin(yaw), 0, Math.cos(yaw))

    roadPoint(s, 0, ground)
    const cycle = phase * TAU
    const settle = 0.012 * Math.sin(time * 0.9)
    const sway = moving * Math.sin(cycle - 0.35) * mix(0.022, 0.012, run) + (1 - moving) * settle
    let weigh = 0
    feet.forEach((f) => {
      roadPoint(f.s, f.side * facing * STANCE_HALF * size, f.ankle)
      const slope = Math.atan2(
        walkY(f.ankle.x + fwd.x * 0.12, f.ankle.z + fwd.z * 0.12) -
          walkY(f.ankle.x - fwd.x * 0.12, f.ankle.z - fwd.z * 0.12),
        0.24,
      )
      f.slope = f.air < 0 ? slope : slope * 0.5
      // roll about the heel when toes are up, about the ball when the heel is up
      const pivot = f.pitch > 0 ? HEEL : BALL
      const c = Math.cos(f.pitch),
        n = Math.sin(f.pitch)
      f.ankle.addScaledVector(fwd, (pivot.x - (pivot.x * c - pivot.y * n)) * size)
      f.ankle.y += ankle + f.lift + (pivot.y - (pivot.x * n + pivot.y * c)) * size
      // the hips can only be as high as the legs will reach. A foot in the air asks less and less
      // and then more again, and the lowest answer wins by degrees, so nothing ever snaps
      const flat = Math.hypot(f.ankle.x - ground.x, f.ankle.z - ground.z)
      const most = leg * 0.992
      const reachable = Math.sqrt(Math.max(0.1, most * most - flat * flat))
      const slack = f.air < 0 ? 0 : 0.5 * Math.sin(Math.PI * clamp01(f.air))
      weigh += Math.exp(-SOFT * (f.ankle.y + reachable + slack - ground.y))
    })
    // down at the robot's level whenever they stop beside it
    crouch = damp(crouch, pet && still > 0.55 ? 1 : 0, going ? 9 : 3.5, dt)
    const soft = 0.05 * steep * (grade < 0 ? 1 : 0) * moving // knees give on the way down
    const stand = ground.y + ankle + leg * (mix(0.996, 0.95, run) - soft - crouch * 0.4)
    const bounce = (run * 0.035 + stage.young * moving * 0.012) * Math.cos(cycle * 2 + 2.4)
    weigh += Math.exp(-SOFT * (stand - ground.y))
    const hipTarget = Math.max(ground.y - Math.log(weigh) / SOFT, stand - 0.17) + bounce
    if (Number.isNaN(hipY) || Math.abs(hipY - hipTarget) > 0.5) hipY = hipTarget
    hipY = damp(hipY, hipTarget, 16, dt)

    pelvis.position.copy(ground).addScaledVector(right, sway)
    pelvis.position.y = hipY
    // the pelvis reaches with each leg; the chest answers the other way
    const twist = Math.cos(cycle) * moving
    pelvis.rotation.set(-Math.sin(cycle - 0.35) * 0.05 * moving, yaw + twist * 0.11, 0, 'YXZ')
    const breath = Math.sin(time * 1.7)
    const lean =
      mix(0.02, 0.1, moving) +
      run * 0.16 +
      grade * mix(0.1, 0.42, moving) +
      crouch * 0.62 +
      (wind - 1) * 0.07
    spine.rotation.set(-pelvis.rotation.x * 0.8, -twist * 0.24, -lean, 'YXZ')
    spine.scale.set(1 + 0.012 * breath * (1 - moving), 1, 1 + 0.008 * breath * (1 - moving))
    pack.rotation.z = Math.sin(cycle * 2 + 1.2) * 0.03 * moving
    pack.position.y = 0.24 + Math.sin(cycle * 2 + 0.6) * 0.008 * moving
    // eyes stay on the road; standing still, they lift to the castle
    const gaze = (1 - moving) * (1 - crouch)
    const wonder = 0.34 * Math.sin(time * 0.43) * Math.sin(time * 0.19 + 1) // looking about
    let toward = 0
    if (sight) {
      const { x, z } = sight.focus
      const off = Math.atan2(-(z - ground.z), x - ground.x) - yaw
      toward = Math.max(-1.05, Math.min(1.05, Math.atan2(Math.sin(off), Math.cos(off))))
      toward *= sight.pull * (1 - crouch)
    }
    glance = damp(glance, toward, 3.5, dt)
    neck.rotation.set(
      0,
      twist * 0.12 +
        glance +
        gaze * wonder * (1 - hands[0].hold) * (1 - Math.min(1, Math.abs(glance) * 3)),
      lean * mix(0.75, 0.3, crouch) + gaze * 0.16 + 0.015 * breath,
    )
    lantern.rotation.set(
      Math.sin(cycle + 0.8) * 0.16 * moving + Math.sin(time * 1.9) * 0.03 * wind,
      0,
      lean + Math.sin(cycle * 2) * 0.2 * moving,
    )

    arms.forEach(({ side, shoulder, elbow }) => {
      const beat = cycle + (side === 1 ? 0 : Math.PI)
      const swing = -Math.cos(beat) * moving // opposite the leg
      const trail = (1 - Math.cos(beat - 0.5)) / 2 // the forearm follows on a little behind
      shoulder.rotation.set(
        side * -mix(0.1, 0.15, run) - side * (1 - moving) * 0.012 * breath,
        0,
        lean * 0.8 + swing * mix(0.38, 0.62, run) - 0.05 - run * 0.15,
      )
      elbow.rotation.z = mix(0.2, 0.3, moving) + run * 0.8 + trail * moving * 0.3
    })
    root.updateMatrixWorld(true)
    reachOut(time, dt, T, dir, reach, pet)
    root.updateMatrixWorld(true)

    /* ---------- legs ---------- */
    legs.forEach(({ side, thigh, shin, boot }, i) => {
      const f = feet[i]
      pelvis.localToWorld(hip.set(0, 0, side * build.hip))
      tmp.subVectors(f.ankle, hip)
      const far = tmp.length()
      const d = Math.min(far, leg * 0.9995)
      tmp.divideScalar(far || 1)
      const along = (thighLength * thighLength - shinLength * shinLength + d * d) / (2 * d)
      const out = Math.sqrt(Math.max(0, thighLength * thighLength - along * along))
      // knee bends forward, square to the hip-ankle line
      knee.copy(fwd).addScaledVector(tmp, -fwd.dot(tmp)).normalize()
      const front = knee.clone()
      knee.multiplyScalar(out).addScaledVector(tmp, along).add(hip)
      const foot = tmp.multiplyScalar(d).add(hip)
      lay(thigh, hip, knee, front)
      lay(shin, knee, foot, front)
      if (!person) {
        thigh.scale.set(size, leg / LEG, size)
        const calf = size * mix(0.74, 1, stage.trousers) // or the cloth over it
        shin.scale.set(calf, leg / LEG, calf)
      }
      boot.scale.setScalar(size)
      boot.position.copy(foot)
      boot.rotation.set(0, yaw - side * 0.09, f.pitch + f.slope, 'YXZ')
    })

    if (person) {
      root.updateMatrixWorld(true)
      person.follow(
        {
          pelvis,
          spine,
          neck,
          head,
          arms,
          legs,
          yaw,
          toes: feet.map((f) => (f.pitch < 0 ? -f.pitch : 0)),
          grips: hands.map((h, i) => h.hold * (i === 0 && (crouch > 0.3 || shading) ? 0.1 : 1)),
          size,
        },
        stage,
        time,
      )
    }
    flutter(time, dt)
  }

  /* What the hands are doing, beyond swinging. Right hand first, as in `arms`. */
  const palm = new Vector3()
  let shading = false
  function reachOut(
    time: number,
    dt: number,
    T: number,
    dir: number,
    reach: number,
    pet: Vector3 | null,
  ) {
    const rested = still > 0.7
    const crossing = Math.abs(s - LANDMARKS.bridge) < BRIDGE_HALF - 0.5 && Math.abs(facing) > 0.6
    const onStick = stage.stick > 0.5
    const gazing = rested && T > 28 && T < 35.4
    shading = gazing && !onStick
    arms.forEach(({ side }, i) => {
      const hand = hands[i]
      const right = side === 1
      let want = 0,
        rate = 4
      if (crossing) {
        // a palm along each rope
        want = 1
        rate = 6
        roadPoint(s + dir * 0.16, side * facing * 0.62, palm)
        palm.y = pelvis.position.y + 0.17 * size + Math.sin(time * 2.2 + i * 2) * 0.025
        spine.worldToLocal(palm)
      } else if (pet && crouch > 0.15 && right) {
        want = 1
        spine.worldToLocal(palm.copy(pet))
        palm.y += 0.05 + Math.max(0, Math.sin(time * 5)) * 0.03 * smooth(0.7, 1, crouch) // a pat
      } else if (pet && crouch > 0.15) {
        want = 1
        palm.set(0.24, 0.02, -0.13) // elbow on the knee
      } else if (right && onStick) {
        want = 1
        rate = 8
        palm.copy(reached)
      } else if (right && gazing) {
        want = 1
        if (person) palm.set(0.215, 0.665, 0.12)
        else palm.set(0.17, 0.735, 0.085) // shading the eyes, toward the castle
      } else if (rested) {
        want = 1
        palm.set(person ? 0.172 : 0.135, 0.3, side * (person ? 0.128 : 0.115)) // thumbs in the straps
      }
      if (want) hand.at.lerp(palm, hand.hold < 0.05 ? 1 : 1 - Math.exp(-10 * dt))
      hand.hold = damp(hand.hold, want, want ? rate : 7, dt)
      hold(i, hand.at, smooth(0, 1, hand.hold))
    })

    /* ---------- walking stick ---------- */
    if (!stick.visible) {
      tip.s = s
      reached.set(0.3, 0.12, 0.26)
      return
    }
    const other = feet[1]
    const home = s + dir * 0.34
    if (moving > 0.3 && walking) {
      if (other.air >= 0) {
        if (tip.air < 0) tip.from = tip.s
        tip.air = other.air
        tip.s = mix(tip.from, s + dir * (reach + 0.24), smooth(0, 1, tip.air))
      } else tip.air = -1
    } else {
      tip.air = -1
      tip.s = damp(tip.s, home, 6, dt)
    }
    if (Math.abs(tip.s - s) > 1.6) tip.s = home
    roadPoint(tip.s, facing * 0.36, palm)
    palm.y += tip.air >= 0 ? Math.sin(Math.PI * tip.air) * 0.13 : 0
    stick.position.copy(palm)
    // the hand rides about a metre up it, never past the arm's reach
    spine.worldToLocal(palm)
    reached.set(0.16 + palm.x * 0.3, 0.1, 0.25)
    const grip = spine.localToWorld(tmp.copy(arms[0].elbow.position))
    arms[0].elbow.updateWorldMatrix(true, false)
    arms[0].elbow.localToWorld(grip.set(0, -build.hand, 0))
    grip.sub(stick.position).normalize()
    stick.quaternion.setFromUnitVectors(y.set(0, 1, 0), grip)
  }

  const anchor = new Vector3(),
    body = new Vector3(),
    along = new Vector3(),
    across = new Vector3()
  function flutter(t: number, dt: number) {
    spine.localToWorld(anchor.set(-0.045, 0.5, 0.075))
    spine.localToWorld(body.set(-0.16, 0.24, 0))
    const h = Math.min(dt, 1 / 30)
    const blow = gustAt(anchor.x, anchor.z, t) // the same one that is in the grass around them
    if (chain[0].now.distanceTo(anchor) > 1.5 || chain[0].now.lengthSq() === 0)
      chain.forEach((c, i) => {
        c.now.copy(anchor).addScaledVector(fwd, -i * LINK)
        c.was.copy(c.now)
      })
    chain.forEach((c, i) => {
      if (i === 0) return
      tmp.copy(c.now)
      c.now.addScaledVector(tmp.clone().sub(c.was), 0.93)
      c.was.copy(tmp)
      const gust = 1.2 + 7.2 * blow + 1.4 * Math.sin(t * 3.7 + i * 0.5)
      c.now.x -= gust * wind * h * h
      c.now.y += (-5.2 + 1.9 * Math.sin(t * 5.1 - i * 0.9)) * h * h
      c.now.z += (1.5 + 2.4 * Math.sin(t * 4.3 - i * 0.8)) * Math.sqrt(wind) * h * h
    })
    for (let k = 0; k < 5; k++) {
      chain[0].now.copy(anchor)
      for (let i = 1; i < LINKS; i++) {
        const a = chain[i - 1].now,
          b = chain[i].now
        tmp.subVectors(b, a)
        const len = tmp.length() || 1
        b.addScaledVector(tmp, (LINK * size - len) / len)
        // drape over the pack instead of through it
        tmp.subVectors(b, body)
        const gap = tmp.length()
        if (gap < 0.27 * size) b.addScaledVector(tmp, (0.27 * size - gap) / gap)
      }
    }
    const link = (i: number) => chain[Math.max(0, Math.min(LINKS - 1, i))].now
    for (let row = 0; row < ROWS; row++) {
      const i = Math.min(LINKS - 2, Math.floor(row / FINE)),
        u = row / FINE - i
      const a = link(i - 1),
        b = link(i),
        c = link(i + 1),
        d = link(i + 2)
      // through every link, without a corner at any of them
      const w0 = u * (-0.5 + u * (1 - 0.5 * u)),
        w1 = 1 + u * u * (1.5 * u - 2.5),
        w2 = u * (0.5 + u * (2 - 1.5 * u)),
        w3 = u * u * (0.5 * u - 0.5)
      along.set(0, 0, 0)
      along
        .addScaledVector(a, w0)
        .addScaledVector(b, w1)
        .addScaledVector(c, w2)
        .addScaledVector(d, w3)
      tmp.subVectors(c, b).multiplyScalar(2).add(c).sub(a).normalize()
      across.set(0, 1, 0).addScaledVector(tmp, -tmp.y)
      if (across.lengthSq() < 0.05) across.copy(right)
      const far = row / ROWS
      across.normalize().multiplyScalar(mix(0.03, 0.052, smooth(0, 0.35, far)))
      // rippling across as well as along
      tmp
        .cross(across)
        .normalize()
        .multiplyScalar(0.012 * far * Math.sin(far * 16 - t * 6))
      ribbonPos.setXYZ(
        row * 2,
        along.x + across.x + tmp.x,
        along.y + across.y + tmp.y,
        along.z + across.z + tmp.z,
      )
      ribbonPos.setXYZ(
        row * 2 + 1,
        along.x - across.x - tmp.x,
        along.y - across.y - tmp.y,
        along.z - across.z - tmp.z,
      )
    }
    ribbonPos.needsUpdate = true
    ribbon.computeVertexNormals()
  }

  return {
    root,
    step,
    get s() {
      return s
    },
    get size() {
      return size
    },
    /* 0..1: how squarely they face the way they are going, 0 being halfway round. */
    get facing() {
      return Math.abs(facing)
    },
    get moving() {
      return moving
    },
    get resting() {
      return still > 0.35
    },
    /* 1 is a breeze. The scarf streams in it, and a hard one has to be leaned into. */
    set wind(amount: number) {
      wind = amount
    },
    /* Where the lantern hangs. */
    lanternAt(out: Vector3) {
      return lantern.getWorldPosition(out)
    },
    set onPlant(fn: typeof onPlant) {
      onPlant = fn
    },
    paint(p: Palette) {
      person?.paint(p)
      tone.uniform.set(p.uniform)
      tone.student.set(p.student)
      tone.jacket.set(p.shirt)
      tone.skin.set(p.skin)
      tone.trousers.set(p.trousers)
      mat.timber.color.set(p.timber)
      mat.glass.color.set(p.glow)
      mat.hat.color.set(p.hat)
      mat.trousers.color.set(p.trousers)
      mat.boots.color.set(p.boots)
      mat.pack.color.set(p.pack)
      mat.skin.color.set(p.skin)
      mat.hair.color.set(p.hair)
      mat.white.color.set(p.uniform)
      mat.warm.color.set(p.warm)
    },
  }
}

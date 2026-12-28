/* The cleaning robot built in 2022. It sleeps beside the trail until its maker reaches it, then
   trundles ahead sweeping the leaves aside, and waits at the ravine to watch them cross.

   Its place on the road follows from the traveller's, and each leaf's from the robot's, so the
   whole errand runs backwards when the reader does. */

import {
  BoxGeometry,
  BufferGeometry,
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
  Quaternion,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { assembly } from './assembly'
import type { Palette } from './palette'
import { worn } from './shader'
import { gustAt, wind } from './wind'
import {
  BRIDGE_HALF,
  LANDMARKS,
  clamp01,
  damp,
  headingAt,
  mix,
  rnd,
  roadPoint,
  smooth,
} from './path'

const STOP = LANDMARKS.bridge - BRIDGE_HALF - 1.7, // where the ravine ends its errand
  WAKE = STOP - 8, // and where it sleeps until then, in metres along the road
  ASIDE = 0.8,
  WHEEL = 0.115
const FALLEN = ['#a8813a', '#8f5f2c', '#b7993f', '#7d6a2e']

/* What the robot is made of. Its relatives further up the road (helpers.ts) are made of the same. */
export function robotMaterials() {
  const shell = new MeshLambertMaterial(),
    metal = new MeshLambertMaterial(),
    dark = new MeshLambertMaterial(),
    warm = new MeshLambertMaterial({ side: DoubleSide }),
    bristle = new MeshLambertMaterial({ flatShading: true })
  worn(shell, 0.2) // scuffed
  worn(metal, 0.3)
  return {
    shell,
    metal,
    dark,
    warm,
    bristle,
    paint(p: Palette) {
      shell.color.set(p.shell)
      metal.color.set(p.rock)
      dark.color.set(p.boots)
      warm.color.set(p.warm)
      bristle.color.set(p.hat)
    },
  }
}

/* The robot itself, standing at the origin. The parts that move are handed back to be moved. */
export function robotBody(
  { shell, metal, dark, warm, bristle }: ReturnType<typeof robotMaterials>,
  lamp: Material,
) {
  const root = new Group(),
    body = new Group(),
    head = new Group()
  root.add(body)

  /* a biscuit-tin of a body: +x forward */
  const tin = assembly()
    .add(shell, new RoundedBoxGeometry(0.4, 0.19, 0.34, 4, 0.06), [0, 0.2, 0])
    .add(warm, new BoxGeometry(0.405, 0.022, 0.345), [0, 0.185, 0])
    // the circuit board nobody got round to covering, with its three wires
    .add(metal, new BoxGeometry(0.15, 0.03, 0.17), [-0.09, 0.305, 0])
  for (const z of [-0.05, 0, 0.05])
    tin.add(dark, new BoxGeometry(0.03, 0.03, 0.025), [-0.09, 0.33, z])
  for (const z of [-0.205, 0.205]) tin.add(metal, new BoxGeometry(0.2, 0.03, 0.02), [0.15, 0.11, z])
  tin.build(body, false)
  const wheels = [-1, 1].map((side) => {
    const w = new Group()
    w.position.set(-0.07, WHEEL, side * 0.195)
    body.add(w)
    const parts = assembly()
      .add(dark, new CylinderGeometry(WHEEL, WHEEL, 0.05, 18).rotateX(Math.PI / 2))
      .add(shell, new CylinderGeometry(0.05, 0.05, 0.062, 6).rotateX(Math.PI / 2))
    for (let i = 0; i < 3; i++)
      parts.add(metal, new BoxGeometry(0.17, 0.02, 0.058), [0, 0, 0], [0, 0, (i * Math.PI) / 3])
    parts.build(w, false)
    return w
  })
  // the brush: a roller of stubby bristles across the front
  const brush = new Group()
  brush.position.set(0.23, 0.085, 0)
  body.add(brush)
  const roller = assembly().add(
    bristle,
    new CylinderGeometry(0.05, 0.05, 0.4, 10).rotateX(Math.PI / 2),
  )
  for (let i = 0; i < 7; i++)
    roller.add(bristle, new BoxGeometry(0.165, 0.014, 0.38), [0, 0, 0], [0, 0, (i * Math.PI) / 7])
  roller.build(brush, false)

  /* the head: two round eyes on a short neck, and an antenna flying a scrap of the scarf */
  head.position.set(0.09, 0.3, 0)
  body.add(head)
  const face = assembly()
    .add(metal, new CylinderGeometry(0.022, 0.028, 0.1, 8), [0, 0.03, 0])
    .add(shell, new RoundedBoxGeometry(0.13, 0.12, 0.23, 3, 0.04), [0, 0.12, 0])
  for (const z of [-0.055, 0.055])
    face
      .add(dark, new CylinderGeometry(0.043, 0.043, 0.03, 16).rotateZ(Math.PI / 2), [
        0.066,
        0.125,
        z,
      ])
      .add(lamp, new SphereGeometry(0.029, 12, 8).scale(0.5, 1, 1), [0.08, 0.125, z])
  face.build(head, false)
  const antenna = new Group()
  antenna.position.set(-0.03, 0.17, 0.07)
  head.add(antenna)
  const flag = new BufferGeometry()
  flag.setAttribute(
    'position',
    new Float32BufferAttribute([0, 0.24, 0, 0, 0.15, 0, -0.13, 0.19, 0.02], 3),
  )
  flag.computeVertexNormals()
  assembly()
    .add(metal, new CylinderGeometry(0.005, 0.007, 0.24, 5), [0, 0.12, 0])
    .add(warm, flag)
    .build(antenna, false)

  return { root, body, head, wheels, brush, antenna }
}

export function createRobot(heavy: boolean) {
  const materials = robotMaterials(),
    lamp = new MeshBasicMaterial()
  const { root, body, head, wheels, brush, antenna } = robotBody(materials, lamp)

  /* ---------- fallen leaves ---------- */
  const LEAVES = heavy ? 170 : 90
  const leafGeometry = new BufferGeometry()
  leafGeometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      [
        -0.075, 0, 0, 0, 0.018, 0.036, 0.085, 0.004, 0, -0.075, 0, 0, 0.085, 0.004, 0, 0, 0.018,
        -0.036,
      ],
      3,
    ),
  )
  leafGeometry.computeVertexNormals()
  const leafMaterial = new MeshLambertMaterial({ side: DoubleSide })
  const leaves = new InstancedMesh(leafGeometry, leafMaterial, LEAVES)
  leaves.receiveShadow = true
  leaves.frustumCulled = false
  const hue = new Color()
  for (let i = 0; i < LEAVES; i++)
    leaves.setColorAt(i, hue.set(FALLEN[Math.floor(rnd(i * 3.3) * FALLEN.length)]))
  const spot = new Vector3(),
    turn = new Quaternion(),
    axis = new Vector3(),
    size = new Vector3(),
    place = new Matrix4()
  const sweep = (at: number) => {
    for (let i = 0; i < LEAVES; i++) {
      const s = mix(WAKE + 0.6, STOP - 2.6, rnd(i * 1.7 + 2))
      const lies = (rnd(i * 5.1) - 0.5) * 1.25
      const swept = clamp01((at + 0.32 - s) / mix(0.5, 0.9, rnd(i * 2.3)))
      const out = 1 - (1 - swept) * (1 - swept)
      const aside = Math.sign(lies || 1) * mix(0.85, 1.35, rnd(i * 7.9))
      roadPoint(s + out * 0.35, mix(lies, aside, out), spot)
      spot.y += 0.02 + Math.sin(Math.PI * out) * mix(0.12, 0.42, rnd(i * 4.7))
      axis.set(rnd(i) - 0.5, 1.2, rnd(i + 9) - 0.5).normalize()
      turn.setFromAxisAngle(axis, rnd(i * 6.1) * 6.3 + out * 5)
      place.compose(spot, turn, size.setScalar(mix(0.8, 1.35, rnd(i * 8.3))))
      leaves.setMatrixAt(i, place)
    }
    leaves.instanceMatrix.needsUpdate = true
  }

  const group = new Group()
  group.add(root, leaves)

  let s = NaN,
    swept = NaN,
    awake = 0,
    look = 0,
    rolled = 0
  const glow = new Color(),
    asleep = new Color(),
    here = new Vector3(),
    there = new Vector3()

  return {
    group,
    get awake() {
      return awake > 0.6 && s < STOP - 1.5
    },
    /* Its back, for a hand to rest on. */
    top: new Vector3(),
    step(walker: number, resting: boolean, time: number, dt: number) {
      // out of sight either way, so nothing to work out
      group.visible = walker < STOP + 22 // from the start: it can be seen from a long way off
      if (!group.visible) {
        s = NaN
        return
      }
      const ahead = walker + (resting ? 0.9 : 1.9)
      const goal = Math.max(WAKE, Math.min(STOP, ahead))
      const before = Number.isNaN(s) ? goal : s
      s = damp(before, goal, resting ? 3 : 7, dt)
      // however hard the reader scrolls, it is never walked over
      s = Math.max(s, Math.min(STOP, walker + 0.75))
      if (Math.abs(s - before) > 3) s = goal
      const v = (s - before) / dt
      rolled += s - before

      const on = smooth(WAKE - 3.2, WAKE - 1.6, walker)
      awake = damp(awake, on, 4, dt)
      const aside =
        ASIDE * (1 - smooth(WAKE + 0.1, WAKE + 1.8, s) + smooth(STOP - 2.8, STOP - 0.6, s))
      roadPoint(s, aside, root.position)
      const nose = roadPoint(s + 0.2, aside, there).y - roadPoint(s - 0.2, aside, here).y
      const busy = smooth(0.1, 1, Math.abs(v))
      // it wanders a little as it works
      const yaw = headingAt(s) + Math.sin(rolled * 2.1) * 0.13 * busy
      root.rotation.set(0, yaw, Math.atan2(nose, 0.4), 'YXZ')
      body.position.y = Math.abs(Math.sin(rolled * 19)) * 0.006 * busy
      wheels.forEach((w) => (w.rotation.z = -rolled / WHEEL))
      brush.rotation.z = -rolled * 11 - time * 2.4 * awake * busy

      // eyes on the work, or round to its maker whenever they stop or part
      const parked = smooth(STOP - 0.5, STOP, s)
      roadPoint(walker, 0, here)
      const toward = Math.atan2(-(here.z - root.position.z), here.x - root.position.x) - yaw
      const wrapped = Math.atan2(Math.sin(toward), Math.cos(toward))
      const wanted = awake * Math.max(resting ? 1 : 0, parked)
      look = damp(look, wrapped * wanted, 4, dt)
      head.rotation.set(
        0,
        look + Math.sin(time * 1.1) * 0.12 * awake * (1 - busy),
        mix(-0.5, wanted * 0.34, awake) + Math.sin(time * 2.3) * 0.02 * awake,
        'YXZ',
      )
      head.position.y = mix(0.262, 0.3, awake)
      const wag = parked * awake * Math.sin(time * 7) * 0.4
      const blow = wind.value * gustAt(root.position.x, root.position.z, time)
      antenna.rotation.set(
        wag + Math.sin(time * 5.3) * 0.06 * blow,
        0,
        0.1 + busy * 0.2 + blow * 0.2,
      )
      const blink = Math.sin(time * 0.9) > 0.994 ? 0.15 : 1
      lamp.color.lerpColors(asleep, glow, awake * blink)

      root.updateMatrixWorld()
      body.localToWorld(this.top.set(-0.02, 0.36, 0))
      if (s !== swept) sweep((swept = s))
    },
    paint(p: Palette) {
      materials.paint(p)
      glow.set(p.glow)
      asleep.set(p.boots)
      leafMaterial.color.set(p.leaf)
    },
  }
}

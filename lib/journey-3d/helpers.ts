/* Relatives of the cleaning robot, met at the job he has now. They stand in a ring and hand a
   light round it, each doing its part and passing it on: a workflow of agents, in short.

   They sleep until he is near. The light goes round on the scene's own clock. Asleep, nothing in
   them moves, so the crew is drawn as one still model: they are on show from far down the road,
   and in fifty pieces they would cost as much there as they do close to. */

import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three'
import { inView, setDown } from './keepsakes'
import type { Palette } from './palette'
import { groundY, smooth } from './path'
import { frozen } from './assembly'
import { robotBody, robotMaterials } from './robot'
import { STOPS } from './stops'
import { softDisc } from './water'

const RING = 1.12,
  SIZE = 1.55,
  TURN = 1.7, // seconds each of them has the light
  THROW = 0.42 // the share of that it spends in the air

export function createHelpers() {
  const group = new Group()
  const materials = robotMaterials()
  const spot = setDown(group, STOPS.helpers)

  const crew = [0.5, 2.6, 4.7].map((bearing) => {
    const lamp = new MeshBasicMaterial()
    const robot = robotBody(materials, lamp)
    const x = Math.cos(bearing) * RING,
      z = -Math.sin(bearing) * RING
    robot.root.position.set(x, 0, z)
    robot.root.scale.setScalar(SIZE)
    robot.root.rotation.order = 'YXZ'
    spot.add(robot.root)
    return { ...robot, lamp, face: bearing + Math.PI, hold: 0 }
  })
  // each on the ground where it stands, not on a floor
  group.updateMatrixWorld(true)
  const world = new Vector3()
  crew.forEach(({ root }) => {
    root.getWorldPosition(world)
    root.position.y = groundY(world.x, world.z) - group.position.y
  })

  const pose = (one: (typeof crew)[number], awake: number, nod = 0, turn = 0) => {
    one.head.rotation.set(0, turn * awake, -0.5 * (1 - awake) + nod * awake, 'YXZ')
    one.head.position.y = 0.262 + 0.038 * awake
  }
  crew.forEach((one) => {
    one.root.rotation.set(0, one.face, 0)
    pose(one, 0)
  })
  const still = frozen(
    crew.map(({ root }) => root),
    spot,
  )
  spot.add(still)

  const orb = new Mesh(new SphereGeometry(0.085, 16, 12), new MeshBasicMaterial())
  const halo = new Sprite(
    new SpriteMaterial({ map: softDisc(), transparent: true, depthWrite: false }),
  )
  halo.scale.setScalar(0.95)
  orb.add(halo)
  spot.add(orb)

  const glow = new Color(),
    asleep = new Color(),
    from = new Vector3(),
    to = new Vector3()
  /* Just over the head of one of them, where it holds the light. */
  const above = (i: number, out: Vector3) => {
    const { root } = crew[i]
    return out.copy(root.position).setY(root.position.y + 0.72 * SIZE)
  }

  return {
    group,
    update(s: number, far: number, time: number, dt: number) {
      group.visible = inView(STOPS.helpers, s, far)
      if (!group.visible) return
      const awake = smooth(14, 9, STOPS.helpers.s - s)
      still.visible = !awake
      orb.visible = awake > 0
      crew.forEach(({ root }) => (root.visible = awake > 0))
      const turn = time / TURN,
        holder = Math.floor(turn) % crew.length,
        next = (holder + 1) % crew.length
      const flight = smooth(1 - THROW, 1, turn % 1)
      above(holder, from)
      above(next, to)
      orb.position.lerpVectors(from, to, flight)
      orb.position.y += Math.sin(Math.PI * flight) * 0.42 + Math.sin(time * 3) * 0.012
      orb.scale.setScalar(Math.max(0.001, awake * (1 + 0.06 * Math.sin(time * 5))))

      crew.forEach((one, i) => {
        const { root, body, wheels, brush, antenna, lamp, face } = one
        const busy = i === holder ? 1 - flight : i === next ? flight : 0
        one.hold += (busy - one.hold) * Math.min(1, dt * 7)
        const { hold } = one
        // rocks forward on its wheels to take the light, and back to send it on
        const rock = Math.sin(time * 1.7 + i * 2.1) * 0.05 * awake
        root.rotation.set(0, face + rock, 0)
        body.position.x = hold * 0.05 * awake
        wheels.forEach((w) => (w.rotation.z = (-body.position.x / 0.115) * 2))
        brush.rotation.z -= dt * (1.2 + hold * 7) * awake
        // eyes on the light, wherever it is
        const dx = orb.position.x - root.position.x,
          dz = orb.position.z - root.position.z
        const toward = Math.atan2(-dz, dx) - root.rotation.y
        const off = Math.atan2(Math.sin(toward), Math.cos(toward))
        pose(one, awake, 0.12 + hold * 0.4, Math.max(-0.8, Math.min(0.8, off)) * (1 - hold))
        antenna.rotation.x = Math.sin(time * 9 + i) * 0.3 * hold * awake
        lamp.color.lerpColors(asleep, glow, awake * (0.62 + 0.38 * hold))
      })
    },
    paint(p: Palette, isDark: boolean) {
      materials.paint(p)
      glow.set(p.glow)
      asleep.set(p.boots)
      orb.material.color.set(p.glow).lerp(new Color('#ffffff'), 0.35)
      halo.material.color.set(p.glow)
      halo.material.opacity = isDark ? 0.75 : 0.6
      halo.material.blending = isDark ? AdditiveBlending : NormalBlending
    },
  }
}

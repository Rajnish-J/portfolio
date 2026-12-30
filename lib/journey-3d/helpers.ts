/* The agents, met at the job he has now (agent.ts). They stand in a ring and hand a light round it,
   each doing its part and passing it on: a multi-agent workflow, in short.

   They are idols in the grass until he is near; then they wake and leave the ground. The light goes
   round on the scene's own clock. Asleep, nothing in them moves, so the three are drawn as one still
   model: they are on show from far down the road, and in fifty pieces they would cost as much there
   as they do close to. */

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
import { AGENTS, agentBody, agentMaterials } from './agent'
import { inView, setDown } from './keepsakes'
import type { Palette } from './palette'
import { groundY, mix, smooth } from './path'
import { frozen } from './assembly'
import { STOPS } from './stops'
import { softDisc } from './water'

const RING = 1.5,
  SIZE = 1.35,
  LIFT = 0.26, // how far off the ground they float
  OVER = 1.06, // and how far over that they hold the light, both before SIZE
  TURN = 1.7, // seconds each of them has the light
  THROW = 0.42, // the share of that it spends in the air
  LENS = -2.42, // the way to the lens as he comes up, as a turn from straight up the road
  OPEN = 0.6 // how far each turns out of the ring toward it, so that the faces are seen

export function createHelpers() {
  const group = new Group()
  const materials = agentMaterials()
  const spot = setDown(group, STOPS.helpers)

  // the one nearest the lens stands back a little, so that he is past it before the next board
  const crew = [0.5, 2.6, 4.07].map((bearing, i) => {
    const lamp = new MeshBasicMaterial()
    const agent = agentBody(AGENTS[i], materials, lamp)
    const x = Math.cos(bearing) * RING,
      z = -Math.sin(bearing) * RING
    agent.root.position.set(x, 0, z)
    agent.root.scale.setScalar(SIZE)
    agent.root.rotation.order = 'YXZ'
    spot.add(agent.root)
    const inward = bearing + Math.PI
    const face = inward + Math.atan2(Math.sin(LENS - inward), Math.cos(LENS - inward)) * OPEN
    return { ...agent, lamp, face, seat: agent.crest.position.y, hold: 0, spun: 0, glee: 0 }
  })
  // each on the ground where it stands, not on a floor
  group.updateMatrixWorld(true)
  const world = new Vector3()
  crew.forEach(({ root }) => {
    root.getWorldPosition(world)
    root.position.y = groundY(world.x, world.z) - group.position.y
  })

  /* `awake` 0 is the idol, whatever the rest says: that is what the still model was made from. */
  const pose = (one: (typeof crew)[number], awake: number, bob = 0, nod = 0, turn = 0) => {
    const { hold } = one
    one.float.position.y = awake * (LIFT + bob)
    one.head.rotation.set(0, turn * awake, -0.22 * (1 - awake) + nod * awake, 'YXZ')
    one.crest.rotation.set(0, 0, 0)
    if (one.name === 'planner') one.crest.rotation.x = one.spun * awake
    if (one.name === 'builder') {
      one.crest.rotation.y = one.spun * awake
      one.crest.position.y = one.seat + 0.035 * hold * awake // it comes off its head when there is work
    }
    if (one.name === 'watcher') one.crest.rotation.z = mix(0.3, -0.12 * hold, awake)
    for (const { hand, side } of one.hands) {
      // folded on the chest, then out at the sides, then up under the light
      const reach = hold * awake
      hand.position.set(
        mix(mix(0.17, 0.07, awake), 0.02, reach),
        mix(mix(0.13, 0.2 - bob * 0.8, awake), 0.86, reach),
        side * mix(mix(0.1, 0.3, awake), 0.21, reach),
      )
      hand.rotation.z = reach * 1.2
    }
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
    return out.copy(root.position).setY(root.position.y + (LIFT + OVER) * SIZE)
  }

  return {
    group,
    /* Where each of them is, for a hand to find; none while they are asleep. */
    faces: () =>
      group.visible && !still.visible
        ? crew.map(({ root }) => {
            const at = root.getWorldPosition(new Vector3())
            at.y += 0.75 * spot.scale.y * SIZE
            return at
          })
        : [],
    /* It turns about, and its light flares. */
    poke(i: number) {
      if (crew[i].glee < 0.3) crew[i].glee = 1
    },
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
        const { root, turns, lamp, face } = one
        const busy = i === holder ? 1 - flight : i === next ? flight : 0
        one.hold += (busy - one.hold) * Math.min(1, dt * 7)
        const { hold } = one
        const glee = (one.glee = Math.max(0, one.glee - dt / 1.4))
        if (turns) one.spun = (one.spun + dt * (0.5 + hold * 4 + glee * 14)) % turns
        // leans in to take the light, and drifts about its place between times
        const sway = Math.sin(time * 1.3 + i * 2.1)
        root.rotation.set(
          sway * 0.05 * awake,
          face + smooth(1, 0, glee) * Math.PI * 2,
          -0.1 * hold * awake,
        )
        // eyes on the light, wherever it is
        const dx = orb.position.x - root.position.x,
          dz = orb.position.z - root.position.z
        const toward = Math.atan2(-dz, dx) - face
        const off = Math.atan2(Math.sin(toward), Math.cos(toward))
        const bob = Math.sin(time * 1.9 + i * 2.4) * 0.035 + Math.sin(glee * Math.PI) * 0.22
        pose(one, awake, bob, 0.08 + hold * 0.3, Math.max(-0.8, Math.min(0.8, off)) * (1 - hold))
        lamp.color.lerpColors(asleep, glow, awake * (0.62 + 0.38 * Math.max(hold, glee)))
      })
    },
    /* On a tall screen the lens is nearer behind him, and they are between the two for longer: small
       enough there that he can be seen over them. */
    fit(narrow: number) {
      spot.scale.setScalar(mix(1, 0.7, narrow))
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

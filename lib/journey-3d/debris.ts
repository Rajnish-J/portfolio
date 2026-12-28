/* Leaves the wind has picked up. They stay in a box of air around the traveller and are carried
   round it again and again; each shrinks away to nothing before it reaches a side, so none is
   ever seen to come or go. */

import {
  BufferGeometry,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three'
import type { Palette } from './palette'
import { groundY, mix, rnd, smooth } from './path'
import { DOWNWIND, gustAt, wind } from './wind'

const HUES = ['#a8813a', '#c2963e', '#8f9a3c', '#7d6a2e', '#6f8f3a']
const LONG = 30,
  WIDE = 18

/* Pointed at the tip, creased down the middle and a little curled, on a bit of stalk. */
function leafShape() {
  const steps = 6,
    points: number[] = []
  const rib = (t: number) => [mix(-0.075, 0.085, t), 0.022 * Math.sin(t * 2.6), 0]
  const edge = (t: number, side: number) => {
    const wide = 0.036 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.72)), 0.8)
    const [x, y] = rib(t)
    return [x, y + wide * 0.42, wide * side]
  }
  for (const side of [-1, 1])
    for (let i = 0; i < steps; i++) {
      const [a, b] = [i / steps, (i + 1) / steps]
      const quad = [rib(a), edge(a, side), edge(b, side), rib(a), edge(b, side), rib(b)]
      points.push(...(side > 0 ? quad : quad.reverse()).flat())
    }
  points.push(-0.075, 0, -0.002, -0.115, 0.012, 0, -0.075, 0, 0.002)
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.computeVertexNormals()
  return g
}

export function createDebris(heavy: boolean) {
  const count = heavy ? 64 : 26
  const g = leafShape()
  const material = new MeshLambertMaterial({ side: DoubleSide })
  const leaves = new InstancedMesh(g, material, count)
  leaves.frustumCulled = false
  leaves.castShadow = true
  const hue = new Color()
  const all = Array.from({ length: count }, (_, i) => {
    leaves.setColorAt(i, hue.set(HUES[i % HUES.length]))
    return { x: rnd(i * 1.3) * LONG, z: rnd(i * 2.7) * WIDE, y: rnd(i * 5.1), spin: rnd(i) * 9 }
  })
  const at = new Vector3(),
    turn = new Quaternion(),
    tumble = new Euler(),
    size = new Vector3(),
    place = new Matrix4()
  const wrap = (v: number, span: number) => ((v % span) + span) % span

  return {
    group: leaves,
    paint(p: Palette) {
      material.color.set(p.leaf)
    },
    update(walker: Vector3, eye: Vector3, time: number, dt: number) {
      all.forEach((leaf, i) => {
        const x0 = walker.x - 9 + wrap(leaf.x - walker.x, LONG),
          z0 = walker.z - WIDE / 2 + wrap(leaf.z - walker.z, WIDE)
        const gust = gustAt(x0, z0, time)
        const speed = wind.value * mix(0.5, 3.1, gust) * mix(0.7, 1.2, rnd(i * 7.7))
        leaf.x += DOWNWIND.x * speed * dt
        leaf.z += (DOWNWIND.z * speed + Math.sin(time * 1.1 + i) * 0.35) * dt
        leaf.spin += (0.7 + speed * 1.1) * dt
        // a gust lifts them; between gusts they come down
        const high = mix(0.15, 3.4, leaf.y) * mix(0.55, 1.15, gust)
        at.set(x0, 0, z0)
        at.y = Math.max(groundY(x0, z0), walker.y - 2) + high + Math.sin(time * 1.7 + i * 2) * 0.16
        const u = (x0 - walker.x + 9) / LONG,
          v = (z0 - walker.z) / WIDE + 0.5
        // and never right in front of the lens
        const inside =
          smooth(1.4, 3.4, at.distanceTo(eye)) *
          smooth(0, 0.16, u) *
          smooth(0, 0.16, 1 - u) *
          smooth(0, 0.16, v) *
          smooth(0, 0.16, 1 - v)
        tumble.set(leaf.spin * 1.3 + i, leaf.spin * 0.6, Math.sin(leaf.spin) * 1.1)
        leaves.setMatrixAt(
          i,
          place.compose(
            at,
            turn.setFromEuler(tumble),
            size.setScalar(Math.max(0.001, inside * mix(0.75, 1.25, rnd(i * 3.9)))),
          ),
        )
      })
      leaves.instanceMatrix.needsUpdate = true
    },
  }
}

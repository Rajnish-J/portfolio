/* What anyone building out here has to hand: bamboo, logs, palm leaves, creeper and something to
   tie them with. The solid parts go into an `assembly`; the leaves are a `Plant`, so they stir in
   the wind and fade in the mist the way everything else that grows does. */

import {
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  Quaternion,
  TorusGeometry,
  Vector3,
  type Material,
  type Object3D,
} from 'three'
import type { assembly } from './assembly'
import { Plant, type Green } from './foliage'
import { mix, rnd } from './path'

type Triple = [number, number, number]
type Kit = ReturnType<typeof assembly>
const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const UP = V(0, 1, 0)
const LEAVES = ['#3f7434', '#55893a', '#4a7a2f', '#6c9a3c']
/* Palm leaves some weeks after they were cut: straw, with a green one here and there. */
const DRY = ['#c9a45c', '#b58c48', '#d3b26e', '#a8874a', '#9c9a50']

/* A cane, thicker at the foot, with a joint every hand and a half. */
export function bamboo(kit: Kit, cane: Material, a: Triple, b: Triple, radius: number) {
  const from = V(...a),
    along = V(...b).sub(from),
    length = along.length()
  const turn = new Quaternion().setFromUnitVectors(UP, along.clone().normalize())
  const place = new Matrix4().compose(from, turn, V(1, 1, 1))
  const shaft = new CylinderGeometry(radius * 0.86, radius, length, 9).translate(0, length / 2, 0)
  kit.add(cane, shaft.applyMatrix4(place))
  const joints = Math.max(1, Math.round(length / 0.34))
  for (let i = 1; i < joints; i++) {
    const t = (i + (rnd(i + length) - 0.5) * 0.3) / joints,
      r = radius * mix(1, 0.86, t)
    kit.add(
      cane,
      new CylinderGeometry(r * 1.03, r * 1.16, 0.022, 9)
        .translate(0, length * t, 0)
        .applyMatrix4(place),
    )
  }
  return kit
}

/* Rope wound about a joint that runs along `along`. */
export function lash(
  kit: Kit,
  rope: Material,
  at: Triple,
  radius: number,
  along: Triple = [0, 1, 0],
  turns = 4,
) {
  const thick = 0.011
  const turn = new Quaternion().setFromUnitVectors(V(0, 0, 1), V(...along).normalize())
  const place = new Matrix4().compose(V(...at), turn, V(1, 1, 1))
  for (let i = 0; i < turns; i++)
    kit.add(
      rope,
      new TorusGeometry(radius + thick * 0.6, thick, 5, 12)
        .rotateX((rnd(i * 3.1 + at[0]) - 0.5) * 0.24)
        .translate(0, 0, (i - (turns - 1) / 2) * thick * 1.9)
        .applyMatrix4(place),
    )
  return kit
}

/* A length of tree, with the pale of the cut showing at either end. */
export function log(kit: Kit, bark: Material, cut: Material, a: Triple, b: Triple, radius: number) {
  kit.rod(bark, a, b, radius, 12)
  const from = V(...a),
    to = V(...b)
  const turn = new Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize())
  for (const end of [from, to])
    kit.add(
      cut,
      new CylinderGeometry(radius * 0.9, radius * 0.9, 0.014, 12).applyMatrix4(
        new Matrix4().compose(end, turn, V(1, 1, 1)),
      ),
    )
  return kit
}

/* Everything `grow` adds is held stiff: dead leaves tied down barely stir. */
function tied(plant: Plant, by: number, grow: () => void) {
  const from = plant.flex.length
  grow()
  for (let i = from; i < plant.flex.length; i += 3) plant.flex[i] *= by
}

/* One slope of a palm-leaf roof, from the ridge `a`-`b` down along `fall`: leaves in courses, laid
   from the eaves up so that each covers the stalks of the one below. */
export function thatch(plant: Plant, a: Vector3, b: Vector3, fall: Vector3, seed: number) {
  const width = a.distanceTo(b),
    slope = fall.length(),
    yaw = Math.atan2(fall.z, fall.x),
    level = Math.hypot(fall.x, fall.z)
  const courses = Math.max(2, Math.round(slope / 0.42)),
    across = Math.max(3, Math.round(width / 0.21))
  tied(plant, 0.1, () => {
    for (let c = 0; c < courses; c++)
      for (let i = 0; i <= across; i++) {
        const id = seed + c * 37 + i * 3.3
        const u = (i + (rnd(id) - 0.5) * 0.7) / across,
          t = Math.max(0, (courses - 1 - c) / courses - 0.03)
        const root = a.clone().lerp(b, u).addScaledVector(fall, t)
        root.y += 0.05 + c * 0.012
        const long = (slope / courses) * mix(1.9, 2.5, rnd(id + 1)),
          part = long / slope
        // as steep as the roof, and hanging a little more at the tip
        plant.frond(
          root,
          yaw + (rnd(id + 2) - 0.5) * 0.34,
          level * part * 1.12,
          fall.y * part * 0.86,
          -fall.y * part * 0.1 + 0.05,
          mix(0.17, 0.24, rnd(id + 3)),
          3,
          DRY[Math.floor(rnd(id + 4) * DRY.length)],
        )
      }
  })
}

/* A creeper that has found its own way along `points`, in leaf the whole length of it. */
export function creeper(plant: Plant, points: Vector3[], seed: number, leaf = 0.15, every = 0.075) {
  tied(plant, 0.35, () => {
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1],
        b = points[k],
        along = b.clone().sub(a),
        length = along.length()
      along.normalize()
      const side = along.clone().cross(Math.abs(along.y) > 0.9 ? V(1, 0, 0) : UP)
      side.normalize().multiplyScalar(0.012)
      const over = side.clone().cross(along)
      for (const w of [side, over]) {
        const [p, q, r, s] = [
          a.clone().sub(w),
          b.clone().sub(w),
          a.clone().add(w),
          b.clone().add(w),
        ]
        plant.tri([p, q, r], '#5d5a30', [1, 1, 1], [0, 0, 0])
        plant.tri([r, q, s], '#5d5a30', [1, 1, 1], [0, 0, 0])
      }
      const n = Math.max(1, Math.round(length / every))
      for (let i = 0; i < n; i++) {
        const id = seed + k * 17 + i * 2.7
        const about = rnd(id) * 6.3,
          size = leaf * mix(0.7, 1.35, rnd(id + 1))
        const out = V(Math.cos(about), 0.35 + rnd(id + 2) * 0.6, Math.sin(about)).normalize()
        const at = a
          .clone()
          .lerp(b, (i + rnd(id + 3)) / n)
          .addScaledVector(out, size * 0.36)
        plant.spray(
          at,
          out,
          size,
          rnd(id + 4) * 6.3,
          LEAVES[Math.floor(rnd(id + 5) * LEAVES.length)],
          mix(0.72, 1.12, rnd(id + 6)),
          0.4,
          V(out.x * 0.6, 0.8, out.z * 0.6),
          'blade',
        )
      }
    }
  })
}

/* A plant grown on something already standing: `on` must be where it is going to stay. */
export function grown(plant: Plant, green: Green, on: Object3D) {
  on.updateWorldMatrix(true, false)
  const mesh = new InstancedMesh(plant.build(), green.dress(), 1)
  mesh.customDepthMaterial = green.shadow
  mesh.setMatrixAt(0, on.matrixWorld)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  return mesh
}

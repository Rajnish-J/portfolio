/* What grows in the valley, and which of it is worth drawing just now. There are some thirty
   thousand plants and the lens sees a few hundred of them: each is looked at by itself, so that
   nothing beside, behind or beyond the picture costs anything. */

import {
  type BufferGeometry,
  Color,
  DynamicDrawUsage,
  type Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'
import { air } from './air'
import type { createFaraway } from './faraway'
import { FLAT_FROM, SOLID_TO } from './faraway'
import { casting, type Green } from './foliage'
import { HILL, mix } from './path'

export type Planted = { at: Vector3; yaw: number; size: number; hue: Color }
export type View = { eye: Vector3; frustum: Frustum; near: number; far: number }

const SLACK = 1.4 // metres the lens may move or swing past before anything is looked at again
const UP = new Vector3(0, 1, 0)

export function createStand({
  plant,
  green,
  list,
  crown: [tall, wide],
  last,
  shadow,
  flat,
}: {
  plant: BufferGeometry
  green: Green
  list: Planted[]
  crown: [number, number] // height and radius of the whole plant, at size 1
  last: number // how far off it is still drawn
  shadow: boolean
  flat?: { away: ReturnType<typeof createFaraway>; picture: (one: Planted) => number }
}) {
  // from one end of the valley to the other: near things first, when looking up the road
  list.sort((a, b) => a.at.x - b.at.x)
  const n = list.length
  const xs = new Float32Array(n),
    ball = new Float32Array(n * 4),
    frames = new Float32Array(n * 16),
    hues = new Float32Array(n * 3),
    flats = flat && new Float32Array(n * 8)
  const m = new Matrix4(),
    q = new Quaternion(),
    scale = new Vector3()
  let widest = 0
  list.forEach((one, i) => {
    const { at, yaw, size, hue } = one
    xs[i] = at.x
    const radius = Math.hypot(tall * 0.5, wide) * size + 0.3
    widest = Math.max(widest, radius)
    ball.set([at.x, at.y + tall * 0.5 * size, at.z, radius], i * 4)
    m.compose(at, q.setFromAxisAngle(UP, yaw), scale.setScalar(size)).toArray(frames, i * 16)
    hue.toArray(hues, i * 3)
    flats?.set([at.x, at.y, at.z, size, hue.r, hue.g, hue.b, flat!.picture(one)], i * 8)
  })
  let reach = flat ? SOLID_TO : last

  const group = new Group()
  const dress = green.dress(reach)
  const near = new InstancedMesh(plant, dress, n)
  near.setColorAt(0, new Color())
  near.instanceMatrix.setUsage(DynamicDrawUsage)
  near.instanceColor!.setUsage(DynamicDrawUsage)
  near.frustumCulled = false
  near.count = 0
  group.add(near)

  /* Shadows are cast by whatever stands around the traveller, in the picture or not, so they are
     cast by a second set that is never itself drawn. */
  const caster = shadow ? new InstancedMesh(casting(plant), dress, n) : null
  let casters = 0
  if (caster) {
    caster.customDepthMaterial = green.shadow
    caster.instanceMatrix.setUsage(DynamicDrawUsage)
    caster.castShadow = true
    caster.frustumCulled = false
    caster.count = 0
    caster.onBeforeShadow = () => (caster.count = casters)
    caster.onAfterShadow = () => (caster.count = 0)
    group.add(caster)
  }

  const first = (x: number) => {
    let lo = 0,
      hi = n
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (xs[mid] < x) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  const send = (mesh: InstancedMesh, count: number, coloured: boolean) => {
    mesh.instanceMatrix.clearUpdateRanges()
    mesh.instanceMatrix.addUpdateRange(0, count * 16)
    mesh.instanceMatrix.needsUpdate = true
    if (!coloured) return
    mesh.instanceColor!.clearUpdateRanges()
    mesh.instanceColor!.addUpdateRange(0, count * 3)
    mesh.instanceColor!.needsUpdate = true
  }
  const picked: { i: number; off: number }[] = []
  return {
    group,
    thin(share: number) {
      if (!flat) dress.uniforms.uLast.value = reach = last * share
    },
    look({ eye, frustum, near: mist, far }: View) {
      const limit = Math.min(far, flat ? 9999 : reach) + SLACK
      const planes = frustum.planes
      const misty = mist + (far - mist) * 0.6
      // the trees on the palace's hill stand in air of their own, and are seen from anywhere
      const hill = flat ? HILL[1] : Infinity
      const to = flat ? n : first(eye.x + limit + widest)
      let k = 0
      for (let i = first(eye.x - limit - widest); i < to; i++) {
        const o = i * 4,
          x = ball[o],
          y = ball[o + 1],
          z = ball[o + 2],
          r = ball[o + 3] + SLACK
        const dx = x - eye.x,
          dy = y - eye.y,
          dz = z - eye.z
        const off = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (off - r > limit && x < hill) continue
        let out = false
        for (let p = 0; p < 4 && !out; p++) {
          const { normal, constant } = planes[p]
          out = normal.x * x + normal.y * y + normal.z * z + constant < -r
        }
        if (out) continue
        if (flat && off > FLAT_FROM[0] - r) {
          const { x: haze, y: low, z: high } = air.uPalaceAir.value
          const faint = x < hill ? off > misty : haze > 0.6 || y < mix(low, high, 0.6)
          flat.away.add(off, flats!, i * 8, faint)
        }
        if (off - r > reach) continue
        const one = (picked[k++] ??= { i: 0, off: 0 })
        one.i = i
        one.off = off
      }
      // the big ones hide a good deal of each other, if the nearest go first
      picked.length = k
      if (tall > 0.8) picked.sort((a, b) => a.off - b.off)
      const where = near.instanceMatrix.array,
        what = near.instanceColor!.array
      for (let j = 0; j < k; j++) {
        const { i } = picked[j]
        for (let e = 0; e < 16; e++) where[j * 16 + e] = frames[i * 16 + e]
        for (let e = 0; e < 3; e++) what[j * 3 + e] = hues[i * 3 + e]
      }
      near.count = k
      if (k) send(near, k, true)
    },
    /* Whoever's shadow could fall within `span` metres of `at`. */
    cast(at: Vector3, span: number) {
      if (!caster) return
      const where = caster.instanceMatrix.array
      casters = 0
      const to = first(at.x + span + widest)
      for (let i = first(at.x - span - widest); i < to; i++) {
        const o = i * 4
        if (Math.hypot(ball[o] - at.x, ball[o + 2] - at.z) > span + ball[o + 3]) continue
        for (let e = 0; e < 16; e++) where[casters * 16 + e] = frames[i * 16 + e]
        casters++
      }
      if (casters) send(caster, casters, false)
    },
  }
}

/* What the traveller is made of: every part of the body and of what it wears and carries, shaped
   but not moved (traveller.ts does that). Each comes back as one model for one material, with the
   lighter and darker of it in its vertex colours: folds, seams, soles, buckles.

   Axes as in traveller.ts: +x forward, +y up, +z the traveller's right; metres, fully grown. */

import {
  BufferAttribute,
  type BufferGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { track } from './camera'
import { mix, rnd, smooth } from './path'

type Triple = [number, number, number]
type Tone = number | Triple
const bell = (v: number, at: number, wide: number) => Math.exp(-(((v - at) / wide) ** 2))
export const join = (parts: BufferGeometry[]) => mergeGeometries(parts)

function dye(g: BufferGeometry, tone: (v: Vector3) => Tone) {
  const p = g.attributes.position,
    colour = new Float32Array(p.count * 3),
    v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    const t = tone(v.fromBufferAttribute(p, i))
    colour.set(typeof t === 'number' ? [t, t, t] : t, i * 3)
  }
  g.setAttribute('color', new BufferAttribute(colour, 3))
  return g
}

/* A plain solid, put in its place. */
function solid(g: BufferGeometry, tone: Tone, at: Triple = [0, 0, 0], turn?: Triple) {
  const one = g.index ? g.toNonIndexed() : g
  one.deleteAttribute('uv')
  if (turn) one.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2])
  one.translate(...at)
  return dye(one, () => tone)
}

/* Something moulded: `move` carries each point to where it belongs and gives back its tone. */
function moulded(g: BufferGeometry, move: (v: Vector3) => Tone) {
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  const one = mergeVertices(g, 1e-5) // or there would be a seam down it
  const p = one.attributes.position,
    colour = new Float32Array(p.count * 3),
    v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    const t = move(v.fromBufferAttribute(p, i))
    p.setXYZ(i, v.x, v.y, v.z)
    colour.set(typeof t === 'number' ? [t, t, t] : t, i * 3)
  }
  one.setAttribute('color', new BufferAttribute(colour, 3))
  one.computeVertexNormals()
  return one.toNonIndexed()
}

const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, r)

/* ---------- head ---------- */

/* A skull, a jaw and a face, given the direction from the middle of it. */
function skull(v: Vector3, swell = 1) {
  const { x: dx, y: dy, z: dz } = v
  const front = smooth(0.1, 0.85, dx),
    low = Math.max(0, -dy),
    side = Math.abs(dz)
  let x = dx * 0.108,
    z = dz * 0.093
  z *= 1 - 0.3 * Math.pow(low, 1.5)
  x *= dx > 0 ? 1 - 0.1 * low * low : 1 - 0.42 * smooth(0.15, 0.95, low)
  if (dx < 0) x *= 1 + 0.1 * smooth(-0.2, 0.6, dy)
  const at = (up: number, out: number, tall: number, wide: number) =>
    front * bell(dy, up, tall) * bell(side, out, wide)
  x +=
    0.006 * at(0.27, 0.25, 0.1, 0.32) - // brow
    0.011 * at(0.1, 0.36, 0.1, 0.17) + // sockets
    0.006 * at(-0.16, 0.44, 0.17, 0.17) + // cheekbones
    0.005 * at(-0.42, 0, 0.14, 0.24) + // round the mouth
    0.013 * at(-0.86, 0, 0.17, 0.26) // chin
  return v.set(0.012 + x * swell, 0.1 + dy * 0.126 * swell, z * swell)
}

export function headGeometry() {
  const parts = [
    moulded(new SphereGeometry(1, 44, 32), (v) => {
      const { x, y } = v
      skull(v)
      // darker in the sockets and along a jaw that was shaved this morning
      const jaw = smooth(-0.3, -0.62, y) * smooth(-0.1, 0.4, x)
      return [1 - jaw * 0.2, 1 - jaw * 0.14, 1 - jaw * 0.06]
    }),
    // nose: bridge, tip, wings
    solid(
      new SphereGeometry(1, 12, 10).scale(0.012, 0.03, 0.0105),
      1.04,
      [0.117, 0.1, 0],
      [0, 0, 0.32],
    ),
    solid(new SphereGeometry(1, 12, 10).scale(0.0115, 0.0098, 0.0112), 1.05, [0.1255, 0.0815, 0]),
    // lips, turned up a little at the corners
    ...[
      [0.0056, 0.0036, 0.0518, 0.76],
      [0.0066, 0.005, 0.0442, 0.92],
    ].map(([out, tall, y, tone]) =>
      moulded(new SphereGeometry(1, 18, 8), (v) => {
        const wide = v.z
        v.set(
          0.1142 + v.x * out - wide * wide * 0.0085,
          y + v.y * tall * (1 - 0.35 * wide * wide) + wide * wide * 0.0052,
          wide * 0.0225,
        )
        return [tone, tone * 0.7, tone * 0.66]
      }),
    ),
    solid(new CylinderGeometry(0.043, 0.053, 0.13, 16), 0.86, [-0.004, -0.035, 0], [0, 0, 0.06]),
  ]
  for (const side of [-1, 1]) {
    parts.push(
      solid(new SphereGeometry(1, 10, 8).scale(0.0085, 0.0062, 0.0062), 0.97, [
        0.1185,
        0.0795,
        side * 0.0098,
      ]),
      // upper lids
      solid(
        new SphereGeometry(0.0142, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.4),
        0.9,
        [0.0965, 0.1125, side * 0.034],
        [0, 0, -0.42],
      ),
      // ears, and the hollow of each
      solid(
        new SphereGeometry(1, 12, 10).scale(0.018, 0.031, 0.0085),
        1.02,
        [-0.002, 0.096, side * 0.0965],
        [side * 0.12, side * -0.3, 0.1],
      ),
      solid(
        new SphereGeometry(1, 10, 8).scale(0.01, 0.019, 0.005),
        0.6,
        [0.002, 0.098, side * 0.1025],
        [side * 0.12, side * -0.3, 0.1],
      ),
    )
  }
  return join(parts)
}

export const eyesGeometry = () =>
  join(
    [-1, 1].map((side) =>
      solid(new SphereGeometry(0.0125, 12, 8), 1, [0.0965, 0.1125, side * 0.034]),
    ),
  )

/* How far down the hair comes, by the way round from the forehead (0) to the nape (1). */
const HAIRLINE = [
  [0, 0.52],
  [0.2, 0.47],
  [0.33, 0.24],
  [0.42, -0.12],
  [0.5, 0],
  [0.6, -0.34],
  [0.8, -0.58],
  [1, -0.62],
]
const locks = (round: number, up: number) =>
  0.5 * Math.sin(round * 8 + up * 6) +
  0.34 * Math.sin(round * 17 - up * 11 + 2) +
  0.3 * Math.sin(round * 5 - up * 19 + 1)

export function hairGeometry() {
  const parts = [
    moulded(new SphereGeometry(1, 56, 36), (v) => {
      const round = Math.atan2(v.z, v.x),
        up = v.y
      const line = track(HAIRLINE, 1, Math.abs(round) / Math.PI)
      const over = smooth(line - 0.05, line + 0.12, up),
        lock = locks(round, up)
      skull(v, mix(0.95, 1.075 + 0.022 * lock, over))
      return mix(0.75, 1.7, smooth(-0.8, 0.9, lock))
    }),
  ]
  for (const side of [-1, 1])
    parts.push(
      solid(new SphereGeometry(0.0072, 10, 8), 0.5, [0.1035, 0.1118, side * 0.0335]), // iris
      solid(
        new CapsuleGeometry(0.0042, 0.026, 3, 6).rotateX(Math.PI / 2),
        0.9,
        [0.1075, 0.137, side * 0.0355],
        [side * 0.1, side * -0.42, 0],
      ),
    )
  return join(parts)
}

/* All that a hat flattens. */
export const mopGeometry = () =>
  moulded(new SphereGeometry(1, 56, 36), (v) => {
    const round = Math.atan2(v.z, v.x),
      up = v.y,
      lock = locks(round * 1.1 + 0.4, up * 1.3)
    const line = track(HAIRLINE, 1, Math.abs(round) / Math.PI) - 0.06
    const over = smooth(line - 0.04, line + 0.16, up)
    const full = 0.1 * smooth(0, 0.8, up) + 0.05 * smooth(0.2, 0.9, v.x)
    skull(v, mix(0.9, 1.1 + full + 0.04 * lock, over))
    v.x += 0.014 * over * smooth(0.3, 0.9, up) // swept forward
    return mix(0.75, 1.8, smooth(-0.8, 0.9, lock))
  })

/* A wide brim that has been rained on, and a crown pinched at the front by the same hand. */
export function hatGeometry() {
  const at = (rows: [number, number][]) => rows.map(([r, y]) => new Vector2(r, y))
  const brim = moulded(
    new LatheGeometry(
      at([
        [0.1, 0.012],
        [0.14, 0],
        [0.18, 0],
        [0.215, 0.006],
        [0.236, 0.017],
        [0.238, 0.021],
        [0.215, 0.014],
        [0.18, 0.008],
        [0.14, 0.01],
        [0.1, 0.026],
      ]),
      44,
    ),
    (v) => {
      const r = Math.hypot(v.x, v.z),
        a = Math.atan2(v.z, v.x),
        out = smooth(0.12, 0.236, r)
      v.y +=
        out * (0.017 * -Math.cos(a * 2) + 0.004 * Math.sin(a * 5 + 1) + 0.003 * Math.sin(a * 3))
      v.x *= 1.08
      v.z *= 0.95
      return mix(0.72, 1.06, smooth(0.125, 0.16, r)) * (1 - 0.16 * smooth(0.228, 0.238, r))
    },
  )
  const crown = moulded(
    new LatheGeometry(
      at([
        [0.129, 0],
        [0.128, 0.03],
        [0.125, 0.06],
        [0.119, 0.09],
        [0.11, 0.115],
        [0.095, 0.134],
        [0.072, 0.146],
        [0.045, 0.15],
        [0.022, 0.151],
        [0.0001, 0.151],
      ]),
      40,
    ),
    (v) => {
      const high = smooth(0.05, 0.14, v.y)
      const crease = bell(v.z, 0, 0.026) * smooth(0.11, 0.15, v.y) * smooth(-0.11, -0.03, v.x)
      const pinch = high * bell(v.x, 0.085, 0.05) * smooth(0.02, 0.07, Math.abs(v.z))
      v.z *= (1 - 0.24 * pinch) * 0.93
      v.y -= 0.036 * crease
      v.x *= 1.06
      return mix(0.78, 1.08, smooth(0, 0.08, v.y)) * (1 - 0.3 * crease) * (1 - 0.14 * pinch)
    },
  )
  // seen from below, there is only the dark of it
  const inside = solid(
    new CylinderGeometry(0.13, 0.13, 0.004, 32).scale(1.07, 1, 0.94),
    0.16,
    [0, 0.014, 0],
  )
  return join([brim, crown, inside])
}
export const bandGeometry = () =>
  solid(
    new CylinderGeometry(0.1285, 0.131, 0.03, 32, 1, true).scale(1.07, 1, 0.94),
    0.85,
    [0, 0.026, 0],
  )

/* ---------- body ---------- */

const COAT = [
  // height, radius
  [-0.125, 0.178],
  [-0.105, 0.184],
  [-0.03, 0.172],
  [0.06, 0.15],
  [0.1, 0.147],
  [0.2, 0.158],
  [0.3, 0.172],
  [0.36, 0.176],
  [0.41, 0.166],
  [0.45, 0.135],
  [0.48, 0.092],
  [0.5, 0.05],
]
const girth = (y: number) => track(COAT, 1, y)

export function coatGeometry() {
  const rows: Vector2[] = [new Vector2(0.0001, -0.12)]
  for (let i = 0; i <= 34; i++) {
    const y = mix(-0.125, 0.5, i / 34)
    rows.push(new Vector2(girth(y), y))
  }
  return moulded(new LatheGeometry(rows, 40), (v) => {
    const a = Math.atan2(v.z, v.x),
      y = v.y,
      r = Math.hypot(v.x, v.z)
    if (r < 0.01) return 0.4
    // gathered at the waist, fluted at the hem, and pulled a little between the shoulders
    const fold =
      0.0048 * Math.sin(y * 88 + 2.2 * Math.sin(a * 2 + 1)) * bell(y, 0.055, 0.06) +
      0.0062 * Math.sin(a * 9 + 1.5 * Math.sin(a * 2)) * smooth(0.03, -0.12, y) +
      0.003 * Math.sin(y * 46 + a * 3) * bell(y, 0.26, 0.1)
    const swell = 1 + fold / r
    v.x *= 0.8 * swell
    v.z *= 1.04 * swell * (1 + 0.09 * bell(y, 0.395, 0.055))
    if (v.x > 0) v.x += 0.012 * bell(y, 0.31, 0.09) * smooth(0, 0.1, v.x)
    const under = bell(y, 0.27, 0.1) * Math.pow(Math.abs(Math.sin(a)), 6)
    return (1 + fold * 34) * (1 - 0.34 * under) * (y < -0.112 ? 0.78 : 1)
  })
}

export const seatGeometry = () =>
  solid(new SphereGeometry(0.135, 20, 14).scale(0.82, 0.78, 1.06), 0.85)

/* What makes a shirt into a field jacket: collar, pockets, buttons, belt. */
export function jacketGeometry() {
  const parts = [
    solid(
      new CylinderGeometry(0.078, 0.128, 0.058, 32, 1, true, 0.5, Math.PI * 2 - 1).rotateY(
        Math.PI / 2 - Math.PI,
      ),
      0.9,
      [0.006, 0.476, 0],
    ),
  ]
  for (const side of [-1, 1]) {
    const flat = (w: number, h: number, y: number, a: number, tone: number) => {
      const r = girth(y)
      return solid(
        box(0.014, h, w, 0.005),
        tone,
        [Math.cos(a) * r * 0.8 + (y > 0.2 ? 0.012 : 0.004), y, side * Math.sin(a) * r * 1.04],
        [0, side * -a * 0.85, 0],
      )
    }
    parts.push(
      flat(0.075, 0.078, 0.3, 0.5, 0.94),
      flat(0.08, 0.026, 0.338, 0.5, 1.08),
      flat(0.095, 0.095, -0.045, 0.85, 0.92),
      flat(0.1, 0.03, 0, 0.85, 1.08),
      solid(box(0.05, 0.012, 0.1, 0.005), 0.86, [0, 0.437, side * 0.135], [side * 0.42, 0, 0]),
    )
  }
  return join(parts)
}
export function beltGeometry() {
  const parts = [
    solid(
      new CylinderGeometry(0.1545, 0.1545, 0.034, 36, 1, true).scale(0.83, 1, 1.05),
      1.5,
      [0, 0.075, 0],
    ),
    solid(box(0.012, 0.042, 0.05, 0.004), [9, 6.4, 3], [0.131, 0.075, 0]),
  ]
  for (const y of [-0.02, 0.15, 0.225, 0.3, 0.375])
    parts.push(
      solid(new SphereGeometry(0.0062, 6, 5), 1.3, [
        girth(y) * 0.8 + (y > 0.2 ? 0.012 : 0.003),
        y,
        0,
      ]),
    )
  return join(parts)
}

/* The scarf, twice round and knotted at the shoulder the tail hangs from. */
export function scarfGeometry() {
  const turn = (r: number, thick: number, y: number, tip: number, n: number) => {
    const one = moulded(new TorusGeometry(r, thick, 12, 40).rotateX(Math.PI / 2), (v) => {
      const a = Math.atan2(v.z, v.x)
      const round = Math.atan2(v.y, Math.hypot(v.x, v.z) - r)
      // folds that run along it, wandering
      const fold =
        0.0026 * Math.sin(round * 5 + 1.6 * Math.sin(a * 2 + n)) +
        0.0022 * Math.sin(round * 3 + a * n)
      v.multiplyScalar(1 + fold / r)
      v.y *= 1.15
      return 1 + fold * 75
    })
    return one.rotateX(tip).rotateZ(-0.06).translate(0.01, y, 0)
  }
  return join([
    turn(0.077, 0.032, 0.49, 0.15, 3),
    turn(0.066, 0.027, 0.528, -0.12, 2),
    solid(new SphereGeometry(1, 12, 10).scale(0.034, 0.028, 0.03), 0.9, [-0.045, 0.505, 0.075]),
  ])
}

/* A sleeve or a trouser leg hanging from its joint: radii from the top down, `crease` how the
   cloth gathers along it. */
export function limbGeometry(
  length: number,
  radii: number[],
  crease: (t: number) => number,
  { seed = 0, hem = 0, sides = 20, rows = 18 } = {},
) {
  const first = radii[0],
    last = radii[radii.length - 1]
  const pts = [new Vector2(0.0001, first * 0.9), new Vector2(first * 0.72, first * 0.66)]
  for (let i = 0; i <= rows; i++) {
    const at = (i / rows) * (radii.length - 1),
      k = Math.min(radii.length - 2, Math.floor(at))
    pts.push(new Vector2(mix(radii[k], radii[k + 1], smooth(0, 1, at - k)), (-length * i) / rows))
  }
  pts.push(new Vector2(last * 0.7, -length - last * 0.68), new Vector2(0.0001, -length - last))
  return moulded(new LatheGeometry(pts.reverse(), sides), (v) => {
    const r = Math.hypot(v.x, v.z)
    if (r < 0.01) return 0.8
    const a = Math.atan2(v.z, v.x),
      t = -v.y / length
    const deep = t > 0 && t <= 1 ? crease(t) : 0
    const fold =
      deep *
      (Math.sin(t * 30 + 2.6 * Math.sin(a + seed) + seed) *
        0.75 *
        smooth(-0.5, 0.8, Math.sin(a * 2 + t * 5 + seed * 1.7)) +
        Math.sin(t * 17 - 2.2 * Math.sin(a * 2 + seed) + seed * 2) * 0.4)
    const cuff = hem && t > 1 - hem ? 0.05 : 0
    v.x *= 1 + fold / r + cuff
    v.z *= 1 + fold / r + cuff
    return (1 + fold * 42) * (cuff ? 0.9 : 1)
  })
}

/* A hand at rest, thumb forward and palm to the thigh; it closes on whatever it is brought to. */
export function handGeometry(side: number) {
  const parts = [
    solid(new CylinderGeometry(0.024, 0.027, 0.06, 12), 0.92, [0, -0.243, 0]),
    moulded(box(0.078, 0.088, 0.03, 0.013), (v) => {
      v.x *= mix(0.72, 1.04, smooth(0.044, -0.03, v.y))
      v.y -= 0.297
      return 1
    }),
  ]
  const bone = (from: Vector3, to: Vector3, r: number, tone: number) => {
    const along = to.clone().sub(from)
    const g = new CapsuleGeometry(r, along.length(), 3, 7)
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize()))
    const mid = from.clone().add(to).multiplyScalar(0.5)
    parts.push(solid(g, tone, [mid.x, mid.y, mid.z]))
  }
  const palm = -side // the way the palm faces, along z
  for (let k = 0; k < 4; k++) {
    const x = 0.029 - k * 0.0192,
      long = [0.94, 1.05, 1, 0.8][k]
    const a = new Vector3(x, -0.335 + (k === 3 ? 0.004 : 0), 0.002 * palm),
      b = new Vector3(x * 1.04, a.y - 0.032 * long, 0.017 * palm),
      c = new Vector3(x * 1.02, b.y - 0.017 * long, 0.04 * palm)
    bone(a, b, 0.0088, 1)
    bone(b, c, 0.0079, 0.92)
  }
  const root = new Vector3(0.033, -0.283, 0.006 * palm),
    bend = new Vector3(0.054, -0.312, 0.02 * palm)
  bone(root, bend, 0.0108, 1)
  bone(bend, new Vector3(0.053, -0.336, 0.032 * palm), 0.0092, 0.96)
  return join(parts)
}

/* ---------- boots and pack ---------- */

export function bootGeometry(ANKLE: number) {
  const s = new Shape()
  s.moveTo(-0.075, -ANKLE + 0.016)
  s.lineTo(0.15, -ANKLE + 0.016)
  s.quadraticCurveTo(0.186, -ANKLE + 0.012, 0.183, -0.05)
  s.quadraticCurveTo(0.165, -0.016, 0.1, -0.004)
  s.quadraticCurveTo(0.055, 0.014, 0.054, 0.1)
  s.lineTo(-0.064, 0.1)
  s.quadraticCurveTo(-0.088, -0.02, -0.075, -ANKLE + 0.016)
  const upper = new ExtrudeGeometry(s, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.02,
    bevelSegments: 4,
    curveSegments: 8,
  })
  upper.translate(0, 0.004, -0.025)
  const parts = [
    solid(upper, 1),
    // a thick sole, cut back under the instep
    solid(box(0.15, 0.024, 0.094, 0.008), 0.42, [0.108, -ANKLE + 0.011, 0]),
    solid(box(0.082, 0.026, 0.086, 0.008), 0.42, [-0.042, -ANKLE + 0.012, 0]),
    // the padded cuff
    solid(
      new TorusGeometry(0.05, 0.013, 8, 20).rotateX(Math.PI / 2).scale(1.14, 1.1, 0.96),
      1.45,
      [-0.005, 0.096, 0],
    ),
  ]
  for (const [x, y, lean] of [
    [0.122, 0.002, 1.1],
    [0.098, 0.014, 0.95],
    [0.08, 0.034, 0.55],
    [0.071, 0.06, 0.2],
  ])
    parts.push(solid(box(0.006, 0.008, 0.05, 0.002), 3.4, [x, y, 0], [0, 0, -lean]))
  return join(parts)
}

export function packGeometry() {
  const LEATHER: Triple = [0.5, 0.42, 0.36],
    BRASS: Triple = [2.5, 2.7, 2.1]
  const parts = [
    // the body of it, full, and heaviest at the bottom
    moulded(new RoundedBoxGeometry(0.17, 0.38, 0.28, 5, 0.055), (v) => {
      const low = smooth(0.15, -0.16, v.y)
      const fold = 0.003 * Math.sin(v.y * 60 + 3 * Math.sin(v.z * 14))
      v.x *= mix(0.94, 1.06, low)
      v.z *= mix(0.95, 1.04, low)
      if (v.x < 0) v.x -= fold
      return (0.94 + fold * 30) * mix(1.04, 0.82, smooth(-0.08, -0.19, v.y))
    }),
    // lid, and the flap it comes down in
    solid(box(0.2, 0.07, 0.3, 0.03), 1.12, [-0.006, 0.186, 0]),
    solid(box(0.026, 0.17, 0.25, 0.012), 1.1, [-0.098, 0.115, 0], [0, 0, -0.05]),
    // the pocket below
    solid(box(0.062, 0.15, 0.2, 0.024), 1, [-0.106, -0.1, 0]),
    solid(box(0.068, 0.045, 0.21, 0.018), 1.12, [-0.108, -0.04, 0]),
    solid(box(0.01, 0.045, 0.026, 0.003), LEATHER, [-0.143, -0.052, 0]),
    // and one at each side, with a flask in the left
    solid(box(0.105, 0.15, 0.05, 0.02), 1.03, [0, -0.09, 0.152]),
    solid(box(0.105, 0.15, 0.05, 0.02), 1.03, [0, -0.09, -0.152]),
    solid(new CapsuleGeometry(0.029, 0.13, 4, 12), [1.5, 2.3, 3.4], [0, 0, -0.166]),
    solid(new CylinderGeometry(0.016, 0.016, 0.03, 10), LEATHER, [0, 0.105, -0.166]),
  ]
  for (const z of [-0.08, 0.08])
    parts.push(
      solid(box(0.012, 0.27, 0.026, 0.004), LEATHER, [-0.117, 0.075, z], [0, 0, -0.05]),
      solid(box(0.012, 0.03, 0.038, 0.004), BRASS, [-0.122, 0.022, z]),
      solid(box(0.21, 0.01, 0.026, 0.004), LEATHER, [-0.006, 0.224, z]),
    )
  return join(parts)
}
export const strapsGeometry = () =>
  join(
    [-0.1, 0.1].map((z) => {
      const one = solid(new TorusGeometry(0.135, 0.014, 6, 22, Math.PI), [0.62, 0.55, 0.5])
      return one.scale(0.99, 1.23, 1.7).translate(0, 0.3, z)
    }),
  )
export function bedrollGeometry() {
  const roll = moulded(new CylinderGeometry(0.06, 0.06, 0.33, 26, 10).rotateX(Math.PI / 2), (v) => {
    const a = Math.atan2(v.y, v.x),
      r = Math.hypot(v.x, v.y)
    // drawn in under its straps
    const tight = bell(Math.abs(v.z), 0.095, 0.02)
    v.x *= 1 - 0.13 * tight
    v.y *= 1 - 0.13 * tight
    return r < 0.05 ? 0.6 : 0.92 + 0.12 * Math.sin(a * 7 + rnd(Math.round(v.z * 30)) * 0.8)
  })
  const parts = [roll]
  for (const z of [-0.095, 0.095])
    parts.push(solid(new TorusGeometry(0.053, 0.008, 6, 22), 0.34, [0, 0, z]))
  // the spiral of the roll, at either end
  for (const end of [-1, 1])
    for (const r of [0.018, 0.034, 0.048])
      parts.push(solid(new TorusGeometry(r, 0.0035, 5, 18), 1.05, [0, 0, end * 0.166]))
  return join(parts)
}

/* The frame of the lantern; the light in it is another matter. */
export function lanternGeometry() {
  const parts = [
    solid(new TorusGeometry(0.036, 0.004, 6, 16, Math.PI), 1.4, [0, -0.03, 0]),
    solid(new CylinderGeometry(0.012, 0.042, 0.03, 12), 1.5, [0, -0.045, 0]),
    solid(new CylinderGeometry(0.042, 0.045, 0.02, 12), 1.5, [0, -0.15, 0]),
  ]
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6
    parts.push(
      solid(new CylinderGeometry(0.0035, 0.0035, 0.09, 5), 1.4, [
        Math.cos(a) * 0.036,
        -0.1,
        Math.sin(a) * 0.036,
      ]),
    )
  }
  return join(parts)
}

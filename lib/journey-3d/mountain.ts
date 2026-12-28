/* The mountain the castle stands on: jungle on the ledges, a fall down one side, and a road cut
   back and forth up the near face with a lantern at every few turns of it. */

import {
  BufferAttribute,
  BufferGeometry,
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Material,
} from 'three'
import { mix, rnd, smooth } from './path'
import { ribbon } from './water'

export const PEAK = 62
/* How far out it can be made out at all (castle.ts). What lies beyond is the colour of the mist,
   and yet solid, so there it drops like a curtain: spread out, it would hide the end of the road;
   cut off, it would let the trees on it be seen from underneath. */
const FOOT = 88

function ridgeNoise(x: number, z: number) {
  let sum = 0,
    amp = 1,
    f = 0.034
  for (let o = 0; o < 4; o++) {
    const v =
      Math.sin(x * f + o * 1.7 + Math.sin(z * f * 0.8 + o) * 1.4) * Math.cos(z * f + o * 2.3)
    sum += (1 - Math.abs(v) * 2) * amp
    amp *= 0.5
    f *= 2.07
  }
  return sum
}

function slope(x: number, z: number) {
  const r = Math.hypot(x, z * 0.92)
  const cone = Math.pow(Math.max(0, 1 - r / 130), 2.5)
  // crags fade out toward the flattened summit the walls stand on
  const rugged = smooth(8, 26, r) * (1 - smooth(70, 130, r))
  let y = PEAK * 1.34 * cone + ridgeNoise(x, z) * 10 * rugged
  // a second, lower shoulder keeps the silhouette from being a plain cone
  y += 24 * Math.exp(-(Math.pow((x + 8) / 30, 2) + Math.pow((z + 52) / 24, 2)))
  y += 15 * Math.exp(-(Math.pow((x - 4) / 34, 2) + Math.pow((z - 60) / 26, 2)))
  return mix(PEAK, y, smooth(10, 19, r))
}

/* ---------- the road up ----------
   Distance out and bearing (degrees off the road the traveller comes by), foot to gate. */
const TURNS: [number, number][] = [
  [70, 46],
  [63, 12],
  [57, -26],
  [52.5, -38],
  [48, -28],
  [43, 4],
  [38.5, 30],
  [35, 37],
  [31.5, 28],
  [27.5, -2],
  [24, -29],
  [21.3, -34],
  [19, -22],
  [15.5, -4],
  [10.6, 0],
]
const PATH_STEPS = 190
const trail = new CatmullRomCurve3(
  TURNS.map(([r, a]) => {
    const t = (a * Math.PI) / 180
    return new Vector3(-Math.cos(t) * r, 0, Math.sin(t) * r)
  }),
).getSpacedPoints(PATH_STEPS)
{
  // never downhill, and level with the gate at the end
  const raw = trail.map((p) => slope(p.x, p.z))
  let y = 0
  trail.forEach((p, i) => {
    let sum = 0,
      n = 0
    for (let k = -9; k <= 9; k++)
      if (raw[i + k] !== undefined) {
        sum += raw[i + k]
        n++
      }
    y = Math.max(y, Math.min(sum / n, PEAK - 0.8))
    p.y = mix(y, PEAK - 0.8, smooth(PATH_STEPS * 0.86, PATH_STEPS, i))
  })
}
const fromTrail = (x: number, z: number) => {
  let best = Infinity,
    y = 0
  if (x < 4 && Math.hypot(x, z) < 78)
    for (const p of trail) {
      const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z)
      if (d < best) {
        best = d
        y = p.y
      }
    }
  return { away: Math.sqrt(best), y }
}
/* The face of the mountain with the road benched into it. */
const surface = (x: number, z: number) => {
  const { away, y } = fromTrail(x, z)
  return mix(y, slope(x, z), smooth(1.7, 5, away))
}

export function mountainGeometry() {
  const size = 270,
    cells = 150
  const plane = new PlaneGeometry(size, size, cells, cells)
  plane.rotateX(-Math.PI / 2)
  const p = plane.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + (rnd(i) - 0.5) * 1.2,
      z = p.getZ(i) + (rnd(i + 0.4) - 0.5) * 1.2
    p.setXYZ(i, x, mix(surface(x, z), -60, smooth(FOOT, FOOT + 4, Math.hypot(x, z))), z)
  }
  const g = plane.toNonIndexed()
  g.computeVertexNormals()
  // ledges catch the light, faces stay dark
  const n = g.attributes.normal,
    shade = new Float32Array(n.count * 3)
  for (let i = 0; i < n.count; i++)
    shade.fill(
      mix(0.6, 1.36, smooth(0.58, 0.9, n.getY(i) + (rnd(i) - 0.5) * 0.08)),
      i * 3,
      i * 3 + 3,
    )
  g.setAttribute('color', new BufferAttribute(shade, 3))
  return g
}

/* The road's outer wall, which is what shows from below, and the lanterns standing along it. */
export function roadUp() {
  const pos: number[] = [],
    col: number[] = []
  const out = trail.map((p) => {
    const flat = Math.hypot(p.x, p.z)
    return new Vector3(p.x + (p.x / flat) * 1.5, p.y, p.z + (p.z / flat) * 1.5)
  })
  const quad = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, tone: number) => {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(v.x, v.y, v.z)
      col.push(tone, tone, tone)
    }
  }
  const up = (v: Vector3, y: number) => v.clone().setY(v.y + y)
  for (let i = 0; i < out.length - 3; i++) {
    const a = out[i],
      b = out[i + 1]
    const tone = mix(1.12, 1.4, rnd(i))
    const tooth = i % 2 ? 0.85 : 1.25
    quad(up(a, -4), up(b, -4), up(b, tooth), up(a, tooth), tone)
    quad(up(a, tooth), up(b, tooth), up(trail[i + 1], 0.35), up(trail[i], 0.35), tone * 1.12)
  }
  const wall = new BufferGeometry()
  wall.setAttribute('position', new Float32BufferAttribute(pos, 3))
  wall.setAttribute('color', new Float32BufferAttribute(col, 3))
  wall.computeVertexNormals()

  const lamps: BufferGeometry[] = [],
    lights: { at: Vector3; t: number }[] = []
  for (let i = 14; i < out.length - 6; i += 6) {
    const at = up(out[i], 2.3)
    lamps.push(new BoxGeometry(0.75, 0.95, 0.75).toNonIndexed().translate(at.x, at.y, at.z))
    lights.push({ at, t: i / out.length })
  }
  return { wall, lamps, lights }
}

/* Trees, as the round tops that are all one sees of a jungle from this far off. */
export function canopy(material: Material, count: number) {
  const g = new IcosahedronGeometry(1, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i) * 3.1 + p.getY(i) * 5.3 + p.getZ(i) * 7.7
    const s = 0.82 + 0.34 * rnd(Math.round(k * 50))
    p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.72, p.getZ(i) * s)
  }
  g.computeVertexNormals()
  const tops = new InstancedMesh(g, material, count)
  tops.count = 0
  const m = new Matrix4(),
    q = new Quaternion(),
    up = new Vector3(0, 1, 0),
    tone = new Color()
  for (let i = 0; tops.count < count && i < count * 8; i++) {
    const a = rnd(i * 1.7) * Math.PI * 2,
      r = mix(13, 96, Math.pow(rnd(i * 2.9 + 1), 0.8))
    const x = -Math.cos(a) * r,
      z = Math.sin(a) * r
    if (fromTrail(x, z).away < 3.4) continue
    const y = surface(x, z)
    const steep = Math.hypot(surface(x + 1.5, z) - y, surface(x, z + 1.5) - y) / 1.5
    if (steep > mix(0.75, 1.35, rnd(i * 5.7))) continue // bare rock stays bare
    // those past the foot of it have nothing to stand on
    const s = r > FOOT ? 0 : mix(1.3, 3, rnd(i * 4.1)) * mix(0.72, 1.15, smooth(12, 60, r))
    q.setFromAxisAngle(up, rnd(i) * 6)
    tops.setMatrixAt(tops.count, m.compose(new Vector3(x, y + s * 0.3, z), q, new Vector3(s, s, s)))
    const b = mix(0.72, 1.2, rnd(i * 7.3))
    tops.setColorAt(tops.count++, tone.setRGB(b * mix(0.8, 1.2, rnd(i * 3)), b, b * 0.85))
  }
  tops.frustumCulled = false
  return tops
}

/* A long fall down the shoulder of the mountain, in two leaps. */
export function mountainFall() {
  const a = (64 * Math.PI) / 180
  const line: Vector3[] = []
  let y = Infinity
  for (let r = 20; r < 82; r += 1.5) {
    const x = -Math.cos(a) * r,
      z = Math.sin(a) * r
    y = Math.min(y - 0.25, surface(x, z) + 0.9)
    line.push(new Vector3(x, Math.max(y, surface(x, z) + 0.6), z))
  }
  return ribbon(line, new Vector3(Math.sin(a), 0, Math.cos(a)), (t) => mix(2.2, 5.2, t))
}

/* The road and the ground under it. Everything in the 3D journey is placed relative to these
   functions, so the traveller, the trees and the camera always agree on where the land is.

   World axes: +x is onward, +y is up, +z is toward the opening camera. Units are metres.
   `s` is distance walked along the road; `T` is the story's authored time (lib/journey-motion),
   the clock every beat of text is written against. roadAt() ties the two together. */

import { Vector3 } from 'three'
import { CUES, TOTAL } from '@/lib/journey-motion'

export const rnd = (i: number) => {
  const s = Math.sin(i * 127.1 + 31.73) * 43758.5453
  return s - Math.floor(s)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/* Frame-rate independent easing toward a target. */
export const damp = (from: number, to: number, rate: number, dt: number) =>
  mix(from, to, 1 - Math.exp(-rate * dt))

/* ---------- story time -> distance ----------
   The same shape as the 2D scene's cameraX: a steady walk, a long rest at the summit while the
   interlude plays, then off again. Landmarks therefore meet their words where they always did. */

export const PACE = 2.8 // metres per authored second
/* The land was laid out when that was 4. Places along the road are still written down as they were
   measured then; this is where they fall now. Bends and climbs shrink with it, so every heading and
   slope, and with them every shot, is what it was. */
const SCALE = PACE / 4
export const paced = (metres: number) => metres * SCALE
const REST = PACE * CUES.Castle
export const LANDMARKS = {
  gateway: PACE * 9.2,
  bridge: PACE * 20.4,
  summit: REST,
}
export function roadAt(T: number) {
  if (T <= CUES.Castle) return PACE * T
  const u = clamp01((T - CUES.Castle) / 4.2) - 1
  const rest = REST + paced(3.75) * (u * u * u + 1)
  const t = T - CUES.ChapterTwo
  if (t <= 0) return rest
  const ramp = 2.2
  return rest + PACE * (t <= ramp ? (t * t) / (2 * ramp) : ramp / 2 + (t - ramp))
}
export const ROAD_END = roadAt(TOTAL)
/* Where the road ended when the land was laid out, and the jungle was planted by that; the road has
   since been carried on past it, and the trees there may not move because of it. */
export const FIRST_END = roadAt(58)

/* ---------- plan ---------- */

const BENDS = [
  // amplitude, frequency, phase
  [2.4, 0.06, 0],
  [0.9, 0.13, 1],
  [5, 0.023, 0.4],
].map(([a, f, p]) => [a * SCALE, f / SCALE, p])
export const pathZ = (x: number) =>
  BENDS.reduce((sum, [a, f, p]) => sum + a * Math.sin(x * f + p), 0)
/* The ground shader draws the trodden trail from this same curve. */
export const PATH_GLSL = `float roadZ(float x) { return ${BENDS.map(
  ([a, f, p]) => `${a.toFixed(4)} * sin(x * ${f.toFixed(4)} + ${p.toFixed(4)})`,
).join(' + ')}; }`

/* Arc length -> x, so a metre walked is a metre covered however the road bends. */
export const X_START = -40
const STEP = 0.25,
  COUNT = 1640
const lengths = new Float64Array(COUNT + 1)
for (let i = 1; i <= COUNT; i++) {
  const x = X_START + i * STEP
  lengths[i] = lengths[i - 1] + Math.hypot(STEP, pathZ(x) - pathZ(x - STEP))
}
const origin = lengths[-X_START / STEP]

export function xAt(s: number) {
  const target = s + origin
  let lo = 0,
    hi = COUNT
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (lengths[mid] <= target) lo = mid
    else hi = mid
  }
  return X_START + STEP * (lo + (target - lengths[lo]) / (lengths[hi] - lengths[lo]))
}
export function sAt(x: number) {
  const f = Math.max(0, Math.min(COUNT - 0.001, (x - X_START) / STEP))
  const i = Math.floor(f)
  return mix(lengths[i], lengths[i + 1], f - i) - origin
}

/* ---------- profile ----------
   Forest floor, down into the open valley past the gateway, up to the bridge, the first summit,
   down again, then the long climb of chapter two with a level stretch at each role. */

const PROFILE = [
  [-40, -1],
  [0, 0],
  [20, 1.4],
  [38, 3],
  [45, 3],
  [59, 1.2],
  [72, 5],
  [91, 8],
  [108, 15],
  [117, 15.4],
  [131, 9.5],
  [137, 10.4],
  [149, 15.6],
  [154, 16],
  [168, 21.6],
  [174, 22.2],
  [187, 25.6],
  [199, 27.6],
  [225, 29.4],
  [233, 29.8],
  [247, 32.6],
  [256, 33.2],
  [268, 35.4],
  [284, 36.3],
  // to the foot of the steps, and level from the palace gate on
  [309.5, 37],
  [313, 41.4],
  [600, 41.4],
].map(([s, y]) => [paced(s), paced(y)])
const profileAt = (s: number) => {
  let i = 1
  while (i < PROFILE.length - 1 && s > PROFILE[i][0]) i++
  const [s0, y0] = PROFILE[i - 1],
    [s1, y1] = PROFILE[i]
  return mix(y0, y1, clamp01((s - s0) / (s1 - s0)))
}
const rises = new Float64Array(COUNT + 1)
for (let i = 0; i <= COUNT; i++) {
  // rounded off over a few metres, so there are slopes but never corners
  const s = lengths[i] - origin
  let sum = 0
  for (let k = -6; k <= 6; k++) sum += profileAt(s + k * paced(0.75))
  rises[i] = sum / 13
}
function elevation(x: number) {
  const f = Math.max(0, Math.min(COUNT - 0.001, (x - X_START) / STEP))
  const i = Math.floor(f)
  return mix(rises[i], rises[i + 1], f - i)
}

export const X_BRIDGE = xAt(LANDMARKS.bridge)
export const BRIDGE_HALF = 8
const X_SUMMIT = xAt(LANDMARKS.summit + 2),
  X_CLIMB = [xAt(paced(124)), xAt(paced(140))]

/* How far x is from the middle of the ravine, which wanders a little across the land. */
export const fromRavine = (x: number, z: number) =>
  Math.abs(x - X_BRIDGE - 5 * Math.sin((z - pathZ(x)) * 0.055))

/* The palace: its middle, at the level of its courtyard. It stands on a hill of its own across the
   end of the road, and faces straight back down it; the gate is `GATE` metres nearer. */
export const CASTLE = new Vector3(253, 29, 2.6)
export const GATE = 36
/* From where to where along x the road's own country gives way to that hill. */
export const HILL = [198, 212]

export function groundY(x: number, z: number) {
  const off = z - pathZ(x),
    away = Math.abs(off)
  const rough = smooth(0.6, 9, away) // the trail itself stays walkable
  // phased so that no hillock ever comes up under the camera's route
  const hills =
    0.85 * Math.sin(x * 0.11 + z * 0.17 + 5.06) +
    0.5 * Math.sin(z * 0.31 - x * 0.07 - 1.12) +
    0.16 * Math.sin(x * 0.7 + z * 0.9)
  const along = 0.12 * Math.sin(x * 0.23 + 0.7)
  // the summit stands clear on both sides; chapter two is cut into a mountainside
  const crest = Math.exp(-Math.pow((x - X_SUMMIT) / 10, 2))
  const flank = smooth(X_CLIMB[0], X_CLIMB[1], x)
  const shape =
    -9 * crest * smooth(4, 20, away) +
    flank * (off > 0 ? -15 * smooth(3.5, 19, off) : 8 * smooth(4, 26, -off))
  const hill = smooth(HILL[0], HILL[1], x)
  const beside = Math.abs(z - CASTLE.z)
  // level under the walls, then away on every side but the one he comes by
  const court = -26 * Math.max(smooth(35, 66, beside), smooth(CASTLE.x + 32, CASTLE.x + 74, x))
  const outside = smooth(33, 46, Math.max(beside, x - CASTLE.x + 8))
  const ravine = 15 * Math.exp(-Math.pow(fromRavine(x, z) / 5.4, 4))
  const wild = rough * (hills + 0.03 * Math.min(away, 40))
  return (
    elevation(x) +
    along * (1 - hill) +
    wild * mix(1, outside, hill) +
    mix(shape, court, hill) -
    ravine
  )
}

/* How far the bridge gives under whoever is on it, and where. Set by bridge.ts each frame. */
export const sag = { x: 0, depth: 0 }

/* The surface underfoot: the ground, or the bridge where there is none. */
const deckA = groundY(X_BRIDGE - BRIDGE_HALF, pathZ(X_BRIDGE - BRIDGE_HALF)),
  deckB = groundY(X_BRIDGE + BRIDGE_HALF, pathZ(X_BRIDGE + BRIDGE_HALF))
export function walkY(x: number, z: number) {
  const u = (x - X_BRIDGE) / BRIDGE_HALF
  if (Math.abs(u) >= 1) return groundY(x, z)
  const give = sag.depth * Math.exp(-Math.pow((x - sag.x) / 3.2, 2))
  return mix(deckA, deckB, (u + 1) / 2) - (0.7 + give) * (1 - u * u)
}

/* Angle of travel about +y. `span` averages over a stretch of road for a steadier camera. */
export function headingAt(s: number, span = 0.4) {
  const a = xAt(s - span),
    b = xAt(s + span)
  return Math.atan2(-(pathZ(b) - pathZ(a)), b - a)
}

/* A point on the walking surface: `s` metres along, `side` metres to the walker's right. */
export function roadPoint(s: number, side = 0, out = new Vector3()) {
  const x = xAt(s),
    h = headingAt(s)
  const px = x + Math.sin(h) * side,
    pz = pathZ(x) + Math.cos(h) * side
  return out.set(px, walkY(px, pz), pz)
}

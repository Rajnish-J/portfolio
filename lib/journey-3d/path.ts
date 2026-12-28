/* The road and the ground under it. Everything in the 3D journey is placed relative to these
   functions, so the traveller, the trees and the camera always agree on where the land is.

   World axes: +x is onward, +y is up, +z is toward the opening camera. Units are metres. */

import { Vector3 } from 'three'

export const PATH_LENGTH = 52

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

/* The same curve is written in GLSL in landscape.ts to draw the trodden trail — keep them equal. */
export const pathZ = (x: number) => 2.4 * Math.sin(x * 0.06) + 0.9 * Math.sin(x * 0.13 + 1)

export function groundY(x: number, z: number) {
  const off = Math.abs(z - pathZ(x))
  const rough = smooth(0.6, 9, off) // the trail itself stays walkable
  const along = 0.028 * x + 0.35 * Math.sin(x * 0.085) + 0.12 * Math.sin(x * 0.23 + 0.7)
  const hills =
    0.85 * Math.sin(x * 0.11 + z * 0.17) +
    0.5 * Math.sin(z * 0.31 - x * 0.07 + 2.1) +
    0.16 * Math.sin(x * 0.7 + z * 0.9)
  return along + rough * (hills + 0.035 * off)
}

/* Arc length -> x, so a metre walked is a metre covered however the road bends. */
const X0 = -30,
  STEP = 0.25,
  COUNT = 640
const lengths = new Float64Array(COUNT + 1)
for (let i = 1; i <= COUNT; i++) {
  const x = X0 + i * STEP
  lengths[i] = lengths[i - 1] + Math.hypot(STEP, pathZ(x) - pathZ(x - STEP))
}
const origin = lengths[-X0 / STEP]

function xAt(s: number) {
  const target = s + origin
  let lo = 0,
    hi = COUNT
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (lengths[mid] <= target) lo = mid
    else hi = mid
  }
  return X0 + STEP * (lo + (target - lengths[lo]) / (lengths[hi] - lengths[lo]))
}

/* Angle of travel about +y. `span` averages over a stretch of road for a steadier camera. */
export function headingAt(s: number, span = 0.4) {
  const a = xAt(s - span),
    b = xAt(s + span)
  return Math.atan2(-(pathZ(b) - pathZ(a)), b - a)
}

/* A point on the ground: `s` metres along the road, `side` metres to the walker's right. */
export function roadPoint(s: number, side = 0, out = new Vector3()) {
  const x = xAt(s),
    h = headingAt(s)
  const px = x + Math.sin(h) * side,
    pz = pathZ(x) + Math.cos(h) * side
  return out.set(px, groundY(px, pz), pz)
}

/* ---------- camera ----------
   Offsets from the traveller, in the road's own frame. It opens beside them like the original
   drawing, then swings behind so the castle rises out of the mist ahead. */

const shots = [
  { p: 0, back: 1.2, side: 9.6, up: 1.5, ahead: 1.9, aim: 0, aimUp: 2.35, fov: 32 },
  { p: 0.34, back: 4.2, side: 8.6, up: 1.7, ahead: 3.4, aim: 0, aimUp: 2.5, fov: 33 },
  { p: 0.66, back: 9.4, side: 4.4, up: 2.2, ahead: 14, aim: 0.6, aimUp: 3.3, fov: 38 },
  { p: 1, back: 10.5, side: 3.4, up: 2, ahead: 34, aim: 1, aimUp: 6.1, fov: 41 },
]
type Shot = Omit<(typeof shots)[number], 'p'>

function shotAt(p: number): Shot {
  let i = 0
  while (i < shots.length - 2 && p > shots[i + 1].p) i++
  const a = shots[i],
    b = shots[i + 1],
    t = smooth(a.p, b.p, p)
  const at = (k: keyof Shot) => mix(a[k], b[k], t)
  return {
    back: at('back'),
    side: at('side'),
    up: at('up'),
    ahead: at('ahead'),
    aim: at('aim'),
    aimUp: at('aimUp'),
    fov: at('fov'),
  }
}

/* `narrow` (0..1) recentres the traveller for portrait screens. Returns the field of view. */
export function cameraAt(s: number, narrow: number, eye: Vector3, target: Vector3) {
  const p = clamp01(s / PATH_LENGTH)
  const shot = shotAt(p)
  // upright screens stack the view: words, then castle, then road
  const tall = narrow * smooth(0.36, 0.8, p)
  const reach = shot.ahead + shot.back // so the tilt is an angle, whatever is being looked at
  const base = roadPoint(s)
  const h = headingAt(s, 7)
  const fx = Math.cos(h),
    fz = -Math.sin(h)
  const place = (out: Vector3, ahead: number, side: number, up: number) =>
    out.set(base.x + fx * ahead - fz * side, base.y + up, base.z + fz * ahead + fx * side)
  place(eye, -shot.back * (1 + narrow * 0.25), shot.side * (1 - narrow * 0.1 - tall * 0.6), shot.up)
  place(
    target,
    shot.ahead * (1 - narrow * 0.7 * (1 - tall)),
    mix(shot.aim * (1 - narrow), 0.082 * reach, tall),
    shot.aimUp + tall * 0.185 * reach,
  )
  eye.y = Math.max(eye.y, groundY(eye.x, eye.z) + 0.7)
  return shot.fov + narrow * 13
}

/* The castle stands off the end of the road, a little to the right of where it points. */
export function castleBase(out = new Vector3()) {
  const end = roadPoint(PATH_LENGTH)
  const h = headingAt(PATH_LENGTH, 7)
  return out.set(
    end.x + Math.cos(h) * 190 + Math.sin(h) * 40,
    end.y - 6,
    end.z - Math.sin(h) * 190 + Math.cos(h) * 40,
  )
}

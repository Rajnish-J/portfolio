/* The great stone faces: broad, half smiling, their eyes not quite closed. The same one looks down
   from the first gateway and from the palace gate, so the end of the road remembers its start.
   Carved as a height for every place on it, which gives real brows and lips and their shadows. */

import { BufferAttribute, BufferGeometry, Matrix4 } from 'three'
import { clamp01, mix, smooth } from './path'

const hump = (x: number, y: number, rx: number, ry: number) =>
  Math.exp(-(x * x) / (rx * rx) - (y * y) / (ry * ry))
/* 1 inside `r`, falling away to nothing at `r + soft`. */
const pad = (d: number, r: number, soft: number) => 1 - smooth(r, r + soft, d)

const EYE = { u: 0.38, v: 0.2, wide: 0.23 }
/* The lids: where the upper one stops, and where the lower one starts. */
const lids = (e: number) => {
  const open = Math.sqrt(Math.max(0, 1 - e * e))
  return [EYE.v - 0.015 + 0.03 * open, EYE.v - 0.03 - 0.055 * open]
}
const lipAt = (a: number) => -0.5 + 0.13 * Math.pow(a / 0.5, 2)

/* How far the stone stands out at `u` across (the face is about -1..1) and `v` up (-1.1..1.5). */
function height(u: number, v: number) {
  const a = Math.abs(u)
  // the head itself, squarer than an egg
  const round = Math.pow(a / 0.98, 3.2) + Math.pow(Math.abs(v + 0.02) / (v < 0 ? 1.12 : 1.5), 3.4)
  let h = 0.62 * Math.pow(Math.max(0, 1 - round), 0.42)
  if (h > 0) {
    // brows in one long line with the nose, eyes set in under them
    const brow = 0.45 - 0.13 * Math.pow(a / 0.6 - 0.62, 2) * 2.2
    h += 0.085 * hump(0, v - brow, 1, 0.075) * pad(a, 0.62, 0.2)
    h -= 0.15 * hump(a - EYE.u, v - EYE.v - 0.02, 0.29, 0.17)
    const e = (a - EYE.u) / EYE.wide
    const ball = Math.max(0, 1 - e * e - Math.pow((v - EYE.v) / 0.16, 2))
    h += 0.13 * Math.sqrt(ball)
    if (Math.abs(e) < 1) {
      const [over, under] = lids(e)
      if (v > over) h += 0.035 * pad(v - over, 0.03, 0.12)
      if (v < under) h += 0.028 * pad(under - v, 0.02, 0.06)
    }
    // the nose, broad at its wings
    const down = clamp01((0.42 - v) / 0.62)
    if (v > -0.32)
      h +=
        mix(0.07, 0.27, Math.pow(down, 1.2)) *
        pad(a, mix(0.035, 0.1, down), mix(0.09, 0.12, down)) *
        smooth(-0.29, -0.17, v)
    h += 0.13 * hump(a - 0.17, v + 0.17, 0.085, 0.09)
    h += 0.075 * hump(a - 0.56, v + 0.2, 0.26, 0.26) // cheeks
    h -= 0.05 * hump(a - 0.36, v + 0.36, 0.08, 0.13) // and the fold down from the nose
    // lips, turned up at the corners, with the long dark line between
    const mid = lipAt(a),
      full = Math.pow(Math.max(0, 1 - Math.pow(a / 0.52, 2.4)), 0.55)
    h += 0.17 * full * hump(0, v - mid - 0.075, 1, 0.075)
    h += 0.18 * full * hump(0, v - mid + 0.085, 1, 0.08)
    h -= 0.13 * hump(0, v - mid, 1, 0.022) * pad(a, 0.48, 0.1)
    h -= 0.05 * hump(a - 0.56, v + 0.36, 0.07, 0.07)
    h += 0.09 * hump(a, v + 0.86, 0.3, 0.14) // chin
    // a band across the forehead, set with stones, and the crown rising from it in leaves
    if (v > 0.6) {
      const band = smooth(0.62, 0.65, v) * (1 - smooth(0.82, 0.85, v))
      h += 0.09 * band
      h += 0.06 * band * Math.pow(Math.abs(Math.cos(u * 12.5)), 3)
      if (v > 0.85) {
        const tier = Math.floor((v - 0.85) / 0.2),
          up = (v - 0.85) / 0.2 - tier
        const leaf = Math.abs(((u * (3.6 - tier * 0.5) + tier * 0.5 + 40) % 1) - 0.5) * 2
        h += 0.1 * pad(leaf, 0.86 * Math.sqrt(Math.max(0, 1 - up * up * 0.9)), 0.14) - 0.03
      }
    }
  }
  // long ears, with weights in their lobes
  const ear = pad(Math.abs(a - 1.06), 0.055, 0.05) * smooth(-0.72, -0.6, v) * pad(v, 0.38, 0.12)
  h = Math.max(h, 0.3 * ear)
  h = Math.max(
    h,
    0.34 *
      Math.sqrt(Math.max(0, 1 - Math.pow((a - 1.06) / 0.13, 2) - Math.pow((v + 0.66) / 0.17, 2))),
  )
  return h
}

const WIDE = 1.24,
  LOW = -1.12,
  TALL = 1.46

/* `fine` is how many steps there are across it. */
function carve(fine: number) {
  const rows = Math.round((fine * (TALL - LOW)) / (WIDE * 2))
  const at = new Float32Array((fine + 1) * (rows + 1) * 3),
    tone = new Float32Array(at.length)
  const index: number[] = []
  const place = (i: number, j: number) => [mix(-WIDE, WIDE, i / fine), mix(LOW, TALL, j / rows)]
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= fine; i++) {
      const [u, v] = place(i, j)
      const h = height(u, v)
      const n = (j * (fine + 1) + i) * 3
      at.set([-h, v, u], n)
      // the light that never gets into the hollows of it
      let round = 0
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2,
          r = k % 2 ? 0.16 : 0.07
        round += height(u + Math.cos(a) * r, v + Math.sin(a) * r)
      }
      const open = clamp01(0.8 + (h - round / 8) * 6.5)
      tone.fill(mix(0.3, 1.16, open), n, n + 3)
      if (i < fine && j < rows) {
        const a = j * (fine + 1) + i,
          b = a + fine + 1
        index.push(a, a + 1, b, a + 1, b + 1, b)
      }
    }
  const face = new BufferGeometry()
  face.setAttribute('position', new BufferAttribute(at, 3))
  face.setAttribute('color', new BufferAttribute(tone, 3))
  face.setIndex(index)
  face.computeVertexNormals()

  const steps = 14,
    slit: number[] = []
  for (const side of [-1, 1])
    for (let i = 0; i < steps; i++) {
      const edge = (k: number) => {
        const e = mix(-0.92, 0.92, k / steps),
          u = EYE.u + e * EYE.wide
        return lids(e).map((v) => [-height(u, v) - 0.02, v, u * side])
      }
      const [a, b] = edge(i),
        [c, d] = edge(i + 1)
      for (const p of side > 0 ? [a, b, c, c, b, d] : [a, c, b, b, c, d]) slit.push(...p)
    }
  const eyes = new BufferGeometry()
  eyes.setAttribute('position', new BufferAttribute(new Float32Array(slit), 3))
  eyes.computeVertexNormals()
  return { face: face.toNonIndexed(), eyes }
}

const carved = new Map<number, ReturnType<typeof carve>>()
/* A face looking toward -x and about two units across, set in place by `frame`. `eyes` is what
   shows between the lids. */
export function visage(frame: Matrix4, fine = 64) {
  const one = carved.get(fine) ?? carve(fine)
  carved.set(fine, one)
  return { face: one.face.clone().applyMatrix4(frame), eyes: one.eyes.clone().applyMatrix4(frame) }
}

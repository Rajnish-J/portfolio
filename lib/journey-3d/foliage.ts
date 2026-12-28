/* The plants, modelled in metres and grown from a seed so no two variants match: a few curved or
   crossed surfaces each, cut to shape by the photographs that leaves.ts lays out. Every vertex carries its own
   colour, and a `flex`: how freely it moves (0 where the plant is rooted, 1 at a leaf's tip), and
   a beat of its own to flutter to. */

import {
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  OneFactor,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  ZeroFactor,
} from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { AIR_GLSL, FIRE_GLSL, air } from './air'
import { BRIGHT, on, type Leaf } from './leaves'
import { mix, rnd } from './path'
import { EVEN, surfaces } from './surfaces'
import { WIND_GLSL, wind } from './wind'

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const tint = new Color()
const PLAIN = [on('plain', 0.3, 0.3), on('plain', 0.7, 0.3), on('plain', 0.5, 0.7)]
/* Bark has a picture to itself, which repeats. A point more than twice as far across as the leaves
   go is on that one instead. */
const bark = (u: number, v: number): [number, number] => [u + 2, v]

export class Plant {
  pos: number[] = []
  nor: number[] = []
  col: number[] = []
  uv: number[] = []
  flex: number[] = []
  beat = 0
  light = 0 // 1 while drawing what is too slight to be worth a shadow

  /* `normal` is one for all three corners, or one each; without it, the face's own. `lift` turns
     it skyward: foliage lit as a soft mass rather than as folded card. */
  tri(
    p: Vector3[],
    colour: string,
    shade: number[],
    sway: number[],
    lift = 0,
    uv: number[][] = PLAIN,
    normal?: Vector3[],
  ) {
    const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize()
    if (lift > 0.3 && n.y < 0) n.negate() // single leaves; solid clumps keep their sides
    n.y += lift
    n.normalize()
    tint.set(colour)
    p.forEach((v, i) => {
      const m = normal?.[i] ?? n
      this.pos.push(v.x, v.y, v.z)
      this.nor.push(m.x, m.y, m.z)
      this.col.push(tint.r * shade[i], tint.g * shade[i], tint.b * shade[i])
      this.uv.push(uv[i][0], uv[i][1])
      this.flex.push(sway[i], this.beat, this.light)
    })
  }

  /* A tapering stem through a list of points, wrapped in bark: see `bark`. */
  stem(points: Vector3[], radii: number[], sides: number, colour: string, sway = 0) {
    // a whole number of times round, so that it meets itself
    const times = Math.max(1, Math.round((radii[radii.length >> 1] * 6.28) / 1.1))
    let up = rnd(points[0].x + points[0].z) // no two stems start at the same place in it
    const ring = (k: number, i: number) => {
      const a = (i / sides) * Math.PI * 2
      const out = V(Math.cos(a), 0, Math.sin(a))
      return { at: out.clone().multiplyScalar(radii[k]).add(points[k]), out }
    }
    for (let k = 0; k < points.length - 1; k++) {
      const next = up + points[k].distanceTo(points[k + 1]) / 1.1
      for (let i = 0; i < sides; i++) {
        const [a, b, c, d] = [ring(k, i), ring(k, i + 1), ring(k + 1, i), ring(k + 1, i + 1)]
        const w0 = (sway * k) / points.length,
          w1 = (sway * (k + 1)) / points.length
        const u = (n: number) => (n / sides) * times
        const map = [bark(u(i), up), bark(u(i), next), bark(u(i + 1), up), bark(u(i + 1), next)]
        const s = [1, 1, 1]
        this.tri(
          [a.at, c.at, b.at],
          colour,
          s,
          [w0, w1, w0],
          0,
          [map[0], map[1], map[2]],
          [a.out, c.out, b.out],
        )
        this.tri(
          [b.at, c.at, d.at],
          colour,
          s,
          [w0, w1, w1],
          0,
          [map[2], map[1], map[3]],
          [b.out, c.out, d.out],
        )
      }
      up = next
    }
  }

  /* One flat spray of leaves, `size` across, facing `n`. */
  spray(
    at: Vector3,
    n: Vector3,
    size: number,
    turn: number,
    colour: string,
    shade: number,
    sway: number,
    normal: Vector3,
    cell: Leaf,
  ) {
    const side = V(n.z, 0, -n.x)
    if (side.lengthSq() < 0.01) side.set(1, 0, 0)
    side.normalize()
    const top = side.clone().cross(n).normalize()
    const c = Math.cos(turn) * size * 0.5,
      s = Math.sin(turn) * size * 0.5
    const corner = (x: number, y: number) =>
      at
        .clone()
        .addScaledVector(side, x * c - y * s)
        .addScaledVector(top, x * s + y * c)
    const p = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)]
    const uv = [on(cell, 0, 0), on(cell, 1, 0), on(cell, 1, 1), on(cell, 0, 1)]
    this.beat = rnd(at.x * 3.1 + at.y * 7.7 + at.z * 5.3)
    for (const [a, b, d] of [
      [0, 1, 2],
      [0, 2, 3],
    ])
      this.tri(
        [p[a], p[b], p[d]],
        colour,
        [shade, shade, shade],
        [sway, sway, sway],
        0,
        [uv[a], uv[b], uv[d]],
        [normal, normal, normal],
      )
    this.beat = 0
  }

  /* A mass of leaves: sprays facing every way about a dark heart, lit together as one round thing,
     dark beneath and bright on top. */
  clump(
    c: Vector3,
    r: number,
    squash: number,
    colour: string,
    seed: number,
    sway = 0.5,
    sprays = 30,
  ) {
    const cell: Leaf = seed % 2 ? 'broad' : 'fine'
    const heart = new IcosahedronGeometry(r * 0.62, 0).attributes.position
    const inside = [on(cell, 0.22, 0.25), on(cell, 0.78, 0.3), on(cell, 0.5, 0.8)]
    for (let i = 0; i < heart.count; i += 3) {
      const t = [0, 1, 2].map((k) =>
        V(heart.getX(i + k), heart.getY(i + k) * squash, heart.getZ(i + k)),
      )
      const s = t.map((v) => mix(0.2, 0.42, (v.y / r + 1) / 2))
      this.tri(
        t.map((v) => v.add(c)),
        colour,
        s,
        [sway * 0.6, sway * 0.6, sway * 0.6],
        0.25,
        inside,
      )
    }
    for (let i = 0; i < sprays; i++) {
      // evenly over the sphere, less along the underside
      const y = 1 - ((i + 0.5) / sprays) * 1.72,
        flat = Math.sqrt(1 - y * y),
        a = i * 2.39996 + rnd(seed + i) * 0.7
      const d = V(Math.cos(a) * flat, y, Math.sin(a) * flat)
      const deep = mix(0.66, 1.02, rnd(seed + i * 3.7))
      const at = V(d.x * r * deep, d.y * r * deep * squash, d.z * r * deep).add(c)
      const n = d
        .clone()
        .add(V(rnd(seed + i * 1.9) - 0.5, rnd(seed + i * 2.3) - 0.2, rnd(seed + i * 5.9) - 0.5))
        .normalize()
      this.light = i % 3 ? 1 : 0
      const lit = d
        .clone()
        .add(V(0, 0.35, 0))
        .normalize()
      this.spray(
        at,
        n,
        r * mix(1.0, 1.4, rnd(seed + i * 7.1)),
        rnd(seed + i * 4.3) * 6.3,
        colour,
        mix(0.56, 1.22, (d.y + 0.75) / 1.75) * mix(0.74, 1.08, (deep - 0.66) / 0.36),
        sway * mix(0.8, 1.3, rnd(seed + i * 8.3)),
        lit,
        cell,
      )
    }
    this.light = 0
  }

  /* A surface along an arching rib, creased down the middle: a frond or a broad blade. */
  private arch(
    rib: (t: number) => Vector3,
    yaw: number,
    wide: number,
    fold: number,
    steps: number,
    cell: Leaf,
    colour: string,
  ) {
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw)
    const row = (k: number) => {
      const t = k / steps,
        m = rib(t)
      return {
        t,
        m,
        l: V(m.x - dz * wide, m.y + fold, m.z + dx * wide),
        r: V(m.x + dz * wide, m.y + fold, m.z - dx * wide),
      }
    }
    this.beat = rnd(yaw * 7.3 + wide)
    for (let k = 0; k < steps; k++) {
      const a = row(k),
        b = row(k + 1)
      const s = mix(0.62, 1.08, a.t),
        e = mix(0.62, 1.08, b.t)
      const edge = (u: number, t: number) => on(cell, u, t)
      const t0 = a.t * a.t,
        t1 = b.t * b.t
      // left half, then right, the right a shade darker so the crease shows
      this.tri([a.l, b.l, a.m], colour, [s, e, s], [t0, t1, t0], 0.7, [
        edge(0, a.t),
        edge(0, b.t),
        edge(0.5, a.t),
      ])
      this.tri([a.m, b.l, b.m], colour, [s, e, e], [t0, t1, t1], 0.7, [
        edge(0.5, a.t),
        edge(0, b.t),
        edge(0.5, b.t),
      ])
      this.tri([a.m, b.m, a.r], colour, [s, e, s * 0.86], [t0, t1, t0], 0.7, [
        edge(0.5, a.t),
        edge(0.5, b.t),
        edge(1, a.t),
      ])
      this.tri([a.r, b.m, b.r], colour, [s * 0.86, e, e * 0.86], [t0, t1, t1], 0.7, [
        edge(1, a.t),
        edge(0.5, b.t),
        edge(1, b.t),
      ])
    }
    this.beat = 0
  }

  /* An arching frond, `wide` to each side, its leaflets hanging from the rib. */
  frond(
    o: Vector3,
    yaw: number,
    len: number,
    rise: number,
    droop: number,
    wide: number,
    steps: number,
    colour: string,
    cell: Leaf = 'palm',
  ) {
    const rib = (t: number) => {
      const out = len * (t - 0.14 * t * t)
      return V(o.x + Math.cos(yaw) * out, o.y + rise * t - droop * t * t, o.z + Math.sin(yaw) * out)
    }
    this.arch(rib, yaw, wide, -wide * 0.36, steps, cell, colour)
  }

  /* One broad blade, folded up along its rib, like a banana leaf. */
  blade(
    o: Vector3,
    yaw: number,
    len: number,
    rise: number,
    droop: number,
    wide: number,
    colour: string,
  ) {
    const rib = (t: number) => {
      const out = len * (t - 0.18 * t * t)
      return V(o.x + Math.cos(yaw) * out, o.y + rise * t - droop * t * t, o.z + Math.sin(yaw) * out)
    }
    this.arch(rib, yaw, wide * 1.15, wide * 0.3, 5, 'blade', colour)
  }

  /* A creeper hanging free, with a spray of leaves every so often. */
  vine(from: Vector3, len: number, seed: number) {
    const N = 6,
      w = 0.022
    let a = from.clone()
    for (let k = 1; k <= N; k++) {
      const t = k / N
      const b = V(
        from.x + Math.sin(t * 3 + seed) * 0.16,
        from.y - len * t,
        from.z + Math.cos(t * 2.4 + seed) * 0.16,
      )
      const s0 = 0.15 + 0.85 * (t - 1 / N),
        s1 = 0.15 + 0.85 * t
      for (const [x, z] of [
        [w, 0],
        [0, w],
      ]) {
        const [p, q, r, s] = [
          V(a.x - x, a.y, a.z - z),
          V(b.x - x, b.y, b.z - z),
          V(a.x + x, a.y, a.z + z),
          V(b.x + x, b.y, b.z + z),
        ]
        this.tri([p, q, r], '#55602f', [1, 1, 1], [s0, s1, s0])
        this.tri([r, q, s], '#55602f', [1, 1, 1], [s0, s1, s1])
      }
      // leaves by twos and threes, hanging from their stalks
      for (let i = 0; i < 4; i++) {
        const y = rnd(seed * 1.7 + k * 5 + i) * 6.3,
          size = mix(0.16, 0.3, rnd(seed * 1.3 + k * 3 + i))
        const out = V(Math.cos(y), 0, Math.sin(y))
        const at = a.clone().lerp(b, (i + rnd(k + i)) / 4)
        const tip = at.clone().addScaledVector(out, size * 0.72)
        tip.y -= size * 0.8
        const side = V(-out.z, 0, out.x).multiplyScalar(size * 0.4)
        const p = [at.clone().sub(side), at.clone().add(side), tip.clone().add(side), tip.sub(side)]
        const uv = [on('blade', 0, 0), on('blade', 1, 0), on('blade', 1, 1), on('blade', 0, 1)]
        const lit = V(out.x * 0.6, 0.8, out.z * 0.6),
          tone = mix(0.75, 1.15, rnd(k * 3 + i + seed))
        this.beat = rnd(seed + k * 7 + i)
        for (const f of [
          [0, 1, 2],
          [0, 2, 3],
        ])
          this.tri(
            f.map((n) => p[n]),
            GREENS[(k + i) % GREENS.length],
            [tone, tone, tone],
            f.map((n) => s1 + (n > 1 ? 0.25 : 0)),
            0,
            f.map((n) => uv[n]),
            [lit, lit, lit],
          )
        this.beat = 0
      }
      a = b
    }
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    g.setAttribute('flex', new Float32BufferAttribute(this.flex, 3))
    // corners that neighbours share need moving only once
    return mergeVertices(g, 1e-3)
  }
}

const GREENS = ['#3f7434', '#2f6335', '#55893a', '#4a7a2f', '#6c9a3c']
const around = (i: number, n: number, seed: number) =>
  ((i + (rnd(seed + i * 2.3) - 0.5) * 0.7) / n) * Math.PI * 2

/* Rainforest giant: buttressed foot, bare trunk, layered crown trailing creepers. */
export function canopyTree(seed: number, height: number, sprays: number) {
  const p = new Plant()
  const lean = V((rnd(seed) - 0.5) * 2.2, 0, (rnd(seed + 5) - 0.5) * 2.2)
  const up = (t: number) => V(lean.x * t * t, height * t - 0.4 * (1 - t), lean.z * t * t)
  const tone = ['#7d6a4d', '#6b5a43', '#87765a'][seed % 3]
  p.stem([0, 0.12, 0.35, 0.65, 0.95].map(up), [0.5, 0.36, 0.3, 0.25, 0.16], 8, tone)
  for (let i = 0; i < 6; i++) {
    const a = around(i, 6, seed)
    const r = mix(0.9, 1.6, rnd(seed + i))
    const foot = V(Math.cos(a) * r, -0.35, Math.sin(a) * r)
    const side = V(-Math.sin(a) * 0.11, 0, Math.cos(a) * 0.11)
    const top = up(mix(0.12, 0.2, rnd(i + seed))).add(V(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24))
    const base = V(Math.cos(a) * 0.2, -0.35, Math.sin(a) * 0.2)
    const grain = [bark(r, 0), bark(0.3, top.y + 0.35), bark(0.2, 0)]
    p.tri([foot, top, base.clone().add(side)], tone, [0.8, 1, 0.6], [0, 0, 0], 0, grain)
    p.tri([foot, base.clone().sub(side), top], tone, [0.8, 0.6, 1], [0, 0, 0], 0, [
      grain[0],
      grain[2],
      grain[1],
    ])
  }
  /* Limbs leave the trunk one above another and spread, each carrying its leaves in two or three
     masses at the end of it; the last goes straight on up. */
  const limbs = 6
  const leafy = (c: Vector3, r: number, id: number) =>
    p.clump(c, r, 0.62, GREENS[(id + seed) % GREENS.length], seed * 31 + id * 7, 0.5, sprays)
  for (let i = 0; i < limbs; i++) {
    const a = around(i, limbs, seed + 20)
    const from = mix(0.6, 0.86, i / limbs)
    const reach = mix(3.6, 2.5, i / limbs) * mix(0.8, 1.2, rnd(seed + i * 3))
    const rise = mix(1.6, 2.8, rnd(seed + i * 5)) + (1 - from) * height * 0.32
    const out = V(Math.cos(a), 0, Math.sin(a))
    const elbow = up(from).addScaledVector(out, reach * 0.55)
    elbow.y += rise * 0.35
    const end = up(from).addScaledVector(out, reach)
    end.y += rise
    p.stem([up(from - 0.03), elbow, end], [0.15, 0.1, 0.05], 5, tone)
    leafy(end, mix(1.35, 2, rnd(seed + i * 7)), i)
    const aside = V(-out.z, 0, out.x).multiplyScalar(rnd(seed + i * 9) > 0.5 ? 1.5 : -1.5)
    leafy(
      elbow
        .clone()
        .add(aside)
        .add(V(0, 0.9, 0)),
      mix(0.95, 1.45, rnd(seed + i * 11)),
      i + 9,
    )
    if (i % 2) p.vine(end.clone().add(V(0, -0.5, 0)), mix(2, 5, rnd(i + seed * 2)), seed + i)
  }
  leafy(up(1).add(V(0.3, 0.9, 0)), 2.1, 20)
  leafy(up(1).add(V(-0.9, 2, 0.6)), 1.5, 21)
  return p.build()
}

export function palm(seed: number, height: number) {
  const p = new Plant()
  const a = rnd(seed) * 6.3,
    bow = height * 0.2
  const at = (t: number) =>
    V(Math.cos(a) * bow * t * t, height * t - 0.3 * (1 - t), Math.sin(a) * bow * t * t)
  p.stem(
    [0, 0.08, 0.3, 0.55, 0.8, 1].map(at),
    [0.26, 0.17, 0.14, 0.125, 0.115, 0.13],
    7,
    '#8a7654',
    0.12,
  )
  const n = 15
  for (let i = 0; i < n; i++) {
    const young = i % 3 === 0
    p.frond(
      at(1),
      around(i, n, seed + 3),
      mix(2.3, 3.1, rnd(seed + i)),
      young ? 2.1 : mix(0.7, 1.4, rnd(i + seed * 2)),
      young ? 2 : mix(2.4, 3.4, rnd(i * 3 + seed)),
      0.66,
      5,
      GREENS[(i + seed) % 3 ? 2 : 4],
    )
  }
  for (let i = 0; i < 3; i++)
    p.clump(
      at(0.985).add(V(Math.cos(i * 2.1) * 0.2, -0.12, Math.sin(i * 2.1) * 0.2)),
      0.12,
      1,
      '#7a5a2c',
      i,
      0.1,
    )
  return p.build()
}

export function broadleaf(seed: number) {
  const p = new Plant()
  const n = 8
  for (let i = 0; i < n; i++)
    p.blade(
      V(0, -0.1, 0),
      around(i, n, seed),
      mix(1.1, 1.9, rnd(seed + i)),
      mix(1.5, 2.7, rnd(seed + i * 3)),
      mix(1.1, 2, rnd(seed + i * 5)),
      mix(0.2, 0.32, rnd(seed + i * 7)),
      GREENS[(i + seed) % 2 ? 2 : 4],
    )
  // some send up a flower
  if (seed % 3 === 1)
    for (let i = 0; i < 6; i++) {
      const y = 1.25 + i * 0.13,
        s = i % 2 ? 1 : -1
      p.tri(
        [V(0, y, -0.03), V(0.3 * s, y + 0.24, 0), V(0, y + 0.13, 0.03)],
        '#d8452c',
        [0.9, 1.25, 1],
        [0.6, 0.7, 0.6],
        0.4,
      )
      p.tri(
        [V(-0.03, y, 0), V(0, y + 0.24, 0.3 * s), V(0.03, y + 0.13, 0)],
        '#e8772f',
        [0.9, 1.2, 1],
        [0.6, 0.7, 0.6],
        0.4,
      )
    }
  return p.build()
}

export function fern(seed: number) {
  const p = new Plant()
  const n = 9
  for (let i = 0; i < n; i++)
    p.frond(
      V(0, -0.03, 0),
      around(i, n, seed),
      mix(0.62, 0.98, rnd(seed + i)),
      mix(0.6, 0.95, rnd(seed + i * 3)),
      mix(0.55, 0.95, rnd(seed + i * 5)),
      0.25,
      4,
      GREENS[(i + seed) % GREENS.length],
      'fern',
    )
  return p.build()
}

export function grass(seed: number) {
  const p = new Plant()
  const colour = seed % 2 ? '#839a44' : '#729040'
  // three tufts crossed, each leaning out a little
  for (let i = 0; i < 3; i++) {
    const a = around(i, 6, seed),
      c = Math.cos(a),
      s = Math.sin(a)
    const h = mix(0.46, 0.72, rnd(seed + i * 3)),
      w = mix(0.42, 0.6, rnd(seed + i * 5)),
      lean = (rnd(seed + i * 7) - 0.5) * 0.3
    const at = (u: number, t: number) =>
      V(c * w * u - s * lean * t * t, h * t - 0.04, s * w * u + c * lean * t * t)
    p.beat = rnd(seed + i)
    for (const [t0, t1] of [
      [0, 0.5],
      [0.5, 1],
    ]) {
      const quad = [at(-1, t0), at(1, t0), at(1, t1), at(-1, t1)]
      const uv = [on('grass', 0, t0), on('grass', 1, t0), on('grass', 1, t1), on('grass', 0, t1)]
      const lit = [t0, t0, t1, t1].map((t) => mix(0.92, 1.16, t))
      const sway = [t0, t0, t1, t1].map((t) => t * t)
      for (const k of [
        [0, 1, 2],
        [0, 2, 3],
      ])
        p.tri(
          k.map((n) => quad[n]),
          colour,
          k.map((n) => lit[n]),
          k.map((n) => sway[n]),
          0,
          k.map((n) => uv[n]),
          k.map(() => V(0, 1, 0)),
        )
    }
  }
  return p.build()
}

/* Low bush, all leaf to the ground. */
export function shrub(seed: number) {
  const p = new Plant()
  const n = 3
  for (let i = 0; i < n; i++) {
    const a = around(i, n, seed),
      r = mix(0.42, 0.72, rnd(seed + i * 3))
    p.clump(
      V(Math.cos(a) * 0.42, r * 0.62, Math.sin(a) * 0.42),
      r,
      0.86,
      GREENS[(i + seed) % GREENS.length],
      seed * 13 + i * 7,
      0.4,
      13,
    )
  }
  return p.build()
}

/* ---------- how they are drawn ---------- */

/* Moves a vertex with the wind. The land's gust reaches each leaf where it stands, bends the plant
   from its root, swings what hangs loose and sets the tips fluttering. Worked out in the world's
   own directions, so that however a plant was turned when planted, it leans the way the rest do. */
const FLUTTER = `
  float flutter = sin(uTime * 6.1 + flex.y * 40.0 + position.x * 2.0)
    + 0.6 * sin(uTime * 9.7 + flex.y * 23.0 + position.z * 3.0);
  blow += vec3(0.4, 1.0, 0.6) * flutter * flex.x * push * 0.035;`
const blow = (fine: boolean) => `
  mat3 turned = mat3(instanceMatrix);
  vec3 spot = instanceMatrix[3].xyz + turned * position;
  float gust = gustAt(spot.xz);
  // it takes ever more wind to bend a thing further
  float push = 1.6 * (1.0 - exp(-uWind * (0.22 + 0.85 * gust) / 1.6));
  float high = max(spot.y - instanceMatrix[3].y, 0.0);
  // bent, a stem springs back at its own pace, and each leaf on it at another
  vec2 root = instanceMatrix[3].xz;
  float spring = 1.0 + 0.34 * sin(uTime * 2.3 + root.x * 1.7 + root.y * 2.9);
  float swing = spring + 0.42 * sin(uTime * 3.4 + flex.y * 6.28 + root.x);
  vec3 blow = DOWNWIND * push * (0.002 * high * high * spring + 0.36 * flex.x * swing);
  blow.y -= push * push * 0.13 * flex.x * swing;
  ${fine ? FLUTTER : ''}
  transformed += (blow * turned) / dot(turned[0], turned[0]);`

/* Light on leaves, for a normal and a sun both given in the same directions: it wraps round a mass
   of them, and comes through the ones between here and the sun. */
export const LEAFLIGHT = `
  float wrapped(float facing) { return clamp(facing * 0.74 + 0.26, 0.0, 1.0); }
  vec3 through(float ahead) { return vec3(0.6, 0.62, 0.16) * pow(clamp(ahead, 0.0, 1.0), 2.5); }`

/* The scene's lights, as three hands them over. Its own words for this cannot be used at a corner,
   only at a point. */
export const LIGHTS = `
  uniform vec3 ambientLightColor;
  #if NUM_DIR_LIGHTS > 0
    struct DirectionalLight { vec3 direction; vec3 color; };
    uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
  #endif
  #if NUM_HEMI_LIGHTS > 0
    struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; };
    uniform HemisphereLight hemisphereLights[NUM_HEMI_LIGHTS];
  #endif
  #if NUM_POINT_LIGHTS > 0
    struct PointLight { vec3 position; vec3 color; float distance; float decay; };
    uniform PointLight pointLights[NUM_POINT_LIGHTS];
  #endif`

/* Small and far away, a photograph of leaves averages out to nothing: give it back its cover. Then
   its edge, as sharp as the screen allows; and last what shows of it, scattered. */
export const COVER = `
  float cover(float a, vec2 uv, float wide, float shown) {
    vec2 across = dFdx(uv) * wide, down = dFdy(uv) * wide;
    a *= 1.0 + 0.14 * log2(max(1.0, max(dot(across, across), dot(down, down))));
    a = smoothstep(0.34, 0.34 + max(fwidth(a), 0.02), a);
    if (shown < 0.999) {
      float speck = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      a *= shown;
      a = clamp(a + (speck - 0.5) * min(0.24, a * 2.0), 0.0, 1.0); // nothing stays nothing
    }
    return a;
  }`

/* Coverage is read from the alpha that is written, but the page must not show through it. */
export const COVERED = {
  side: DoubleSide,
  alphaToCoverage: true,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: ZeroFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneFactor,
} as const

/* There are a great many leaves, one behind another, so nearly everything about one is worked out
   at its corners: the light on it, the mist before it, the wind in it. What is left for each point
   is its photograph, and whether the sun reaches it. */
const VERTEX = `
  #include <common>
  ${LIGHTS}
  attribute vec3 flex;
  uniform float fogNear;
  uniform float fogFar;
  uniform vec3 fogColor;
  uniform vec3 uTint;
  uniform float uLast;
  uniform float uPale;
  uniform float uVeil;
  #if NUM_DIR_LIGHT_SHADOWS > 0
    uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
  #endif
  varying vec2 vLeaf;
  varying vec3 vSunlit;
  varying vec3 vSkylit;
  varying vec4 vAir;
  varying vec4 vShade;
  ${WIND_GLSL}
  ${AIR_GLSL}
  ${FIRE_GLSL}
  ${LEAFLIGHT}
  void main() {
    #include <begin_vertex>
    ${blow(true)}
    vec4 world = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    vLeaf = uv;

    vec3 way = world.xyz - cameraPosition;
    float away = length(way);
    way /= away;
    float mist = mistAt(world.xyz, away, fogNear, fogFar);
    vAir = vec4(airAt(fogColor, way), mist);
    /* Plants come up out of the mist as it thins around them: the castle's hill stands beyond it in
       a haze of its own, and fully misted trees would show against that as pale cut-outs. They
       fade, and never change size; and fade again just before they would touch the lens, and where
       a flat picture of themselves takes over. Where mist hides the sky as well there is no need. */
    float shown = max(uVeil, 1.0 - smoothstep(0.72, 0.995, mist)) * smoothstep(0.35, 1.5, away);
    float off = distance(cameraPosition, instanceMatrix[3].xyz);
    shown *= 1.0 - smoothstep(uLast * 0.84, uLast, off);
    if (off > uLast + 1.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);

    vec3 facing = normalize(mat3(viewMatrix) * mat3(modelMatrix) * turned * normal);
    vec3 looking = mat3(viewMatrix) * way;
    bool leafy = uv.x < 1.5;
    // by moonlight there is little colour to be seen in them
    vec3 own = mix(color, vec3(dot(color, vec3(0.3, 0.6, 0.1))), uPale);
    // leaves show their paler side as a gust goes through
    vec3 tint = uTint * own * RECIPROCAL_PI * (1.0 + 0.3 * (gust - 0.4) * flex.x * min(uWind, 1.6));
    #ifdef USE_INSTANCING_COLOR
      if (leafy) tint *= instanceColor;
    #endif
    // no two sprays hang quite alike
    tint *= 0.86 + 0.28 * flex.y;
    vSkylit = ambientLightColor;
    #if NUM_HEMI_LIGHTS > 0
      vSkylit += mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor,
        dot(facing, hemisphereLights[0].direction) * 0.5 + 0.5);
    #endif
    #if NUM_POINT_LIGHTS > 0
      vec3 lamp = pointLights[0].position - mvPosition.xyz;
      float gap = length(lamp), out_ = gap / pointLights[0].distance;
      vSkylit += pointLights[0].color * wrapped(dot(facing, lamp / gap))
        * pow2(saturate(1.0 - pow4(out_))) / max(pow(gap, pointLights[0].decay), 0.01);
    #endif
    vSkylit += firelight(world.xyz, normalize(mat3(modelMatrix) * turned * normal)) * 3.1416;
    vSkylit *= tint * (leafy ? 1.25 : 1.0);
    vSunlit = vec3(0.0);
    vShade = vec4(0.5, 0.5, 0.5, shown);
    #if NUM_DIR_LIGHTS > 0
      float lit = dot(facing, directionalLights[0].direction);
      vSunlit = tint * directionalLights[0].color
        * (leafy ? wrapped(lit) + through(dot(looking, directionalLights[0].direction)) : vec3(max(lit, 0.0)));
      #if NUM_DIR_LIGHT_SHADOWS > 0
        vShade.xyz = (directionalShadowMatrix[0] * world).xyz;
      #endif
    #endif
  }`
const FRAGMENT = `
  #include <common>
  uniform sampler2D uLeaves;
  uniform sampler2D uBark;
  #if NUM_DIR_LIGHT_SHADOWS > 0
    uniform sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
  #endif
  varying vec2 vLeaf;
  varying vec3 vSunlit;
  varying vec3 vSkylit;
  varying vec4 vAir;
  varying vec4 vShade;
  ${COVER}
  void main() {
    vec4 leaf = texture2D(uLeaves, vLeaf);
    vec2 across = dFdx(vLeaf), down = dFdy(vLeaf);
    bool wood = vLeaf.x > 1.5;
    float a = cover(wood ? 1.0 : leaf.a, vLeaf, wood ? 0.0 : float(textureSize(uLeaves, 0).x), vShade.w);
    if (a < 0.1) discard;
    vec3 skin = wood
      ? textureGrad(uBark, vLeaf, across, down).rgb * ${(EVEN * 0.9).toFixed(2)}
      : leaf.rgb * ${BRIGHT.toFixed(2)};
    float sun = 1.0;
    #if NUM_DIR_LIGHT_SHADOWS > 0
      vec2 rim = smoothstep(0.0, 0.16, vShade.xy) * smoothstep(0.0, 0.16, 1.0 - vShade.xy);
      float held = rim.x * rim.y;
      // one reading of the shadow: its edge is lost among leaves, and there are many
      if (held > 0.0)
        sun = mix(1.0, textureLod(directionalShadowMap[0], vec3(vShade.xy, vShade.z - 0.0009), 0.0), held);
    #endif
    gl_FragColor = vec4(skin * (vSkylit + vSunlit * sun), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vAir.rgb, vAir.a);
  }`

const SHADOW_VERTEX = `
  #define SHADOWONLY
  attribute vec3 flex;
  varying vec2 vLeaf;
  ${WIND_GLSL}
  void main() {
    #include <begin_vertex>
    ${blow(false)}
    vLeaf = uv;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(transformed, 1.0);
  }`
const SHADOW_FRAGMENT = `
  uniform sampler2D uLeaves;
  varying vec2 vLeaf;
  void main() {
    if (texture2D(uLeaves, vLeaf).a < 0.4 && vLeaf.x < 1.5) discard;
    gl_FragColor = vec4(1.0);
  }`

/* What everything green is drawn with, and what casts its shadow. `dress` makes a material for
   plants that are drawn to `last` metres and no further; `tint` is the light laid over them all,
   `pale` how far their colour is lost to the dark, `veil` how much of the sky is mist. */
export function foliage(time: { value: number }) {
  const tint = { value: new Color() },
    pale = { value: 0 },
    veil = { value: 0 }
  const dress = (last = 9999) =>
    new ShaderMaterial({
      ...COVERED,
      vertexColors: true,
      lights: true,
      fog: true,
      uniforms: {
        ...UniformsUtils.clone(UniformsLib.lights),
        ...UniformsUtils.clone(UniformsLib.fog),
        ...air,
        uTime: time,
        uWind: wind,
        uTint: tint,
        uPale: pale,
        uVeil: veil,
        uLast: { value: last },
        uLeaves: surfaces.leaves,
        uBark: surfaces.bark,
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
    })
  const shadow = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uTime: time, uWind: wind, uLeaves: surfaces.leaves },
    vertexShader: SHADOW_VERTEX,
    fragmentShader: SHADOW_FRAGMENT,
  })
  return { time, tint, pale, veil, dress, shadow }
}
export type Green = ReturnType<typeof foliage>

/* The part of a plant worth casting a shadow: its body and a share of its leaves, for no one
   counts them in a shadow. The same corners, with fewer of them joined up. */
export function casting(plant: BufferGeometry) {
  const flex = plant.attributes.flex,
    all = plant.index!.array,
    kept: number[] = []
  for (let i = 0; i < all.length; i += 3)
    if (!flex.getZ(all[i])) kept.push(all[i], all[i + 1], all[i + 2])
  const g = new BufferGeometry()
  g.setAttribute('position', plant.attributes.position)
  g.setAttribute('uv', plant.attributes.uv)
  g.setAttribute('flex', flex)
  g.setIndex(kept)
  return g
}

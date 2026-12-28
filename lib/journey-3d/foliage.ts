/* The plants, modelled in metres and grown from a seed so no two variants match: a few curved or
   crossed surfaces each, cut to shape by the drawings in leaves.ts. Every vertex carries its own
   colour, and a `flex`: how freely it moves (0 where the plant is rooted, 1 at a leaf's tip), and
   a beat of its own to flutter to. */

import {
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  MeshDepthMaterial,
  MeshLambertMaterial,
  OneFactor,
  ShaderChunk,
  Vector3,
  ZeroFactor,
  type DataTexture,
  type WebGLProgramParametersWithUniforms,
} from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BRIGHT, CELLS, on, type Leaf } from './leaves'
import { mix, rnd } from './path'
import { WIND_GLSL, wind } from './wind'

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const tint = new Color()
const PLAIN = [on('plain', 0.3, 0.3), on('plain', 0.7, 0.3), on('plain', 0.5, 0.7)]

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

  /* A tapering stem through a list of points. */
  stem(points: Vector3[], radii: number[], sides: number, colour: string, sway = 0) {
    const ring = (k: number, i: number) => {
      const a = (i / sides) * Math.PI * 2
      const out = V(Math.cos(a), 0, Math.sin(a))
      return { at: out.clone().multiplyScalar(radii[k]).add(points[k]), out }
    }
    for (let k = 0; k < points.length - 1; k++)
      for (let i = 0; i < sides; i++) {
        const [a, b, c, d] = [ring(k, i), ring(k, i + 1), ring(k + 1, i), ring(k + 1, i + 1)]
        const w0 = (sway * k) / points.length,
          w1 = (sway * (k + 1)) / points.length
        // the drawing goes twice round, and is turned over at every joint so that it meets itself
        const u = (n: number) => 1 - Math.abs((((n * 4) / sides) % 2) - 1),
          v = (n: number) => n % 2
        const map = [
          on('bark', u(i), v(k)),
          on('bark', u(i), v(k + 1)),
          on('bark', u(i + 1), v(k)),
          on('bark', u(i + 1), v(k + 1)),
        ]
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
    const heart = new IcosahedronGeometry(r * 0.6, 0).attributes.position
    for (let i = 0; i < heart.count; i += 3) {
      const t = [0, 1, 2].map((k) =>
        V(heart.getX(i + k), heart.getY(i + k) * squash, heart.getZ(i + k)),
      )
      const s = t.map((v) => mix(0.26, 0.46, (v.y / r + 1) / 2))
      this.tri(
        t.map((v) => v.add(c)),
        colour,
        s,
        [sway * 0.6, sway * 0.6, sway * 0.6],
        0.25,
      )
    }
    const cell: Leaf = seed % 2 ? 'broad' : 'fine'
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
      const y = rnd(seed + k) * 6.3
      this.spray(
        a.clone().lerp(b, 0.6),
        V(Math.cos(y), 0.35, Math.sin(y)).normalize(),
        mix(0.36, 0.62, rnd(seed * 1.3 + k)),
        y,
        '#6f963c',
        mix(0.8, 1.1, rnd(k + seed)),
        s1,
        V(Math.cos(y) * 0.5, 0.86, Math.sin(y) * 0.5),
        'fine',
      )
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
  const bark = ['#7d6a4d', '#6b5a43', '#87765a'][seed % 3]
  p.stem([0, 0.12, 0.35, 0.65, 0.95].map(up), [0.5, 0.36, 0.3, 0.25, 0.16], 8, bark)
  for (let i = 0; i < 6; i++) {
    const a = around(i, 6, seed)
    const r = mix(0.9, 1.6, rnd(seed + i))
    const foot = V(Math.cos(a) * r, -0.35, Math.sin(a) * r)
    const side = V(-Math.sin(a) * 0.11, 0, Math.cos(a) * 0.11)
    const top = up(mix(0.12, 0.2, rnd(i + seed))).add(V(Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24))
    const base = V(Math.cos(a) * 0.2, -0.35, Math.sin(a) * 0.2)
    p.tri([foot, top, base.clone().add(side)], bark, [0.8, 1, 0.6], [0, 0, 0])
    p.tri([foot, base.clone().sub(side), top], bark, [0.8, 0.6, 1], [0, 0, 0])
  }
  const crown = 8
  for (let i = 0; i < crown; i++) {
    const a = around(i, crown, seed + 20)
    const inner = i < 2
    const reach = inner ? 0.7 : mix(2, 3.5, rnd(seed + i * 3))
    const c = up(1).add(
      V(Math.cos(a) * reach, inner ? 0.7 : mix(-1.5, 0.3, rnd(seed + i * 5)), Math.sin(a) * reach),
    )
    const r = mix(1.6, 2.5, rnd(seed + i * 7))
    p.clump(c, r, 0.7, GREENS[(i + seed) % GREENS.length], seed * 31 + i * 7, 0.5, sprays)
    if (!inner) p.stem([up(0.8), c], [0.12, 0.05], 4, bark)
    if (!inner && i % 2)
      p.vine(c.clone().add(V(0, -r * 0.35, 0)), mix(2, 5, rnd(i + seed * 2)), seed + i)
  }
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

const blown = (shader: WebGLProgramParametersWithUniforms, time: { value: number }) => {
  shader.uniforms.uTime = time
  shader.uniforms.uWind = wind
  shader.vertexShader = shader.vertexShader.replace(
    '#include <common>',
    `#include <common>\nattribute vec3 flex;\n${WIND_GLSL}`,
  )
}

/* The material everything green shares, and the one that casts its shadow. */
export function foliage(time: { value: number }, map: DataTexture) {
  const material = new MeshLambertMaterial({
    vertexColors: true,
    side: DoubleSide,
    map,
    alphaTest: 0.36,
    alphaToCoverage: true,
    // coverage is read from the alpha that is written, but the page must not show through it
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: ZeroFactor,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneFactor,
  })
  material.onBeforeCompile = (shader) => {
    blown(shader, time)
    /* Plants come up out of the mist as it thins around them: the castle's mountain stands beyond
       the fog in a haze of its own, and fully fogged trees would show against it as pale cut-outs.
       They fade, and never change size; and fade again just before they would touch the lens. */
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float fogNear;
        uniform float fogFar;
        varying float vShown;
        varying float vGust;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { ${blow(true)}
          vGust = (gust - 0.4) * flex.x * min(uWind, 1.6);
          float mist = smoothstep(fogNear, fogFar, distance(cameraPosition, spot));
          vShown = 1.0 - smoothstep(0.72, 0.995, mist);
          // and what the mist has hidden altogether is not drawn at all
          if (distance(cameraPosition, instanceMatrix[3].xyz) > fogFar + 24.0) transformed *= 0.0; }`,
      )
    const [barkLeft, barkTop] = CELLS.bark
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vShown;\nvarying float vGust;',
      )
      .replace(
        '#include <map_fragment>',
        `vec4 leaf = texture2D(map, vMapUv);
        // small and far away, a drawing averages out to nothing: give it back its coverage
        vec2 texel = vMapUv * vec2(textureSize(map, 0));
        vec2 across = dFdx(texel), down = dFdy(texel);
        float shrunk = max(0.0, 0.5 * log2(max(dot(across, across), dot(down, down))));
        // leaves show their paler side as a gust goes through
        diffuseColor.rgb *= leaf.rgb * ${BRIGHT.toFixed(2)} * (1.0 + 0.3 * vGust);
        diffuseColor.a = leaf.a * (1.0 + shrunk * 0.28);`,
      )
      .replace(
        '#include <alphatest_fragment>',
        `#include <alphatest_fragment>
        float shown = vShown * smoothstep(0.35, 1.5, vFogDepth);
        if (shown < 0.999) {
          float speck = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          diffuseColor.a = clamp(diffuseColor.a * shown + (speck - 0.5) * 0.24, 0.0, 1.0);
          if (shown < 0.02 || diffuseColor.a < 0.1) discard;
        }`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize(vNormal);',
      )
      // one reading of the shadow, not five: its edge is lost among leaves, and there are many
      .replace(
        '#include <shadowmap_pars_fragment>',
        ShaderChunk.shadowmap_pars_fragment.replace(
          /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy[\s\S]*?\) \* 0\.2;/,
          'shadow = texture( shadowMap, shadowCoord.xyz );',
        ),
      )
      // light wraps round a mass of leaves, and comes through the ones between here and the sun
      .replace(
        '#include <lights_lambert_pars_fragment>',
        ShaderChunk.lights_lambert_pars_fragment.replace(
          'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;',
          `float leafy = 1.0 - step(${barkTop.toFixed(3)}, vMapUv.y) * step(${barkLeft.toFixed(3)}, vMapUv.x);
          float wrapped = dot(geometryNormal, directLight.direction);
          float dotNL = saturate(mix(wrapped, wrapped * 0.72 + 0.28, leafy));
          float through = leafy * pow(saturate(dot(-geometryViewDir, directLight.direction)), 2.5);
          vec3 irradiance = (dotNL + through * vec3(0.52, 0.56, 0.2)) * directLight.color;`,
        ),
      )
  }
  const shadow = new MeshDepthMaterial({ map, alphaTest: 0.4, side: DoubleSide })
  shadow.onBeforeCompile = (shader) => {
    blown(shader, time)
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n{ ${blow(false)}
        // cast by the body of a plant and a share of its leaves: no one counts them in a shadow
        transformed *= 1.0 - flex.z; }`,
    )
  }
  return { material, shadow }
}

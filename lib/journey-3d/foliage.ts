/* The plants, modelled in metres and grown from a seed so no two variants match. Each vertex
   carries its own colour and a `sway`: 0 where the plant is rooted, 1 at a leaf's tip. */

import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Vector3,
  type MeshLambertMaterial,
} from 'three'
import { mix, rnd } from './path'

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const tint = new Color()

export class Plant {
  pos: number[] = []
  nor: number[] = []
  col: number[] = []
  sway: number[] = []

  /* `lift` turns the normal skyward: foliage lit as a soft mass rather than as folded card. */
  tri(p: Vector3[], colour: string, shade: number[], sway: number[], lift = 0) {
    const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize()
    if (lift > 0.3 && n.y < 0) n.negate() // single leaves; solid clumps keep their sides
    n.y += lift
    n.normalize()
    tint.set(colour)
    p.forEach((v, i) => {
      this.pos.push(v.x, v.y, v.z)
      this.nor.push(n.x, n.y, n.z)
      this.col.push(tint.r * shade[i], tint.g * shade[i], tint.b * shade[i])
      this.sway.push(sway[i])
    })
  }

  /* A tapering stem through a list of points. */
  stem(points: Vector3[], radii: number[], sides: number, colour: string, sway = 0) {
    const ring = (k: number, i: number) => {
      const a = (i / sides) * Math.PI * 2
      return V(Math.cos(a) * radii[k], 0, Math.sin(a) * radii[k]).add(points[k])
    }
    for (let k = 0; k < points.length - 1; k++)
      for (let i = 0; i < sides; i++) {
        const a = ring(k, i),
          b = ring(k, i + 1),
          c = ring(k + 1, i),
          d = ring(k + 1, i + 1)
        const s = 0.82 + 0.36 * rnd(i * 3.1 + k)
        const w0 = (sway * k) / points.length,
          w1 = (sway * (k + 1)) / points.length
        this.tri([a, c, b], colour, [s, s, s], [w0, w1, w0])
        this.tri([b, c, d], colour, [s, s, s], [w0, w1, w1])
      }
  }

  /* A cushion of leaves: dark beneath, bright on top, with blades breaking the outline. */
  clump(c: Vector3, r: number, squash: number, colour: string, seed: number, sway = 0.35) {
    const g = new IcosahedronGeometry(1, 1)
    const p = g.attributes.position
    const at = (i: number) => {
      const v = V(p.getX(i), p.getY(i), p.getZ(i))
      const k = v.x * 3.1 + v.y * 5.3 + v.z * 7.7
      return v.multiplyScalar(r * (0.84 + 0.3 * rnd(Math.round(k * 50) + seed)))
    }
    for (let i = 0; i < p.count; i += 3) {
      const t = [at(i), at(i + 1), at(i + 2)]
      const s = t.map((v) => mix(0.6, 1.3, (v.y / r + 1) / 2))
      t.forEach((v) => (v.y *= squash))
      this.tri(
        t.map((v) => v.add(c)),
        colour,
        s,
        [sway, sway, sway],
        0.25,
      )
    }
    for (let i = 0; i < 22; i++) {
      const a = rnd(seed + i * 1.9) * Math.PI * 2,
        e = mix(-0.35, 0.8, rnd(seed + i * 4.7))
      const d = V(Math.cos(a) * Math.cos(e), Math.sin(e) * squash, Math.sin(a) * Math.cos(e))
      const side = V(-Math.sin(a), 0.25, Math.cos(a)).multiplyScalar(r * 0.2)
      const root = c.clone().addScaledVector(d, r * 0.86)
      const tip = c.clone().addScaledVector(d, r * mix(1.25, 1.5, rnd(seed + i)))
      tip.y -= r * 0.16
      const s = mix(0.7, 1.3, (e + 0.35) / 1.15)
      this.tri(
        [root.clone().sub(side), tip, root.clone().add(side)],
        colour,
        [s * 0.8, s * 1.1, s * 0.8],
        [sway, sway + 0.25, sway],
        0.6,
      )
    }
  }

  /* An arching rib with leaflets down both sides: a palm frond, or in miniature a fern's. */
  frond(
    o: Vector3,
    yaw: number,
    len: number,
    rise: number,
    droop: number,
    wide: number,
    pairs: number,
    colour: string,
  ) {
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw)
    const rib = (t: number) => {
      const out = len * (t - 0.14 * t * t)
      return V(o.x + dx * out, o.y + rise * t - droop * t * t, o.z + dz * out)
    }
    for (let i = 0; i < pairs; i++) {
      const t0 = 0.1 + (0.86 * i) / pairs,
        t1 = t0 + 0.8 / pairs
      const a = rib(t0),
        b = rib(t1)
      const w = wide * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.16 + t0 * 0.84)), 0.8)
      for (const s of [-1, 1]) {
        const tip = rib(Math.min(1.06, t1 + 0.12))
        tip.x += -dz * w * s
        tip.z += dx * w * s
        tip.y -= w * 0.42
        const g = mix(0.72, 1.2, t0) * (s > 0 ? 1 : 0.86)
        this.tri([a, tip, b], colour, [g * 0.7, g * 1.15, g * 0.8], [t0, t1 + 0.1, t1], 0.7)
      }
    }
    const tip = rib(1.06),
      a = rib(0.9)
    const e = wide * 0.12
    this.tri(
      [V(a.x - dz * e, a.y, a.z + dx * e), tip, V(a.x + dz * e, a.y, a.z - dx * e)],
      colour,
      [1, 1.2, 1],
      [0.9, 1, 0.9],
      0.7,
    )
  }

  /* One broad blade, folded along its rib, like a banana leaf. */
  blade(
    o: Vector3,
    yaw: number,
    len: number,
    rise: number,
    droop: number,
    wide: number,
    colour: string,
  ) {
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw)
    const N = 5
    const row = (k: number) => {
      const t = k / N
      const out = len * (t - 0.18 * t * t)
      const m = V(o.x + dx * out, o.y + rise * t - droop * t * t, o.z + dz * out)
      const w = wide * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + t * 0.96)), 0.7)
      const l = V(m.x - dz * w, m.y + w * 0.3, m.z + dx * w)
      const r = V(m.x + dz * w, m.y + w * 0.3, m.z - dx * w)
      return { m, l, r, t }
    }
    for (let k = 0; k < N; k++) {
      const a = row(k),
        b = row(k + 1)
      const s = mix(0.7, 1.12, a.t),
        rib = s * 1.35
      this.tri([a.l, b.l, a.m], colour, [s, s, rib], [a.t, b.t, a.t], 0.55)
      this.tri([a.m, b.l, b.m], colour, [rib, s, rib], [a.t, b.t, b.t], 0.55)
      this.tri([a.m, b.m, a.r], colour, [rib, rib, s * 0.84], [a.t, b.t, a.t], 0.55)
      this.tri([a.r, b.m, b.r], colour, [s * 0.84, rib, s * 0.84], [a.t, b.t, b.t], 0.55)
    }
  }

  /* A creeper hanging free, with a leaf every so often. */
  vine(from: Vector3, len: number, seed: number) {
    const N = 6,
      w = 0.035
    let a = from.clone()
    for (let k = 1; k <= N; k++) {
      const t = k / N
      const b = V(
        from.x + Math.sin(t * 3 + seed) * 0.16,
        from.y - len * t,
        from.z + Math.cos(t * 2.4 + seed) * 0.16,
      )
      const s0 = 0.4 + 0.6 * (t - 1 / N),
        s1 = 0.4 + 0.6 * t
      this.tri(
        [V(a.x - w, a.y, a.z), V(b.x - w, b.y, b.z), V(a.x + w, a.y, a.z)],
        '#4d6630',
        [1, 1, 1],
        [s0, s1, s0],
      )
      this.tri(
        [V(a.x + w, a.y, a.z), V(b.x - w, b.y, b.z), V(b.x + w, b.y, b.z)],
        '#4d6630',
        [1, 1, 1],
        [s0, s1, s1],
      )
      const y = rnd(seed + k) * 6.3
      const l = V(Math.cos(y) * 0.24, -0.2, Math.sin(y) * 0.24)
      this.tri(
        [
          b,
          b
            .clone()
            .add(l)
            .add(V(-l.z * 0.4, 0.06, l.x * 0.4)),
          b.clone().addScaledVector(l, 1.5),
        ],
        '#6f963c',
        [0.8, 1, 1.2],
        [s1, s1, s1],
        0.6,
      )
      a = b
    }
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3))
    g.setAttribute('sway', new Float32BufferAttribute(this.sway, 1))
    return g
  }
}

const GREENS = ['#3f7434', '#2f6335', '#55893a', '#4a7a2f', '#6c9a3c']
const around = (i: number, n: number, seed: number) =>
  ((i + (rnd(seed + i * 2.3) - 0.5) * 0.7) / n) * Math.PI * 2

/* Rainforest giant: buttressed foot, bare trunk, layered crown trailing creepers. */
export function canopyTree(seed: number, height: number) {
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
    p.clump(c, r, 0.7, GREENS[(i + seed) % GREENS.length], seed * 31 + i * 7)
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
  const n = 12
  for (let i = 0; i < n; i++) {
    const young = i % 3 === 0
    p.frond(
      at(1),
      around(i, n, seed + 3),
      mix(2.3, 3.1, rnd(seed + i)),
      young ? 2.1 : mix(0.7, 1.4, rnd(i + seed * 2)),
      young ? 2 : mix(2.4, 3.4, rnd(i * 3 + seed)),
      0.62,
      9,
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
      mix(0.55, 0.85, rnd(seed + i)),
      mix(0.6, 0.95, rnd(seed + i * 3)),
      mix(0.55, 0.95, rnd(seed + i * 5)),
      0.19,
      6,
      GREENS[(i + seed) % GREENS.length],
    )
  return p.build()
}

export function grass(seed: number) {
  const p = new Plant()
  for (let i = 0; i < 13; i++) {
    const a = rnd(seed + i * 1.3) * 6.3,
      r = rnd(seed + i * 2.9) * 0.24,
      h = mix(0.35, 0.95, rnd(seed + i * 4.1))
    const o = V(Math.cos(a) * r, -0.05, Math.sin(a) * r)
    const s = V(-Math.sin(a) * 0.028, 0, Math.cos(a) * 0.028)
    const m = o.clone().add(V(Math.cos(a) * h * 0.16, h * 0.62, Math.sin(a) * h * 0.16))
    const t = o.clone().add(V(Math.cos(a) * h * 0.5, h, Math.sin(a) * h * 0.5))
    const g = i % 3 ? '#7f9a3c' : '#a5a94c'
    p.tri([o.clone().sub(s), m, o.clone().add(s)], g, [0.55, 1, 0.55], [0, 0.5, 0], 0.8)
    p.tri([m.clone().sub(s), t, m.clone().add(s)], g, [0.95, 1.25, 0.95], [0.5, 1, 0.5], 0.8)
  }
  return p.build()
}

/* Wind, and leaves that take the light the same from either side. Plants also grow up out of the
   mist as it thins around them: the castle's mountain stands beyond the fog in a haze of its own,
   and fully fogged trees would show against it as pale cut-outs. */
export const wind = { value: 1 } // 1 is a breeze; shared by everything that grows

export function asFoliage(material: MeshLambertMaterial, time: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time
    shader.uniforms.uWind = wind
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float sway;
        uniform float uTime;
        uniform float uWind;
        uniform float fogNear;
        uniform float fogFar;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec2 root = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float gust = sin(uTime * 0.8 - root.x * 0.15 + root.y * 0.1)
          + 0.45 * sin(uTime * 2.1 + root.x * 0.8 + root.y);
        float leaf = sin(uTime * 2.9 + position.x * 3.0 + position.z * 4.0 + root.x);
        transformed += vec3(gust * 0.09, leaf * 0.035, gust * 0.05 + leaf * 0.03) * sway * uWind;
        // past a breeze, everything leans before it
        transformed.xy -= vec2(0.16, 0.05) * max(uWind - 1.0, 0.0) * sway;
        float away = -(modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0)).z;
        transformed *= 1.0 - smoothstep(0.66, 0.86, smoothstep(fogNear, fogFar, away));`,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal = normalize(vNormal);',
    )
  }
}

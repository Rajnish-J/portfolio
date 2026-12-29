/* The stone vocabulary the palace is built in: courses and cornices, pointed arches, galleries,
   towers that step inward as they rise, and domes with their finials. Metres; -x is toward the
   road. Everything lands in a few plain lists, one for each material. */

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Path,
  Shape,
  ShapeGeometry,
  Vector2,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clamp01, mix, rnd } from './path'

/* A pointed arch standing on y = 0, `wide` across and `tall` to its point. */
function archPath<T extends Shape>(shape: T, wide: number, tall: number, reverse = false) {
  const w = wide / 2,
    spring = tall - wide * 0.72
  const curve = (from: number, to: number) => {
    shape.bezierCurveTo(from, spring + wide * 0.34, from * 0.42, tall - wide * 0.1, 0, tall)
    shape.bezierCurveTo(to * 0.42, tall - wide * 0.1, to, spring + wide * 0.34, to, spring)
  }
  const [a, b] = reverse ? [w, -w] : [-w, w]
  shape.lineTo(a, 0)
  shape.lineTo(a, spring)
  curve(a, b)
  shape.lineTo(b, 0)
  return shape
}
export function archShape(wide: number, tall: number) {
  const shape = new Shape()
  shape.moveTo(-wide / 2, 0)
  return archPath(shape, wide, tall)
}

/* A doorway standing out from a wall, under a gable drawn up to a point. */
export function archway(wide: number, tall: number, open: number, high: number, deep = 1.2) {
  const w = wide / 2
  const shape = new Shape()
  shape.moveTo(-w, 0)
  shape.lineTo(w, 0)
  shape.lineTo(w, tall * 0.68)
  shape.lineTo(w * 1.16, tall * 0.7)
  shape.lineTo(w * 1.16, tall * 0.76)
  shape.quadraticCurveTo(w * 0.5, tall * 0.84, 0, tall * 1.16)
  shape.quadraticCurveTo(-w * 0.5, tall * 0.84, -w * 1.16, tall * 0.76)
  shape.lineTo(-w * 1.16, tall * 0.7)
  shape.lineTo(-w, tall * 0.68)
  shape.closePath()
  const o = open / 2,
    spring = high - open * 0.72
  const hole = new Path()
  hole.moveTo(-o, 0.01)
  hole.lineTo(-o, spring)
  hole.bezierCurveTo(-o, spring + open * 0.34, -o * 0.42, high - open * 0.1, 0, high)
  hole.bezierCurveTo(o * 0.42, high - open * 0.1, o, spring + open * 0.34, o, spring)
  hole.lineTo(o, 0.01)
  hole.closePath()
  shape.holes.push(hole)
  return new ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: 6 })
}

/* A square with its corners cut back in two steps, which is what gives these towers their edges. */
function steppedSquare(r: number) {
  const quarter = [
    [1, -0.42],
    [1, 0.42],
    [0.87, 0.42],
    [0.87, 0.66],
    [0.66, 0.66],
    [0.66, 0.87],
    [0.42, 0.87],
    [0.42, 1],
  ]
  const shape = new Shape()
  for (let k = 0; k < 4; k++)
    quarter.slice(1).forEach(([x, y], i) => {
      const [c, s] = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ][k]
      const px = (x * c - y * s) * r,
        py = (x * s + y * c) * r
      if (k || i) shape.lineTo(px, py)
      else shape.moveTo(px, py)
    })
  shape.closePath()
  return shape
}

/* Swelling out over its drum, then drawn up to a point. */
const DOME: [number, number][] = [
  [0.84, 0],
  [0.97, 0.07],
  [1.05, 0.18],
  [1.06, 0.3],
  [0.98, 0.45],
  [0.8, 0.6],
  [0.55, 0.74],
  [0.3, 0.86],
  [0.12, 0.95],
  [0.05, 1],
]
/* Beads and a point, on top of anything that ends in one. */
const FINIAL: [number, number][] = [
  [0.1, 0],
  [0.34, 0.03],
  [0.36, 0.08],
  [0.12, 0.12],
  [0.1, 0.17],
  [0.27, 0.23],
  [0.27, 0.31],
  [0.08, 0.37],
  [0.07, 0.44],
  [0.17, 0.5],
  [0.15, 0.57],
  [0.05, 0.64],
  [0.0001, 1],
]
const turned = (profile: [number, number][], r: number, h: number, sides: number) =>
  new LatheGeometry(
    profile.map(([x, y]) => new Vector2(x * r, y * h)),
    sides,
  )

export type Pane = { g: BufferGeometry; wing: string; y: number; at: [number, number, number] }

export class Carving {
  stone: BufferGeometry[] = []
  gold: BufferGeometry[] = []
  panes: Pane[] = []
  private n = 0

  /* Set a piece in place, a little off its neighbour's colour and darker toward its foot. */
  put(
    g: BufferGeometry,
    [x, y, z]: [number, number, number],
    { shade = 1, turn = 0, gold = false }: { shade?: number; turn?: number; gold?: boolean } = {},
  ) {
    const one = g.index ? g.toNonIndexed() : g
    one.deleteAttribute('uv')
    if (turn) one.rotateY(turn)
    one.computeBoundingBox()
    const { min, max } = one.boundingBox!
    const tall = max.y - min.y
    const p = one.attributes.position,
      tone = new Float32Array(p.count * 3)
    const own = shade * mix(0.9, 1.1, rnd(++this.n * 1.7))
    for (let i = 0; i < p.count; i++) {
      const foot = tall > 1 ? mix(0.72, 1, clamp01((p.getY(i) - min.y) / Math.min(tall, 3))) : 1
      tone.fill(own * foot, i * 3, i * 3 + 3)
    }
    one.setAttribute('color', new BufferAttribute(tone, 3))
    one.translate(x, y, z)
    ;(gold ? this.gold : this.stone).push(one)
  }
  /* `x`, `z` are the middle of it and `y` its underside. */
  box(size: [number, number, number], at: [number, number, number], shade = 1) {
    this.put(new BoxGeometry(...size), [at[0], at[1] + size[1] / 2, at[2]], { shade })
  }
  pane(wide: number, tall: number, at: [number, number, number], wing: string, turn = 0) {
    const g = new ShapeGeometry(archShape(wide, tall), 5).toNonIndexed()
    g.deleteAttribute('uv')
    g.rotateY(-Math.PI / 2 + turn)
    g.translate(...at)
    this.panes.push({ g, wing, y: at[1], at: [at[0], at[1] + tall * 0.5, at[2]] })
  }

  /* A block of the building with its mouldings: out at the foot, in, and out again under the top. */
  mass(
    [x0, x1]: [number, number],
    half: number,
    [y0, y1]: [number, number],
    { z = 0, shade = 1 }: { z?: number; shade?: number } = {},
  ) {
    const x = (x0 + x1) / 2,
      deep = x1 - x0,
      wide = half * 2,
      h = y1 - y0
    const course = (out: number, from: number, tall: number, tone: number) =>
      this.box([deep + out * 2, tall, wide + out * 2], [x, y0 + from, z], shade * tone)
    course(0, 0, h, 0.94)
    course(0.55, 0, Math.min(1, h * 0.14), 0.92)
    course(0.34, Math.min(1, h * 0.14), 0.34, 1.02)
    course(0.2, h - 1.5, 0.3, 1)
    course(0.4, h - 0.86, 0.36, 1.06)
    course(0.62, h - 0.5, 0.5, 1.1)
  }

  /* Pilasters and blind arches along a wall that faces the road, or with `turn` some other way. */
  relief(length: number, tall: number, at: [number, number, number], turn = 0, gap = 3.4) {
    const [x, y, z] = at
    const c = Math.cos(turn),
      s = Math.sin(turn)
    const on = (out: number, along: number): [number, number] => [
      x - out * c + along * s,
      z + out * s + along * c,
    ]
    const bays = Math.max(1, Math.round(length / gap))
    for (let i = 0; i <= bays; i++) {
      const [px, pz] = on(0.12, (i / bays - 0.5) * length)
      this.put(new BoxGeometry(0.34, tall, 0.62), [px, y + tall / 2, pz], { turn, shade: 1.04 })
      const [cx, cz] = on(0.2, (i / bays - 0.5) * length)
      this.put(new BoxGeometry(0.46, 0.34, 0.86), [cx, y + tall - 0.3, cz], { turn, shade: 1.1 })
      if (i === bays) continue
      const niche = new ShapeGeometry(archShape(gap * 0.46, tall * 0.72), 4)
      const [nx, nz] = on(0.03, ((i + 0.5) / bays - 0.5) * length)
      this.put(niche, [nx, y + 0.1, nz], { turn: -Math.PI / 2 + turn, shade: 0.34 })
    }
  }

  /* A covered walk: arches on pillars in front, a dark wall with lit doorways behind, and a
     vaulted roof with a crest along it. Runs `length` along z, facing the road unless turned. */
  gallery(
    length: number,
    at: [number, number, number],
    wing: string,
    { turn = 0, tall = 4.4, deep = 3.2 }: { turn?: number; tall?: number; deep?: number } = {},
  ) {
    const [x, y, z] = at
    const c = Math.cos(turn),
      s = Math.sin(turn)
    const on = (out: number, along: number): [number, number] => [
      x - out * c + along * s,
      z + out * s + along * c,
    ]
    const bays = Math.max(1, Math.round(length / 2.7)),
      wide = length / bays
    for (let i = 0; i < bays; i++) {
      const along = ((i + 0.5) / bays - 0.5) * length
      const front = new Shape()
      front.moveTo(-wide / 2, 0)
      archPath(front, wide * 0.7, tall * 0.8)
      front.lineTo(wide / 2, 0)
      front.lineTo(wide / 2, tall)
      front.lineTo(-wide / 2, tall)
      front.closePath()
      const g = new ExtrudeGeometry(front, { depth: 0.55, bevelEnabled: false, curveSegments: 4 })
      const [ax, az] = on(deep / 2, along)
      this.put(g, [ax, y, az], { turn: -Math.PI / 2 + turn, shade: 1.05 })
      const [px, pz] = on(deep / 2 + 0.12, along - wide / 2)
      this.put(new CylinderGeometry(0.2, 0.24, tall * 0.56, 8), [px, y + tall * 0.28, pz], {
        shade: 1.1,
      })
      this.put(new BoxGeometry(0.66, 0.26, 0.66), [px, y + tall * 0.58, pz], { turn, shade: 1.12 })
      this.put(new BoxGeometry(0.66, 0.3, 0.66), [px, y + 0.15, pz], { turn, shade: 1 })
      // a doorway behind every other arch
      const [dx, dz] = on(-deep / 2 + 0.34, along)
      if (i % 2 === 0) this.pane(wide * 0.46, tall * 0.58, [dx, y + 0.05, dz], wing, turn)
    }
    const [bx, bz] = on(-deep / 2, 0)
    this.put(new BoxGeometry(0.6, tall, length), [bx, y + tall / 2, bz], { turn, shade: 0.42 })
    this.put(new BoxGeometry(deep + 0.9, 0.34, length + 0.5), [x, y + tall + 0.17, z], {
      turn,
      shade: 1.1,
    })
    this.put(new BoxGeometry(deep + 0.5, 0.3, length + 0.3), [x, y + tall + 0.46, z], { turn })
    const roof = new CylinderGeometry(deep * 0.5, deep * 0.5, length, 10, 1, true, 0, Math.PI)
    roof
      .rotateX(Math.PI / 2)
      .rotateZ(Math.PI / 2)
      .scale(1, 0.8, 1)
    this.put(roof, [x, y + tall + 0.58, z], { turn, shade: 0.86 })
    for (let i = 0; i <= bays * 2; i++) {
      const [tx, tz] = on(0, (i / (bays * 2) - 0.5) * length)
      this.put(new ConeGeometry(0.2, 0.62, 4), [tx, y + tall + 0.6 + deep * 0.4 + 0.24, tz], {
        turn,
      })
    }
  }

  dome(at: [number, number, number], r: number, gold: boolean, ribs = 20) {
    const [x, y, z] = at
    this.put(new CylinderGeometry(r * 1.02, r * 1.1, r * 0.22, ribs), [x, y + r * 0.11, z], {
      shade: 1.08,
    })
    this.put(turned(DOME, r, r * 1.5, ribs), [x, y + r * 0.2, z], { gold, shade: 0.94 })
    this.put(turned(FINIAL, r * 0.42, r * 1.05, 8), [x, y + r * 1.62, z], { gold: true })
  }

  /* An open pavilion: a dome on eight pillars. */
  pavilion(at: [number, number, number], r: number, tall: number, gold: boolean, wing?: string) {
    const [x, y, z] = at
    this.put(new CylinderGeometry(r * 1.16, r * 1.24, 0.4, 8), [x, y + 0.2, z], { shade: 1.05 })
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2
      const px = x + Math.cos(a) * r * 0.92,
        pz = z + Math.sin(a) * r * 0.92
      this.put(new CylinderGeometry(r * 0.09, r * 0.11, tall, 6), [px, y + 0.4 + tall / 2, pz], {
        shade: 1.08,
      })
    }
    this.put(new CylinderGeometry(r * 0.5, r * 0.5, tall, 8), [x, y + 0.4 + tall / 2, z], {
      shade: 0.4,
    })
    if (wing) this.pane(r * 0.62, tall * 0.8, [x - r * 0.52, y + 0.5, z], wing)
    // the eaves hang well out, against the sun
    this.put(new CylinderGeometry(r * 0.98, r * 1.42, 0.34, 8), [x, y + tall + 0.5, z], {
      shade: 1.1,
    })
    this.put(new CylinderGeometry(r * 1, r * 1, 0.4, 8), [x, y + tall + 0.8, z])
    this.dome([x, y + tall + 0.95, z], r * 0.94, gold, 16)
  }

  /* A tower that steps inward as it goes up, storey on storey, to a bud of a dome. */
  spire(
    at: [number, number, number],
    r: number,
    tall: number,
    storeys: number,
    { wing, gold = true }: { wing?: string; gold?: boolean } = {},
  ) {
    const [x, y, z] = at
    const prism = (size: number, h: number, from: number, shade: number) => {
      const g = new ExtrudeGeometry(steppedSquare(size), { depth: h, bevelEnabled: false })
      g.rotateX(-Math.PI / 2)
      this.put(g, [x, from, z], { shade })
    }
    let up = y
    let total = 0
    for (let k = 0; k < storeys; k++) total += Math.pow(0.86, k)
    for (let k = 0; k < storeys; k++) {
      const t = k / storeys
      const size = r * Math.pow(1 - Math.pow(t, 1.7) * 0.86, 0.85)
      const h = (tall * Math.pow(0.86, k)) / total
      prism(size, h * 0.72, up, 0.94)
      prism(size * 1.13, h * 0.13, up + h * 0.66, 1.12)
      prism(size * 1.05, h * 0.12, up + h * 0.79, 1)
      prism(size * 0.9, h * 0.12, up + h * 0.88, 0.7)
      // a dark arch in each face, and small points standing on every corner of the ledge
      for (let f = 0; f < 4; f++) {
        const a = (f * Math.PI) / 2
        const out = size + 0.04
        const ax = x - Math.cos(a) * out,
          az = z + Math.sin(a) * out
        if (wing && f !== 2 && k < storeys - 2)
          this.pane(size * 0.3, h * 0.5, [ax, up + h * 0.06, az], wing, a)
        else
          this.put(new ShapeGeometry(archShape(size * 0.36, h * 0.56), 4), [ax, up, az], {
            turn: -Math.PI / 2 + a,
            shade: 0.32,
          })
        for (const side of [-0.62, 0, 0.62]) {
          const e = size * 1.02
          const g = new ConeGeometry(size * (side ? 0.1 : 0.16), h * (side ? 0.42 : 0.58), 4)
          this.put(
            g,
            [
              x - Math.cos(a) * e + Math.sin(a) * side * size,
              up + h * (side ? 1.06 : 1.14),
              z + Math.sin(a) * e + Math.cos(a) * side * size,
            ],
            { turn: a + Math.PI / 4, shade: 1.08 },
          )
        }
      }
      up += h
    }
    const top = r * Math.pow(1 - Math.pow((storeys - 1) / storeys, 1.7) * 0.86, 0.85)
    this.dome([x, up - 0.1, z], top * 0.92, gold)
    return up + top * 2.4
  }

  /* A flight of steps going up away from the road, between two stepped walls. */
  flight(
    [x0, x1]: [number, number],
    [y0, y1]: [number, number],
    half: number,
    { z = 0, count = 12 }: { z?: number; count?: number } = {},
  ) {
    const tread = (x1 - x0) / count,
      rise = (y1 - y0) / count
    for (let i = 0; i < count; i++) {
      const from = x0 + i * tread
      this.box([x1 - from, rise, half * 2], [(from + x1) / 2, y0 + i * rise, z], 0.78)
      // each tread worn pale, and standing a little out over the one below
      this.box(
        [tread + 0.1, 0.09, half * 2],
        [from + tread / 2 - 0.08, y0 + (i + 1) * rise - 0.04, z],
        1.3,
      )
    }
    const walls = 3
    for (let i = 0; i < walls; i++)
      for (const side of [-1, 1]) {
        const a = mix(x0, x1, i / walls),
          h = ((i + 1) / walls) * (y1 - y0) + 0.5
        this.box([x1 - a, h, 1.1], [(a + x1) / 2, y0, z + side * (half + 0.5)], 1)
        this.box([1.5, 0.3, 1.5], [a + 0.6, y0 + h, z + side * (half + 0.5)], 1.1)
      }
  }

  /* All of one kind as a single model. */
  /* One of them all, the nearest to the road first: he only ever comes from there, so what is
     drawn first hides most of what comes after, and that is then never worked out. */
  static join(list: BufferGeometry[]) {
    const from = (g: BufferGeometry) => {
      g.computeBoundingBox()
      return g.boundingBox!.min.x
    }
    const order = list.map((g) => ({ g, x: from(g) })).sort((a, b) => a.x - b.x)
    return mergeGeometries(order.map(({ g }) => g))
  }
}

/* The gate the road ends at: two towers with a stone face on each, the same faces that looked down
   from the first gateway, and tall doors between them standing a little open. What burns behind
   them has been burning since the first step. Placed as palace-stone.ts is, about the middle of
   the courtyard. */

import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Matrix4,
  PlaneGeometry,
  Shape,
  Vector3,
} from 'three'
import { type Carving, archway } from './carving'
import { CASTLE, GATE, groundY, mix, pathZ, rnd } from './path'
import { Masonry } from './stonework'
import { visage } from './visage'

const X = -GATE
const OPEN = 5, // the doorway: metres across
  HIGH = 8.2, // and to its point
  AJAR = 0.78 // how far each door has swung, in radians

const land = (x: number, z: number) => groundY(CASTLE.x + x, CASTLE.z + z) - CASTLE.y

export type Fire = { at: Vector3; size: number; wing: 'torches' | 'road'; turn: number }

export function palaceGate(c: Carving) {
  const blocks = new Masonry(),
    wood: BufferGeometry[] = [],
    cloth: BufferGeometry[] = [],
    fires: Fire[] = []
  const slack = (i: number, by: number) => (rnd(i) - 0.5) * by

  /* ---------- the way up to it ---------- */
  c.box([9, 3, 17], [X + 0.8, -2.9, 0], 0.95)
  c.flight([X - 9, X - 3.2], [-2.9, 0.1], 5.6, { count: 11 })

  /* ---------- the towers ---------- */
  for (const side of [-1, 1]) {
    const z = side * 5.7,
      id = side * 40 + 90
    c.mass([X - 2.7, X + 2.7], 2.75, [-3, 1.5], { z })
    let y = 1.5
    for (let k = 0; y < 11.6; k++) {
      const h = Math.min(mix(0.85, 1.15, rnd(id + k)), 11.7 - y)
      const cuts = k % 2 ? [-0.5, 0.5] : [-0.68, 0, 0.68]
      cuts.forEach((at, i) => {
        const wide = k % 2 ? 2.28 : i === 1 ? 1.5 : 1.5
        blocks.block(
          [4.5, h - 0.03, wide],
          [X + slack(id + k * 3 + i, 0.12), y + h / 2, z + at * 2.26],
          { turn: [0, slack(id + k * 7 + i, 0.03), 0], wear: 0.1 },
        )
      })
      y += h
    }
    const { face, eyes } = visage(
      new Matrix4().makeTranslation(X - 1.95, 5.5, z).scale(new Vector3(2.1, 2.45, 1.92)),
    )
    c.stone.push(face)
    c.panes.push({ g: eyes, wing: 'intern', y: 0, at: [X - 2.6, 6, z] })
    c.box([5.4, 0.5, 5.6], [X, 11.7, z], 1.1)
    c.box([5, 0.5, 5.2], [X, 12.2, z], 0.96)
    c.spire([X, 12.7, z], 2.35, 6.4, 4)
  }

  /* ---------- between them ---------- */
  c.put(archway(6.3, 10.6, OPEN, HIGH, 2.4), [X - 0.4, 0.1, 0], { turn: -Math.PI / 2, shade: 1.06 })
  c.put(archway(5.9, 10.2, OPEN - 0.5, HIGH - 0.4, 0.5), [X + 0.6, 0.1, 0], {
    turn: -Math.PI / 2,
    shade: 0.7,
  })
  c.box([2.6, 2.4, 6.6], [X + 0.6, 10.2, 0], 0.98)
  c.box([3.4, 0.4, 7], [X + 0.4, 12.5, 0], 1.12)
  c.pavilion([X + 0.4, 12.9, 0], 1.7, 2.2, true, 'intern')
  // its walls going in, for the light to fall on
  for (const side of [-1, 1]) c.box([4, 9, 0.5], [X + 2.6, 0.1, side * 3.1], 0.8)

  const leaf = new Shape()
  const half = OPEN / 2 - 0.25,
    spring = HIGH - 0.5 - OPEN * 0.72
  leaf.moveTo(-half, 0)
  leaf.lineTo(0, 0)
  leaf.lineTo(0, spring)
  leaf.bezierCurveTo(0, spring + 1.7, -half * 0.58, HIGH - 1, -half, HIGH - 0.45)
  leaf.closePath()
  for (const side of [-1, 1]) {
    // hung at the wall, and swung inward
    const hang = (g: BufferGeometry) => {
      const one = g.index ? g.toNonIndexed() : g
      one.deleteAttribute('uv')
      one.scale(side, 1, 1).rotateY(-Math.PI / 2 + side * AJAR)
      one.translate(X + 0.5, 0.15, side * half)
      if (side < 0) {
        // turned inside out by the mirroring: put its faces the right way round again
        const p = one.attributes.position
        for (let i = 0; i < p.count; i += 3) {
          const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
          p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1))
          p.setXYZ(i + 1, x, y, z)
        }
        one.computeVertexNormals()
      }
      return one
    }
    wood.push(hang(new ExtrudeGeometry(leaf, { depth: 0.18, bevelEnabled: false })))
    // boards, and the bands of old gold that hold them
    for (let i = 0; i < 5; i++)
      wood.push(
        hang(
          new BoxGeometry(0.34, spring + 0.9 - i * 0.05, 0.06).translate(
            -half * ((i + 0.5) / 5),
            (spring + 0.9) / 2,
            0.2,
          ),
        ),
      )
    for (const y of [0.7, 2.5, 4.3]) {
      const band = hang(new BoxGeometry(half * 0.98, 0.22, 0.08).translate(-half / 2, y, 0.25))
      c.put(band, [0, 0, 0], { gold: true, shade: 0.8 })
    }
  }
  const glow = new PlaneGeometry(8, 9.5).toNonIndexed()
  glow.deleteAttribute('uv')
  glow.rotateY(-Math.PI / 2).translate(X + 6.5, 4.8, 0)
  // a porch inside, dark against it
  c.box([7, 0.12, 6], [X + 3, 0.02, 0], 0.8)
  for (const side of [-1, 1]) {
    c.box([0.8, 5.4, 0.8], [X + 5, 0.1, side * 1.75], 0.5)
    c.box([1.1, 0.4, 1.1], [X + 5, 5.4, side * 1.75], 0.55)
  }
  c.panes.push({ g: glow, wing: 'always', y: 0, at: [X, 4, 0] })

  /* ---------- the wall on either hand ---------- */
  for (const side of [-1, 1]) {
    const from = 8.4,
      to = 33,
      mid = (side * (from + to)) / 2
    c.mass([X - 0.9, X + 1.3], (to - from) / 2, [-5, 5.2], { z: mid })
    c.relief(to - from, 3.7, [X - 0.9, 0, mid])
    for (let z = from + 0.8; z < to - 1.6; z += 1.5) {
      if (rnd(z * 3.7 + side) > 0.86) continue // long fallen
      const top = new Shape()
      top.moveTo(-0.5, 0)
      top.lineTo(0.5, 0)
      top.lineTo(0.5, 0.6)
      top.quadraticCurveTo(0.4, 0.95, 0, 1.3)
      top.quadraticCurveTo(-0.4, 0.95, -0.5, 0.6)
      top.closePath()
      c.put(
        new ExtrudeGeometry(top, { depth: 0.5, bevelEnabled: false, curveSegments: 3 }),
        [X - 0.6, 5.1, side * z],
        { turn: -Math.PI / 2, shade: 1.04 },
      )
    }
    c.mass([X - 2.2, X + 2.2], 2.2, [-7, 6.4], { z: side * to })
    c.spire([X, 6.4, side * to], 1.9, 5.6, 4)
    // banners in the scarf's own red, hemmed in gold
    for (const z of [11.8, 18.6]) {
      const strip = (from: number, to: number, out: number) => {
        const drop = new PlaneGeometry(1, 4.4, Math.max(1, Math.round((to - from) * 6)), 14)
        const p = drop.attributes.position
        for (let i = 0; i < p.count; i++) {
          const x = mix(from, to, p.getX(i) + 0.5),
            y = p.getY(i)
          // cut to a point, and hanging in folds that open toward its foot
          const loose = 0.35 + 0.65 * (0.5 - y / 4.4)
          p.setXYZ(
            i,
            x,
            y - 0.75 * (0.5 - y / 4.4) * (1 - Math.abs(x) / 0.7),
            out + loose * (0.13 * Math.sin(x * 7.4 + z) + 0.05 * Math.sin(y * 2.1 + x * 3 + z)),
          )
        }
        drop.computeVertexNormals()
        drop.deleteAttribute('uv')
        return drop
          .rotateY(-Math.PI / 2)
          .translate(X - 1.6, 2.7, side * z)
          .toNonIndexed()
      }
      cloth.push(strip(-0.7, 0.7, 0))
      for (const [from, to] of [
        [-0.7, -0.6],
        [0.6, 0.7],
        [-0.07, 0.07],
      ])
        c.put(strip(from, to, 0.02), [0, 0, 0], { gold: true, shade: 0.9 })
      c.put(new BoxGeometry(0.1, 0.12, 1.8), [X - 1.55, 4.95, side * z], { gold: true, shade: 0.7 })
    }
  }

  /* ---------- fire ---------- */
  const bowl = (x: number, y: number, z: number, r: number) =>
    c.put(new CylinderGeometry(r, r * 0.45, r * 0.8, 10), [x, y, z], { gold: true, shade: 0.55 })
  const fire = (x: number, y: number, z: number, size: number, turn: number) => {
    bowl(x, y, z, size * 0.36)
    fires.push({ at: new Vector3(x, y + size * 0.16, z), size, wing: 'torches', turn })
  }
  for (const side of [-1, 1]) {
    const z = side * 8.2,
      x = X - 8.4,
      foot = land(x, z) - 0.3
    c.box([1.3, 0.6, 1.3], [x, foot, z], 0.95)
    c.box([0.8, 1.9, 0.8], [x, foot + 0.6, z], 1)
    c.box([1.2, 0.24, 1.2], [x, foot + 2.5, z], 1.1)
    fire(x, foot + 3, z, 1.5, 0.05)
    fire(X - 3.1, 4, side * 3.5, 0.85, 0.2)
    fire(X - 0.3, 6.5, side * 15.2, 1.1, 0.5)
    fire(X - 0.3, 6.5, side * 24.6, 1.1, 0.8)
  }

  /* ---------- lanterns beside the last of the road ---------- */
  const lanterns = 3
  for (let i = 0; i < lanterns; i++)
    for (const side of [-1, 1]) {
      const x = mix(-57.5, X - 10.6, i / (lanterns - 1))
      const z = pathZ(CASTLE.x + x) - CASTLE.z + side * mix(2.3, 3.6, i / (lanterns - 1))
      const foot = land(x, z)
      const lean = slack(i * 3 + side, 0.12)
      const block = (size: [number, number, number], y: number) =>
        blocks.block(size, [x + lean * y, foot + y, z], {
          turn: [0, rnd(i) * 0.4, -lean],
          wear: 0.04,
        })
      block([0.62, 0.3, 0.62], 0.08)
      block([0.3, 0.9, 0.3], 0.64)
      block([0.56, 0.12, 0.56], 1.12)
      for (const [a, b] of [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ])
        blocks.block([0.09, 0.42, 0.09], [x + lean * 1.4 + a * 0.19, foot + 1.38, z + b * 0.19], {
          wear: 0.01,
        })
      block([0.74, 0.14, 0.74], 1.66)
      block([0.46, 0.14, 0.46], 1.79)
      block([0.18, 0.2, 0.18], 1.94)
      fires.push({
        at: new Vector3(x + lean * 1.4, foot + 1.2, z),
        size: 0.36,
        wing: 'road',
        turn: i / (lanterns - 1),
      })
    }

  c.stone.push(blocks.build())
  return { wood, cloth, fires, door: new Vector3(X, 0.1, 0) }
}

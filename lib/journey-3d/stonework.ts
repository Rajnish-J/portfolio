/* Old masonry: hand-cut blocks, none quite square, gathered into a single mesh. */

import { BufferGeometry, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three'
import { mix, rnd } from './path'

const FACES = [
  [0, 1, 3, 2],
  [5, 4, 6, 7],
  [4, 0, 2, 6],
  [1, 5, 7, 3],
  [2, 3, 7, 6],
  [4, 5, 1, 0],
]

export class Masonry {
  private pos: number[] = []
  private col: number[] = []
  private count = 0

  constructor(private frame = new Matrix4()) {}

  /* Work in another frame of reference: a mask on a pillar, say. */
  within(frame: Matrix4) {
    const inner = new Masonry(this.frame.clone().multiply(frame))
    inner.pos = this.pos
    inner.col = this.col
    inner.count = this.count + 500
    return inner
  }

  block(
    [w, h, d]: [number, number, number],
    [x, y, z]: [number, number, number],
    {
      turn = [0, 0, 0],
      wear = 0.05,
      shade = 1,
    }: { turn?: number[]; wear?: number; shade?: number } = {},
  ) {
    const seed = ++this.count * 13.7 + x * 3.1 + z * 5.7
    const place = this.frame
      .clone()
      .multiply(
        new Matrix4().compose(
          new Vector3(x, y, z),
          new Quaternion().setFromEuler(new Euler(turn[0], turn[1], turn[2])),
          new Vector3(1, 1, 1),
        ),
      )
    const corners = Array.from({ length: 8 }, (_, i) =>
      new Vector3(
        (i & 1 ? 0.5 : -0.5) * w + (rnd(seed + i) - 0.5) * wear,
        (i & 2 ? 0.5 : -0.5) * h + (rnd(seed + i + 20) - 0.5) * wear,
        (i & 4 ? -0.5 : 0.5) * d + (rnd(seed + i + 40) - 0.5) * wear,
      ).applyMatrix4(place),
    )
    const tone = shade * mix(0.84, 1.14, rnd(seed + 60))
    for (const [a, b, c, e] of FACES)
      for (const i of [a, b, c, a, c, e]) {
        this.pos.push(corners[i].x, corners[i].y, corners[i].z)
        this.col.push(tone, tone, tone * 0.98)
      }
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3))
    g.computeVertexNormals()
    return g
  }
}

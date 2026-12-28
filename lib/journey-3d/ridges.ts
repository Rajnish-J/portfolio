/* Far ranges on the horizon in every direction. They travel with the traveller, as anything
   that distant appears to, and give the open stretches somewhere to be open onto. */

import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
} from 'three'
import type { Palette } from './palette'
import { rnd, smooth } from './path'

const RANGES = [
  // distance, height, roughness seed, ink
  { r: 560, h: 58, seed: 3, ink: 0.13 },
  { r: 500, h: 34, seed: 11, ink: 0.22 },
]

export function createRidges() {
  const group = new Group()
  const layers = RANGES.map(({ r, h, seed, ink }, k) => {
    const pos: number[] = [],
      col: number[] = [],
      index: number[] = []
    const N = 260
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2
      const wave =
        0.5 * Math.abs(Math.sin(a * 5 + seed)) +
        0.32 * Math.abs(Math.sin(a * 13 + seed * 2.3)) +
        0.18 * Math.abs(Math.sin(a * 29 + seed * 0.7)) +
        0.07 * rnd((i % N) + seed)
      const x = Math.cos(a) * r,
        z = Math.sin(a) * r
      pos.push(x, h * wave + 6, z, x, -46, z)
      // dissolves toward the valley floor, and behind the castle's mountain, which has the
      // horizon to itself
      const shown = smooth(0.4, 0.66, Math.min(a, Math.PI * 2 - a))
      col.push(1, 1, 1, shown, 1, 1, 1, 0)
      if (i < N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new Float32BufferAttribute(col, 4))
    g.setIndex(index)
    const material = new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: DoubleSide,
    })
    const mesh = new Mesh(g, material)
    mesh.renderOrder = k - 10
    mesh.frustumCulled = false
    group.add(mesh)
    return { material, ink }
  })
  const sky = new Color()
  return {
    group,
    paint(p: Palette) {
      sky.set(p.sky)
      layers.forEach(({ material, ink }) => material.color.set(p.mountain).lerp(sky, 1 - ink * 2))
    },
    /* Mist closes over them in the woods and the storm, and lifts on the heights. */
    update(mist: number) {
      layers.forEach(({ material }) => (material.opacity = mist))
    },
  }
}

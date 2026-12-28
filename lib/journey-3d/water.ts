/* Falling water, and the soft disc that spray, lamps and the castle's halo are all made from. */

import { BufferGeometry, CanvasTexture, Float32BufferAttribute, type Vector3 } from 'three'

/* A ribbon of water through `line`, `width` across, spreading as it falls. */
export function ribbon(line: Vector3[], across: Vector3, width: (t: number) => number) {
  const pos: number[] = [],
    flow: number[] = [],
    index: number[] = []
  let run = 0
  line.forEach((p, i) => {
    if (i) run += p.distanceTo(line[i - 1])
    const w = width(i / (line.length - 1)) / 2
    for (const [u, side] of [
      [0, -1],
      [1, 1],
    ]) {
      pos.push(p.x + across.x * w * side, p.y + across.y * w * side, p.z + across.z * w * side)
      flow.push(u, run)
    }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2)
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('flow', new Float32BufferAttribute(flow, 2))
  g.setIndex(index)
  return g
}
export function softDisc() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)')
  r.addColorStop(0.35, 'rgba(255,255,255,0.42)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}

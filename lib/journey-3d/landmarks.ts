/* The gateway and the bridge, blocked in at their final size and place. Simple masses for now —
   enough to walk through and over while the route is judged. */

import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three'
import {
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  MeshLambertMaterial,
} from 'three'
import type { Palette } from './palette'
import { BRIDGE_HALF, LANDMARKS, X_BRIDGE, headingAt, pathZ, roadPoint, sAt, walkY } from './path'

export function createLandmarks() {
  const group = new Group()
  const stone = new MeshLambertMaterial({ flatShading: true })
  const timber = new MeshLambertMaterial({ flatShading: true })
  const rope = new LineBasicMaterial()

  /* ---------- gateway ---------- */
  const gate = new Group()
  roadPoint(LANDMARKS.gateway, 0, gate.position)
  gate.rotation.y = headingAt(LANDMARKS.gateway)
  const block = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), stone)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = true
    gate.add(m)
  }
  for (const z of [-4.4, 4.4]) {
    block(1.9, 1.1, 1.9, 0, 0.1, z)
    block(1.45, 7.8, 1.45, 0, 3.9, z)
    block(1.8, 0.4, 1.8, 0, 7.8, z)
  }
  block(1.5, 1.1, 11.6, 0, 8.5, 0)
  block(1.9, 0.4, 12.6, 0, 9.2, 0)
  group.add(gate)

  /* ---------- bridge ---------- */
  const along = (u: number, side: number, up: number) => {
    const x = X_BRIDGE + u * BRIDGE_HALF
    const p = roadPoint(sAt(x), side)
    p.y = walkY(x, pathZ(x)) + up
    return p
  }
  const PLANKS = 62
  const planks = new InstancedMesh(new BoxGeometry(0.25, 0.07, 1.5), timber, PLANKS)
  const m = new Matrix4()
  for (let i = 0; i < PLANKS; i++) {
    const p = along(((i + 0.5) / PLANKS) * 2 - 1, 0, -0.04)
    m.makeRotationY(headingAt(sAt(p.x)) + Math.sin(i * 7.3) * 0.03)
    planks.setMatrixAt(i, m.setPosition(p))
  }
  planks.castShadow = planks.receiveShadow = true
  group.add(planks)

  const cords: Vector3[] = []
  for (const side of [-0.74, 0.74]) {
    for (const u of [-1.02, 1.02]) {
      const post = new Mesh(new CylinderGeometry(0.09, 0.12, 2, 7), timber)
      post.position.copy(along(u, side, 0.6))
      post.castShadow = true
      group.add(post)
    }
    const N = 30
    for (let i = 0; i < N; i++) {
      const u0 = (i / N) * 2 - 1,
        u1 = ((i + 1) / N) * 2 - 1
      const rail = (u: number) => along(u, side, 1.4 - 0.45 * (1 - u * u))
      cords.push(rail(u0), rail(u1))
      if (i % 2) cords.push(rail(u0), along(u0, side, 0))
    }
  }
  const lines = new BufferGeometry()
  lines.setAttribute(
    'position',
    new Float32BufferAttribute(
      cords.flatMap((v) => v.toArray()),
      3,
    ),
  )
  group.add(new LineSegments(lines, rope))

  return {
    group,
    paint(p: Palette) {
      stone.color.set(p.stone)
      timber.color.set(p.timber)
      rope.color.set(p.timber)
    },
  }
}

/* The way in: a ruined gate the jungle has had for a few centuries. Its three carved faces look
   back down the road, and their eyes come alight as the traveller nears. */

import {
  BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Plant, type foliage } from './foliage'
import type { Palette } from './palette'
import { LANDMARKS, groundY, headingAt, mix, paced, rnd, roadPoint, smooth } from './path'
import { mossy } from './shader'
import { Masonry } from './stonework'

const HALF = 4.4, // pillar centres either side of the road
  SPRING = 8.05 // underside of the lintel

/* A carved face about two units tall, looking toward -x. */
function mask(stone: Masonry, eyes: BufferGeometry[], frame: Matrix4) {
  const m = stone.within(frame)
  const front = (
    w: number,
    h: number,
    y: number,
    z: number,
    out: number,
    shade = 1,
    roll = 0,
    deep = 0.3,
  ) => m.block([deep, h, w], [-out, y, z], { turn: [roll, 0, 0], wear: 0.03, shade })
  front(1.5, 1.9, 0, 0, 0)
  front(1.24, 0.3, 0.42, 0, 0.17, 1.06) // brow
  for (const side of [-1, 1]) {
    front(0.44, 0.34, 0.13, side * 0.34, 0.03, 0.32) // socket
    front(0.4, 0.13, 0.33, side * 0.36, 0.24, 1.1, side * 0.24) // frown
    front(0.34, 0.26, -0.22, side * 0.44, 0.13, 1.04) // cheek
    front(0.26, 0.62, 0, side * 0.86, -0.02, 0.92) // ear
    front(0.3, 0.3, -0.38, side * 0.88, 0.04, 1.08, 0.78) // ear stone
    const eye = new SphereGeometry(0.1, 10, 8).scale(0.6, 0.8, 1.15)
    eyes.push(eye.translate(-0.17, 0.12, side * 0.34).applyMatrix4(frame))
  }
  front(0.3, 0.62, 0, 0, 0.26, 1.08) // nose
  front(0.46, 0.17, -0.27, 0, 0.27, 1.02)
  front(0.98, 0.42, -0.62, 0, 0.03, 0.3) // mouth
  front(1.06, 0.11, -0.41, 0, 0.17, 1.05)
  front(0.94, 0.12, -0.85, 0, 0.17, 1.05)
  for (const z of [-0.33, -0.11, 0.11, 0.33]) front(0.16, 0.24, -0.55, z, 0.12, 1.15)
  for (let i = -2; i <= 2; i++)
    front(0.34, 0.74 - Math.abs(i) * 0.1, 1.2 - Math.abs(i) * 0.13, i * 0.37, 0.06, 0.95, i * 0.2)
}

export function createGateway(green: ReturnType<typeof foliage>) {
  const group = new Group()
  roadPoint(LANDMARKS.gateway, 0, group.position)
  group.rotation.y = headingAt(LANDMARKS.gateway)
  group.updateMatrixWorld()
  const probe = new Vector3()
  const ground = (x: number, z: number) => {
    group.localToWorld(probe.set(x, 0, z))
    return groundY(probe.x, probe.z) - group.position.y
  }

  const stone = new Masonry(),
    eyes: BufferGeometry[] = []
  const slack = (i: number, by: number) => (rnd(i) - 0.5) * by
  for (const side of [-1, 1]) {
    const z = side * HALF,
      id = side * 50 + 60
    const low = Math.min(ground(-1.2, z), ground(1.2, z), ground(0, z + side)) - 0.3
    stone.block([2.5, 0.62 - low, 2.5], [0, (0.62 + low) / 2, z], { wear: 0.12, shade: 0.9 })
    stone.block([2.05, 0.6, 2.05], [0, 0.85, z], { wear: 0.08 })
    let y = 1.15
    for (let k = 0; y < SPRING - 0.75; k++) {
      const h = Math.min(mix(0.62, 0.86, rnd(id + k)), SPRING - 0.7 - y)
      const shift: [number, number] = [slack(id + k * 3, 0.1), slack(id + k * 5, 0.1)]
      const turn = [0, slack(id + k * 7, 0.09), 0]
      const wide = 1.52 - y * 0.018
      if (k % 2)
        stone.block([wide, h, wide], [shift[0], y + h / 2, z + shift[1]], { turn, wear: 0.07 })
      else
        for (const half of [-1, 1])
          stone.block(
            [wide, h, wide / 2 - 0.02],
            [shift[0] + slack(id + k + half, 0.07), y + h / 2, z + shift[1] + (half * wide) / 4],
            { turn, wear: 0.06 },
          )
      y += h + 0.015
    }
    stone.block([1.95, 0.36, 1.95], [0, SPRING - 0.5, z], { wear: 0.06, shade: 1.05 })
    stone.block([2.25, 0.34, 2.25], [0, SPRING - 0.14, z], { wear: 0.08, shade: 1.08 })
    mask(
      stone,
      eyes,
      new Matrix4().makeTranslation(-0.82, 3.9, z).scale(new Vector3(0.8, 0.8, 0.8)),
    )
    // what is left of the wall it once stood in
    for (let c = 0; c < 4; c++) {
      const at = side * (HALF + 1.75 + c * 1.25)
      const rows = [4, 3, 2, 1][c] - (side > 0 && c === 1 ? 1 : 0)
      for (let r = 0; r < rows; r++)
        stone.block(
          [1.05, 0.74, 1.2],
          [slack(c * 9 + r + id, 0.16), ground(0, at) + 0.2 + r * 0.74, at + slack(c + r * 5, 0.2)],
          { turn: [0, slack(c + r * 3 + id, 0.16), 0], wear: 0.12, shade: 0.94 },
        )
    }
  }
  // the lintel: five stones, one of them slipped, under a broken cornice
  const SPAN = 12.2
  for (let i = 0; i < 5; i++) {
    const z = ((i + 0.5) / 5 - 0.5) * SPAN
    const slipped = i === 3
    stone.block([1.62, 1.16, SPAN / 5 - 0.04], [0, SPRING + 0.6 - (slipped ? 0.1 : 0), z], {
      turn: [slipped ? 0.035 : 0, slack(i, 0.04), 0],
      wear: 0.09,
    })
  }
  for (let i = 0; i < 9; i++) {
    if (i === 6 || i === 8) continue // long fallen
    const h = mix(0.42, 0.62, rnd(i * 3))
    stone.block([2, h, 1.34], [slack(i, 0.1), SPRING + 1.2 + h / 2, (i - 4) * 1.4], {
      turn: [slack(i * 5, 0.05), slack(i * 7, 0.07), 0],
      wear: 0.12,
      shade: 1.06,
    })
  }
  for (const [z, y, w] of [
    [-4.4, 2.1, 1.5],
    [-3.1, 2, 1.1],
    [4.1, 2, 1.3],
  ])
    stone.block([1.5, 0.7, w], [slack(z, 0.2), SPRING + y, z], {
      turn: [slack(z * 3, 0.1), slack(z * 7, 0.3), 0],
      wear: 0.16,
    })
  mask(
    stone,
    eyes,
    new Matrix4().makeTranslation(-0.95, SPRING + 1.42, 0).scale(new Vector3(1.28, 1.28, 1.28)),
  )
  // and the pieces that came down
  for (let i = 0; i < 11; i++) {
    const side = i % 2 ? 1 : -1
    const x = mix(-4.2, 3.6, rnd(i * 4.3 + 2)),
      z = side * mix(2.7, 6.4, rnd(i * 2.9))
    if (Math.abs(x) < 1.5 && Math.abs(z) > 3) continue
    const s = mix(0.35, 0.95, rnd(i * 6.7))
    stone.block([s * 1.2, s * 0.8, s], [x, ground(x, z) + s * 0.16, z], {
      turn: [slack(i, 0.8), rnd(i) * 3, slack(i * 3, 0.7)],
      wear: s * 0.2,
      shade: 0.95,
    })
  }

  const moss = { value: new Color() }
  const rock = new MeshLambertMaterial({ vertexColors: true, flatShading: true })
  mossy(rock, moss)
  const walls = new Mesh(stone.build(), rock)
  walls.castShadow = walls.receiveShadow = true
  const lamp = new MeshBasicMaterial()
  group.add(walls, new Mesh(mergeGeometries(eyes), lamp))

  /* ---------- what has grown over it ---------- */
  const growth = new Plant()
  // curtains of creeper, kept short in the middle where the castle first shows
  for (let i = 0; i < 30; i++) {
    const z = mix(-5.7, 5.7, (i + rnd(i)) / 30)
    const edge = smooth(1.6, 3.4, Math.abs(z))
    const len = mix(mix(0.35, 0.9, rnd(i * 3)), mix(1.2, 3.6, rnd(i * 3)), edge)
    if (Math.abs(z) < 1.25) continue // clear of the great mask
    growth.vine(new Vector3(i % 2 ? 0.86 : -0.86, SPRING + 1.15, z), len + 1.1, i * 1.7)
  }
  for (let i = 0; i < 9; i++) {
    const z = mix(-5.6, 5.6, rnd(i * 5.3 + 1))
    const top = new Vector3(slack(i, 0.9), SPRING + (Math.abs(z) > 5 ? 1.2 : 1.75), z)
    if (Math.abs(z) < 1.2) continue
    if (i % 3 === 0) growth.clump(top, mix(0.4, 0.75, rnd(i)), 0.6, '#4a7a2f', i * 7, 0.4, 16)
    else
      for (let k = 0; k < 7; k++)
        growth.frond(
          top,
          k * 0.9 + i,
          mix(0.7, 1.1, rnd(k + i)),
          0.6,
          0.9,
          0.24,
          4,
          '#55893a',
          'fern',
        )
  }
  // strangler roots, down the pillars from a seed that landed on top
  for (const side of [-1, 1])
    for (let r = 0; r < 4; r++) {
      const points = Array.from({ length: 9 }, (_, k) => {
        const t = k / 8
        const a = r * 1.6 + side + Math.sin(t * 5 + r) * 0.55
        const out = mix(0.86, 1.04, t * t) + (t > 0.9 ? 0.5 : 0)
        // square the circle, to keep to the faces of the pillar
        const q = out / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
        const x = Math.cos(a) * q,
          z = side * HALF + Math.sin(a) * q
        return new Vector3(x, t === 1 ? ground(x, z) - 0.1 : mix(SPRING - 0.7, 0.4, t), z)
      })
      growth.stem(
        points,
        points.map((_, k) => mix(0.045, 0.1, k / 8)),
        5,
        '#75664a',
      )
    }
  const cover = new InstancedMesh(growth.build(), green.material, 1)
  cover.customDepthMaterial = green.shadow
  cover.setMatrixAt(0, group.matrixWorld)
  cover.castShadow = cover.receiveShadow = true
  cover.frustumCulled = false
  const outer = new Group()
  outer.add(group, cover)

  const asleep = new Color(),
    awake = new Color()
  return {
    group: outer,
    update(now: number, s: number) {
      outer.visible = s < LANDMARKS.gateway + 60
      const near = smooth(paced(13), paced(27), s)
      lamp.color.lerpColors(asleep, awake, near * (0.9 + 0.1 * Math.sin(now * 3.1)))
    },
    paint(p: Palette) {
      rock.color.set(p.stone)
      moss.value.set(p.moss)
      asleep.set(p.boots)
      awake.set(p.glow)
    },
  }
}

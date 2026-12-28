/* What stands beside the road once there is work to do: the first desk, a star on a stone, and the
   tent where the cloud-native people met. Each wakes as he comes up to it and sleeps again behind
   him if the reader turns back. The glows are only bright colours; nothing here adds a light. */

import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Shape,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type BufferAttribute,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { assembly } from './assembly'
import { inView, setDown } from './keepsakes'
import type { Palette } from './palette'
import { mix, smooth } from './path'
import { gilded, grained, mossy, worn } from './shader'
import { Masonry } from './stonework'
import { STOPS } from './stops'
import { softDisc } from './water'
import { gustAt, wind } from './wind'

function starGeometry(outer: number, inner: number, depth: number) {
  const s = new Shape()
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5,
      r = i % 2 ? inner : outer
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  s.closePath()
  const g = new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.05,
    bevelSegments: 2,
  })
  return g.translate(0, 0, -depth / 2)
}

/* A cloth roof: up to a ridge and sagging a little between its poles, in stripes of two cloths. */
function stripes(wide: number, deep: number, rise: number, count: number, odd: number) {
  const pos: number[] = []
  const at = (u: number, v: number) => {
    const x = (u - 0.5) * wide,
      z = (v - 0.5) * deep
    const up = 1 - Math.abs(v * 2 - 1)
    const sag = 0.1 * Math.sin(Math.PI * u) + 0.07 * Math.sin(Math.PI * up)
    return [x, rise * up - sag, z]
  }
  const ROWS = 8
  for (let i = odd; i < count; i += 2)
    for (let r = 0; r < ROWS; r++) {
      const [u0, u1, v0, v1] = [i / count, (i + 1) / count, r / ROWS, (r + 1) / ROWS]
      for (const [u, v] of [
        [u0, v0],
        [u0, v1],
        [u1, v1],
        [u0, v0],
        [u1, v1],
        [u1, v0],
      ])
        pos.push(...at(u, v))
    }
  // and a strip hanging down at the front and the back
  for (let i = odd; i < count; i += 2)
    for (const v of [0, 1]) {
      const a = at(i / count, v),
        b = at((i + 1) / count, v),
        tip = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.3, a[2]]
      const low = (p: number[]) => [p[0], p[1] - 0.17, p[2]]
      pos.push(...a, ...low(a), ...low(b), ...a, ...low(b), ...b, ...low(a), ...tip, ...low(b))
    }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  return g
}

export function createWaypoints() {
  const group = new Group()
  const timber = new MeshLambertMaterial(),
    metal = new MeshLambertMaterial(),
    dark = new MeshLambertMaterial(),
    paper = new MeshLambertMaterial(),
    rope = new MeshLambertMaterial(),
    canvas = new MeshLambertMaterial({ side: DoubleSide }),
    cloth = new MeshLambertMaterial({ side: DoubleSide }),
    stone = new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    gold = new MeshLambertMaterial(),
    screen = new MeshBasicMaterial(),
    text = new MeshBasicMaterial(),
    lamp = new MeshBasicMaterial()
  const moss = { value: new Color() }
  mossy(stone, moss)
  grained(timber, { size: 0.6 })
  worn(canvas, 0.2)
  worn(cloth, 0.2)
  gilded(gold, { size: 1.3 })
  const disc = softDisc()

  /* ---------- the first desk ---------- */
  const desk = new Group(),
    lid = new Group(),
    work: Mesh[] = []
  {
    const spot = setDown(desk, STOPS.desk, -1.05)
    const set = assembly()
      .add(timber, new RoundedBoxGeometry(1.35, 0.055, 0.68, 2, 0.015), [0, 0.76, 0])
      .add(timber, new BoxGeometry(1.2, 0.1, 0.03), [0, 0.69, -0.28])
      .add(timber, new BoxGeometry(0.36, 0.13, 0.5), [0.43, 0.67, -0.02])
      .add(metal, new SphereGeometry(0.016, 8, 6), [0.43, 0.67, 0.24])
    for (const x of [-0.6, 0.6])
      for (const z of [-0.27, 0.27])
        set.rod(timber, [x * 1.04, -0.35, z * 1.06], [x, 0.74, z], 0.032, 6)
    set
      // a sawn log to sit on
      .add(timber, new CylinderGeometry(0.19, 0.21, 0.62, 12), [-0.12, 0.13, 0.72])
      // papers under a mug, and a book or two
      .add(paper, new BoxGeometry(0.21, 0.012, 0.29), [0.42, 0.795, 0.08], [0, 0.22, 0])
      .add(paper, new BoxGeometry(0.21, 0.008, 0.29), [0.44, 0.803, 0.07], [0, -0.1, 0])
      .add(canvas, new CylinderGeometry(0.042, 0.036, 0.095, 12), [0.43, 0.853, 0.02])
      .add(cloth, new BoxGeometry(0.2, 0.045, 0.27), [-0.5, 0.811, -0.1], [0, 0.12, 0])
      .add(dark, new BoxGeometry(0.18, 0.035, 0.25), [-0.5, 0.852, -0.09], [0, -0.16, 0])
      // the laptop's lower half
      .add(metal, new RoundedBoxGeometry(0.42, 0.018, 0.28, 2, 0.007), [-0.04, 0.798, 0.04])
      .add(dark, new BoxGeometry(0.36, 0.004, 0.12), [-0.04, 0.808, 0.0])
      .add(dark, new BoxGeometry(0.11, 0.003, 0.07), [-0.04, 0.808, 0.12])
    set.build(spot)

    lid.position.set(-0.04, 0.808, -0.1)
    spot.add(lid)
    assembly()
      .add(metal, new RoundedBoxGeometry(0.42, 0.012, 0.28, 2, 0.005), [0, 0.006, 0.14])
      .build(lid)
    const glass = new Mesh(new BoxGeometry(0.385, 0.002, 0.245), screen)
    glass.position.set(0, -0.0015, 0.14)
    lid.add(glass)
    // what is on it: a window's bar, and code. Down the open screen is back toward the hinge
    ;[
      [0.36, 0.25, 0],
      [0.16, 0.218, 0],
      [0.22, 0.194, 0.03],
      [0.12, 0.17, 0.06],
      [0.25, 0.146, 0.03],
      [0.18, 0.122, 0.03],
      [0.1, 0.098, 0],
      [0.2, 0.074, 0],
    ].forEach(([wide, z, inset]) => {
      const line = new Mesh(new BoxGeometry(wide, 0.002, 0.011).translate(wide / 2, 0, 0), text)
      line.position.set(-0.18 + inset, -0.0035, z)
      lid.add(line)
      work.push(line)
    })
  }

  /* ---------- the star ---------- */
  const award = new Group(),
    star = new Group()
  const halo = new Sprite(
    new SpriteMaterial({ map: disc, transparent: true, depthWrite: false, opacity: 0 }),
  )
  {
    const spot = setDown(award, STOPS.star, -0.75)
    const blocks = new Masonry()
    blocks.block([1.1, 0.5, 1.1], [0, 0, 0], { wear: 0.06, shade: 0.86 })
    blocks.block([0.84, 0.2, 0.84], [0, 0.34, 0], { wear: 0.05 })
    blocks.block([0.58, 0.32, 0.58], [0, 0.59, 0], { wear: 0.04, turn: [0, 0.05, 0] })
    blocks.block([0.56, 0.28, 0.56], [0, 0.88, 0], { wear: 0.04, turn: [0, -0.04, 0] })
    blocks.block([0.76, 0.12, 0.76], [0, 1.07, 0], { wear: 0.04, shade: 1.1 })
    const plinth = new Mesh(blocks.build(), stone)
    plinth.castShadow = plinth.receiveShadow = true
    spot.add(plinth)
    const shape = new Mesh(starGeometry(0.34, 0.145, 0.07), gold)
    shape.castShadow = true
    star.add(shape)
    halo.scale.setScalar(2.3)
    spot.add(star, halo)
  }

  /* ---------- the tent, its banners, and the lanterns between them ---------- */
  const tent = new Group()
  const flags: { mesh: Mesh; rest: BufferAttribute; at: Vector3 }[] = []
  let bulbs: Points<BufferGeometry, PointsMaterial>
  const string = new Group()
  {
    const spot = setDown(tent, STOPS.tent, -0.5)
    const frame = assembly()
    for (const x of [-1.65, 1.65])
      for (const z of [-1, 1]) frame.rod(timber, [x, -0.8, z], [x, 2.08, z], 0.045)
    for (const x of [-1.65, 1.65])
      frame
        .rod(timber, [x, 2.05, -1], [x, 2.62, 0], 0.035)
        .rod(timber, [x, 2.62, 0], [x, 2.05, 1], 0.035)
    frame.rod(timber, [-1.7, 2.6, 0], [1.7, 2.6, 0], 0.035)
    // the counter, dressed to the ground, with a cloud on the front of it
    frame
      .add(cloth, new BoxGeometry(2.2, 1.15, 0.6), [0, 0.35, 0.62])
      .add(timber, new BoxGeometry(2.36, 0.05, 0.74), [0, 0.95, 0.62])
    for (const [x, y, r] of [
      [-0.24, 0.52, 0.15],
      [0.02, 0.61, 0.21],
      [0.27, 0.52, 0.16],
    ])
      frame.add(canvas, new CircleGeometry(r, 20), [x, y, 0.927])
    frame.add(canvas, new PlaneGeometry(0.52, 0.16), [0.015, 0.445, 0.927])
    // things to take away, and one machine to show it on
    frame
      .add(paper, new BoxGeometry(0.18, 0.05, 0.13), [0.72, 1, 0.7], [0, 0.2, 0])
      .add(paper, new BoxGeometry(0.18, 0.03, 0.13), [0.48, 0.99, 0.76], [0, -0.15, 0])
      .add(metal, new BoxGeometry(0.38, 0.016, 0.25), [-0.55, 0.985, 0.62])
      .add(metal, new BoxGeometry(0.38, 0.25, 0.014), [-0.55, 1.11, 0.45], [-0.25, 0, 0])
      .add(lamp, new BoxGeometry(0.34, 0.21, 0.004), [-0.55, 1.11, 0.461], [-0.25, 0, 0])
      .add(canvas, stripes(3.7, 2.35, 0.62, 8, 0), [0, 2.06, 0])
      .add(cloth, stripes(3.7, 2.35, 0.62, 8, 1), [0, 2.06, 0])
    // a tall pole at either side, for the banners
    const POLES = [-2.6, 2.6]
    for (const x of POLES)
      frame
        .rod(timber, [x, -0.9, 0.9], [x, 3.55, 0.9], 0.04)
        .rod(timber, [x - 0.02, 3.42, 0.9], [x + (x < 0 ? 0.78 : -0.78), 3.42, 0.9], 0.022)
        .add(timber, new SphereGeometry(0.075, 10, 8), [x, 3.6, 0.9])
    frame.build(spot)
    POLES.forEach((x, i) => {
      const flag = new PlaneGeometry(0.66, 1.95, 3, 12).translate(0, -0.975, 0)
      const mesh = new Mesh(flag, i ? canvas : cloth)
      mesh.position.set(x + (x < 0 ? 0.42 : -0.42), 3.4, 0.9)
      mesh.castShadow = true
      spot.add(mesh)
      flags.push({
        mesh,
        rest: (flag.attributes.position as BufferAttribute).clone(),
        at: new Vector3(STOPS.tent.at.x + x, 0, STOPS.tent.at.z),
      })
    })
    // the line of lanterns, from one pole to the other across the front
    const COUNT = 9
    const hang = (t: number) =>
      new Vector3(mix(-2.6, 2.6, t), 3.28 - 0.62 * Math.sin(Math.PI * t), 0)
    const line = assembly()
    for (let i = 0; i < 16; i++) {
      const a = hang(i / 16),
        b = hang((i + 1) / 16)
      line.rod(rope, [a.x, a.y, a.z], [b.x, b.y, b.z], 0.011, 5)
    }
    const lit: Vector3[] = []
    for (let i = 0; i < COUNT; i++) {
      const at = hang((i + 0.5) / COUNT)
      line
        .add(dark, new CylinderGeometry(0.035, 0.05, 0.035, 8), [at.x, at.y - 0.05, 0])
        .add(lamp, new SphereGeometry(0.066, 10, 8).scale(1, 1.2, 1), [at.x, at.y - 0.13, 0])
      lit.push(at.clone().setY(at.y - 0.13))
    }
    line.build(string)
    // hung from its ends, so that it can swing about them
    string.position.set(0, 0, 0.9)
    bulbs = new Points(
      new BufferGeometry().setFromPoints(lit),
      new PointsMaterial({
        size: 0.8,
        map: disc,
        transparent: true,
        depthWrite: false,
        opacity: 0.4,
      }),
    )
    string.add(bulbs)
    spot.add(string)
  }

  group.add(desk, award, tent)
  const off = new Color(),
    on = new Color(),
    ink = new Color(),
    dull = new Color(),
    bright = new Color(),
    glint = new Color()
  let halfLit = 0.5

  return {
    group,
    update(s: number, far: number, time: number) {
      desk.visible = inView(STOPS.desk, s, far)
      award.visible = inView(STOPS.star, s, far)
      tent.visible = inView(STOPS.tent, s, far)

      if (desk.visible) {
        const near = STOPS.desk.s - s
        const open = smooth(10.5, 6, near)
        lid.rotation.x = -1.86 * open
        const awake = smooth(0.55, 0.9, open)
        screen.color.lerpColors(off, on, awake)
        text.color.lerpColors(screen.color, ink, awake)
        work.forEach((line, i) => {
          line.scale.x = Math.max(0.001, smooth(7.6 - i * 0.6, 6.7 - i * 0.6, near))
          line.visible = line.scale.x > 0.001
        })
      }
      if (award.visible) {
        const lit = smooth(8.5, 3.5, STOPS.star.s - s)
        star.position.y = mix(1.42, 1.66, lit) + Math.sin(time * 1.3) * 0.035 * lit
        star.rotation.y = Math.sin(time * 0.6) * 0.5 * lit
        gold.color.lerpColors(dull, bright, lit)
        gold.emissive.copy(glint).multiplyScalar(lit * (0.9 + 0.1 * Math.sin(time * 2.1)))
        halo.position.y = star.position.y
        halo.material.opacity = lit * halfLit * (0.92 + 0.08 * Math.sin(time * 2.1))
      }
      if (tent.visible) {
        for (const { mesh, rest, at } of flags) {
          const blow = wind.value * gustAt(at.x, at.z, time)
          const p = mesh.geometry.attributes.position as BufferAttribute
          for (let i = 0; i < p.count; i++) {
            const down = -rest.getY(i) / 1.95
            const wave = Math.sin(down * 5.2 - time * 3.1 + at.x) * 0.07 * (0.4 + blow)
            p.setZ(i, (wave - blow * 0.24) * down)
            p.setX(i, rest.getX(i) + Math.sin(down * 3 - time * 2.3) * 0.03 * down * blow)
          }
          p.needsUpdate = true
          mesh.geometry.computeVertexNormals()
        }
        string.rotation.x =
          Math.sin(time * 1.4) * 0.012 * wind.value * (0.4 + gustAt(flags[0].at.x, 0, time))
      }
    },
    paint(p: Palette, isDark: boolean) {
      timber.color.set(p.timber)
      metal.color.set(p.rock)
      dark.color.set(p.boots)
      paper.color.set(p.uniform)
      rope.color.set(p.rope)
      canvas.color.set(p.canvas)
      cloth.color.set(p.banner)
      stone.color.set(p.stone)
      moss.value.set(p.moss)
      lamp.color.set(p.glow)
      ink.set(p.glow)
      off.set(p.screen)
      on.set(p.screen).lerp(ink, 0.14)
      dull.set(p.glow).lerp(off, 0.5)
      bright.set(p.glow)
      glint.set(p.glow).multiplyScalar(isDark ? 0.75 : 0.4)
      halfLit = isDark ? 0.6 : 0.5
      halo.material.color.set(p.glow)
      bulbs.material.color.set(p.glow)
      halo.material.blending = bulbs.material.blending = isDark ? AdditiveBlending : NormalBlending
    },
  }
}

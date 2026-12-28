/* What stands beside the road once there is work to do: the first desk, a star on a stone, and the
   pavilion where the cloud-native people met. All of it is built of what grows here, as a camp is
   (jungle-kit.ts). Each wakes as he comes up to it and sleeps again behind him if the reader turns
   back. The glows are only bright colours; nothing here adds a light. */

import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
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
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferAttribute,
  type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { assembly } from './assembly'
import { createFlames } from './fire'
import { Plant, type Green } from './foliage'
import { bamboo, grown, lash, log, thatch } from './jungle-kit'
import { inView, setDown } from './keepsakes'
import type { Palette } from './palette'
import { mix, smooth } from './path'
import { gilded, grained, mossy, worn, woven } from './shader'
import { Masonry } from './stonework'
import { STOPS } from './stops'
import { softDisc } from './water'
import { gustAt, wind } from './wind'

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)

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

/* A Kerala lamp: a broad foot, a turned stem, and a dish of oil with a wick to each side. */
const LAMP = [
  [0, 0],
  [0.2, 0],
  [0.19, 0.03],
  [0.09, 0.07],
  [0.045, 0.13],
  [0.032, 0.24],
  [0.06, 0.28],
  [0.032, 0.32],
  [0.027, 0.5],
  [0.052, 0.54],
  [0.027, 0.58],
  [0.025, 0.74],
  [0.05, 0.78],
  [0.15, 0.82],
  [0.168, 0.86],
  [0.15, 0.852],
  [0.035, 0.84],
  [0.024, 0.93],
  [0.042, 0.96],
  [0.02, 1.0],
  [0, 1.07],
]

export function createWaypoints(green: Green, time: { value: number }) {
  const group = new Group()
  const timber = new MeshLambertMaterial(),
    bark = new MeshLambertMaterial(),
    cutWood = new MeshLambertMaterial(),
    cane = new MeshLambertMaterial(),
    mat = new MeshLambertMaterial(),
    husk = new MeshLambertMaterial(),
    gilt = new MeshLambertMaterial({ side: DoubleSide }),
    dark = new MeshLambertMaterial(),
    paper = new MeshLambertMaterial(),
    rope = new MeshLambertMaterial(),
    indigo = new MeshLambertMaterial(),
    madder = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }),
    turmeric = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true }),
    stone = new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    gold = new MeshLambertMaterial(),
    screen = new MeshBasicMaterial(),
    text = new MeshBasicMaterial(),
    lamp = new MeshBasicMaterial()
  const moss = { value: new Color() }
  mossy(stone, moss)
  grained(timber, { size: 0.6 })
  grained(bark, { size: 0.7 })
  grained(cutWood, { size: 0.5, strength: 0.4 })
  grained(cane, { size: 1.3, strength: 0.35 })
  grained(husk, { size: 0.35, strength: 0.9 })
  woven(mat)
  worn(madder, 0.25)
  worn(turmeric, 0.25)
  gilded(gilt, { size: 0.9 })
  gilded(gold, { size: 1.3 })
  const disc = softDisc()

  /* A folding case, for something to work at: its lower half here, and the lid's to come. */
  const CASE = [0.46, 0.3] // wide, deep
  const edged = (
    kit: ReturnType<typeof assembly>,
    x: number,
    y: number,
    z: number,
    high: number,
  ) => {
    const [w, d] = CASE
    kit.add(timber, new RoundedBoxGeometry(w, high, d, 2, 0.006), [x, y, z])
    for (const i of [-1, 1]) {
      kit.add(gilt, new BoxGeometry(w + 0.008, high * 0.5, 0.01), [x, y, z + (i * d) / 2])
      kit.add(gilt, new BoxGeometry(0.01, high * 0.5, d + 0.008), [x + (i * w) / 2, y, z])
      for (const j of [-1, 1])
        kit.add(gilt, new BoxGeometry(0.05, high + 0.006, 0.05), [
          x + i * (w / 2 - 0.022),
          y,
          z + j * (d / 2 - 0.022),
        ])
    }
    return kit
  }

  /* ---------- the first desk ---------- */
  const desk = new Group(),
    lid = new Group(),
    work: Mesh[] = [],
    roof: Object3D[] = []
  {
    const place = new Group()
    const spot = setDown(place, STOPS.desk, -1.05)
    const set = assembly()
    // logs split down the middle, laid flat side up
    ;[-0.255, -0.085, 0.085, 0.255].forEach((z, i) => {
      const long = 1.42 + [0.05, -0.04, 0.08, -0.02][i],
        x = [0.02, -0.03, 0.01, 0.03][i]
      set
        .add(
          bark,
          new CylinderGeometry(0.086, 0.086, long, 10, 1, false, 0, Math.PI)
            .rotateZ(Math.PI / 2)
            .rotateX(Math.PI / 2),
          [x, 0.77, z],
        )
        .add(cutWood, new BoxGeometry(long - 0.01, 0.02, 0.165), [x, 0.775, z])
    })
    // on forked legs, tied where the bearers lie in them
    for (const x of [-0.56, 0.56]) {
      set.rod(bark, [x, 0.665, -0.4], [x, 0.665, 0.4], 0.036, 8)
      for (const z of [-0.27, 0.27]) {
        const foot: [number, number, number] = [x * 1.08, -0.35, z * 1.16],
          crotch: [number, number, number] = [x, 0.52, z]
        set
          .rod(bark, foot, crotch, 0.036, 7)
          .rod(bark, crotch, [x - 0.075, 0.7, z], 0.024, 6)
          .rod(bark, crotch, [x + 0.075, 0.7, z], 0.024, 6)
        lash(set, rope, [x, 0.665, z], 0.038, [0, 0, 1], 5)
      }
    }
    log(set, bark, cutWood, [-0.12, -0.2, 0.74], [-0.12, 0.44, 0.74], 0.19) // to sit on
    set
      // pages under a cup, and a book or two
      .add(paper, new BoxGeometry(0.21, 0.012, 0.29), [0.45, 0.795, 0.08], [0, 0.22, 0])
      .add(paper, new BoxGeometry(0.21, 0.008, 0.29), [0.47, 0.803, 0.07], [0, -0.1, 0])
      .add(bark, new CylinderGeometry(0.05, 0.034, 0.08, 12), [0.46, 0.847, 0.02])
      .add(indigo, new BoxGeometry(0.2, 0.045, 0.27), [-0.53, 0.811, -0.05], [0, 0.12, 0])
      .add(dark, new BoxGeometry(0.18, 0.035, 0.25), [-0.53, 0.852, -0.04], [0, -0.16, 0])
    edged(set, -0.04, 0.806, 0.04, 0.034)
    set.add(dark, new BoxGeometry(0.37, 0.004, 0.13), [-0.04, 0.824, 0.0])
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9; i++)
        set.add(cutWood, new BoxGeometry(0.031, 0.008, 0.029), [
          -0.04 + (i - 4) * 0.039,
          0.828,
          -0.04 + row * 0.039,
        ])
    set.add(gilt, new BoxGeometry(0.11, 0.004, 0.06), [-0.04, 0.824, 0.125])

    set.build(spot)

    // the roof over the back of it, falling toward the reader so that they see it is one
    const canes = assembly(),
      over = new Group()
    for (const x of [-0.7, 0.7]) {
      bamboo(canes, cane, [x * 1.04, -0.5, -0.94], [x, 2.12, -0.88], 0.034)
      bamboo(canes, cane, [x * 1.1, -0.5, -0.24], [x * 1.08, 1.86, -0.24], 0.03)
      canes.rod(cane, [x, 2.16, -1], [x * 1.02, 1.78, -0.1], 0.024, 8)
      lash(canes, rope, [x, 2.09, -0.88], 0.04)
      lash(canes, rope, [x * 1.08, 1.83, -0.24], 0.036)
    }
    for (const [y, z] of [
      [2.13, -0.92],
      [1.98, -0.56],
      [1.83, -0.2],
    ])
      canes.rod(cane, [-0.86, y, z], [0.86, y, z], 0.018, 7)
    canes.build(over)
    spot.add(over)
    const leaves = new Plant()
    thatch(leaves, V(-0.92, 2.2, -1.04), V(0.92, 2.2, -1.04), V(0, -0.36, 0.84), 43)
    roof.push(over, grown(leaves, green, spot))
    desk.add(place, roof[1])

    lid.position.set(-0.04, 0.826, -0.105)
    spot.add(lid)
    edged(assembly(), 0, 0.011, CASE[1] / 2, 0.022).build(lid)
    const glass = new Mesh(new BoxGeometry(0.385, 0.002, 0.235), screen)
    glass.position.set(0, -0.0045, 0.15)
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
      line.position.set(-0.18 + inset, -0.0065, z + 0.006)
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

  /* ---------- the pavilion, its banners, and the lanterns between them ---------- */
  const tent = new Group()
  const flags: { mesh: Mesh; rest: BufferAttribute; at: Vector3 }[] = []
  let bulbs: Points<BufferGeometry, PointsMaterial>
  const string = new Group()
  const burning = { value: 2 }, // always
    thin = { value: 0 }
  let wicks: ReturnType<typeof createFlames>
  {
    const place = new Group()
    const spot = setDown(place, STOPS.tent, -0.5)
    const frame = assembly()
    const EAVES = 2.05,
      RIDGE = 2.72
    for (const x of [-1.65, 1.65]) {
      for (const z of [-1, 1]) {
        bamboo(frame, cane, [x, -0.8, z], [x, EAVES + 0.06, z], 0.052)
        lash(frame, rope, [x, EAVES - 0.02, z], 0.052, [0, 1, 0], 6)
      }
      bamboo(frame, cane, [x, -0.8, 0], [x, RIDGE, 0], 0.045)
      for (const z of [-1, 1]) bamboo(frame, cane, [x, RIDGE, 0], [x, EAVES - 0.12, z * 1.22], 0.03)
    }
    for (const z of [-1, 1]) bamboo(frame, cane, [-1.85, EAVES, z], [1.85, EAVES, z], 0.036)
    bamboo(frame, cane, [-1.95, RIDGE, 0], [1.95, RIDGE, 0], 0.036)
    for (const x of [-0.82, 0, 0.82])
      for (const z of [-1, 1]) frame.rod(cane, [x, RIDGE, 0], [x, EAVES - 0.12, z * 1.22], 0.02, 6)
    const leaves = new Plant()
    for (const z of [-1, 1])
      thatch(
        leaves,
        V(-1.96, RIDGE + 0.07, z * -0.05),
        V(1.96, RIDGE + 0.07, z * -0.05),
        V(0, EAVES - RIDGE - 0.14, z * 1.32),
        90 + z * 7,
      )
    // and a cap of leaves folded over the ridge
    for (const z of [-1, 1])
      thatch(
        leaves,
        V(-1.96, RIDGE + 0.15, 0),
        V(1.96, RIDGE + 0.15, 0),
        V(0, -0.2, z * 0.36),
        9 + z,
      )

    // the counter: palm leaf woven over a frame of cane
    frame.add(mat, new BoxGeometry(2.16, 1.12, 0.56), [0, 0.35, 0.62])
    for (const x of [-1.08, 1.08]) bamboo(frame, cane, [x, -0.5, 0.9], [x, 0.93, 0.9], 0.034)
    for (const y of [0.02, 0.88]) bamboo(frame, cane, [-1.16, y, 0.915], [1.16, y, 0.915], 0.026)
    for (const x of [-1.08, 1.08]) lash(frame, rope, [x, 0.88, 0.905], 0.04, [0, 1, 0], 5)
    for (const z of [0.42, 0.64, 0.86])
      frame.add(timber, new BoxGeometry(2.4, 0.05, 0.21), [0.01 * Math.sin(z * 40), 0.95, z])
    // the sign on the front of it: a cloud, carved proud of its board
    const sign: [number, number, number] = [0.01, 0.5, 0.965]
    frame.add(
      timber,
      new CylinderGeometry(0.46, 0.46, 0.035, 9).rotateX(Math.PI / 2).scale(1.18, 0.72, 1),
      sign,
    )
    frame.add(
      gilt,
      new TorusGeometry(0.46, 0.014, 6, 9).rotateZ(Math.PI / 18).scale(1.18, 0.72, 1),
      [sign[0], sign[1], sign[2] + 0.016],
    )
    const puff = (r: number) => new CylinderGeometry(r * 0.94, r, 0.04, 20).rotateX(Math.PI / 2)
    for (const [x, y, r] of [
      [-0.21, -0.025, 0.125],
      [0.01, 0.05, 0.175],
      [0.22, -0.02, 0.13],
    ])
      frame.add(cutWood, puff(r), [sign[0] + x, sign[1] + y, sign[2] + 0.03])
    frame.add(cutWood, new BoxGeometry(0.43, 0.13, 0.04), [
      sign[0],
      sign[1] - 0.085,
      sign[2] + 0.03,
    ])
    // things to take away, and one machine to show it on
    frame
      .add(paper, new BoxGeometry(0.18, 0.05, 0.13), [0.72, 1, 0.7], [0, 0.2, 0])
      .add(paper, new BoxGeometry(0.18, 0.03, 0.13), [0.48, 0.99, 0.76], [0, -0.15, 0])
    edged(frame, -0.55, 0.992, 0.66, 0.03)
    const shown = new Group()
    shown.position.set(-0.55, 1.01, 0.515)
    shown.rotation.x = -Math.PI / 2 - 0.25
    spot.add(shown)
    edged(assembly(), 0, 0.011, CASE[1] / 2, 0.022)
      .add(lamp, new BoxGeometry(0.385, 0.004, 0.235), [0, -0.003, CASE[1] / 2])
      .build(shown)

    // the lamp that is lit when anything begins here, and coconuts for whoever is thirsty
    const LIT_AT = V(1.36, -0.02, 1.42)
    const brass = new LatheGeometry(
      LAMP.map(([r, y]) => new Vector2(r, y)),
      18,
    )
    frame.add(gilt, brass, [LIT_AT.x, LIT_AT.y, LIT_AT.z])
    for (const [x, z, r] of [
      [-1.42, 1.18, 0.15],
      [-1.2, 1.32, 0.135],
      [-1.36, 1.46, 0.14],
      [-1.32, 1.3, 0.13],
    ])
      frame.add(
        husk,
        new SphereGeometry(r, 12, 9).scale(1, 1.14, 1),
        [x, r === 0.13 ? 0.24 : 0.05, z],
        [r * 9, x, 0.5],
      )

    // a tall cane at either side, for the banners
    const POLES = [-2.6, 2.6]
    for (const x of POLES) {
      bamboo(frame, cane, [x, -0.9, 0.9], [x, 3.62, 0.9], 0.045)
      frame.rod(cane, [x - 0.02, 3.42, 0.9], [x + (x < 0 ? 0.78 : -0.78), 3.42, 0.9], 0.022)
      lash(frame, rope, [x, 3.42, 0.9], 0.042)
    }
    frame.build(spot)
    POLES.forEach((x, i) => {
      const flag = new PlaneGeometry(0.66, 1.95, 3, 24).translate(0, -0.975, 0)
      // bands left pale where the cloth was tied before it went in the dye
      const tone = new Float32Array(flag.attributes.position.count * 3)
      for (let k = 0; k < tone.length / 3; k++) {
        const row = Math.floor(k / 4)
        tone.fill(row === 3 || row === 19 || row === 21 ? 1.9 : 1, k * 3, k * 3 + 3)
      }
      flag.setAttribute('color', new Float32BufferAttribute(tone, 3))
      const mesh = new Mesh(flag, i ? turmeric : madder)
      mesh.position.set(x + (x < 0 ? 0.42 : -0.42), 3.4, 0.9)
      mesh.castShadow = true
      spot.add(mesh)
      flags.push({
        mesh,
        rest: (flag.attributes.position as BufferAttribute).clone(),
        at: new Vector3(STOPS.tent.at.x + x, 0, STOPS.tent.at.z),
      })
    })
    // the line of lanterns, from one pole to the other across the front: half a coconut over each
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
        .rod(rope, [at.x, at.y, 0], [at.x, at.y - 0.07, 0], 0.006, 4)
        .add(husk, new SphereGeometry(0.085, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), [
          at.x,
          at.y - 0.145,
          0,
        ])
        .add(lamp, new SphereGeometry(0.056, 10, 8), [at.x, at.y - 0.16, 0])
      lit.push(at.clone().setY(at.y - 0.17))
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

    place.updateWorldMatrix(true, true)
    wicks = createFlames(
      Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 + 0.4
        const at = LIT_AT.clone().add(V(Math.cos(a) * 0.15, 0.85, Math.sin(a) * 0.15))
        return { at: spot.localToWorld(at), size: 0.085, litAt: 0 }
      }),
      { time, now: burning, thin, bloom: 0.42 },
    )
    tent.add(place, grown(leaves, green, spot), ...wicks.parts)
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
    /* On a tall narrow screen the desk passes right under the lens, and its roof would hide both it
       and him: there it does without. */
    fit(narrow: number) {
      for (const part of roof) part.visible = narrow < 0.4
    },
    update(s: number, eye: Vector3, near: number, far: number, time: number) {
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
        thin.value = smooth(near, far, eye.distanceTo(STOPS.tent.at))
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
      dark.color.set(p.boots)
      paper.color.set(p.uniform)
      rope.color.set(p.rope)
      bark.color.set(p.timber)
      cutWood.color.set(p.willow)
      cane.color.set(p.cane)
      mat.color.set(p.cane).multiplyScalar(1.15)
      husk.color.set(p.timber).multiplyScalar(0.9)
      gilt.color.set(p.gold)
      indigo.color.set(p.banner)
      madder.color.set(p.warm).multiplyScalar(0.62)
      turmeric.color.set(p.gold).multiplyScalar(0.8)
      wicks.paint(p, isDark)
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

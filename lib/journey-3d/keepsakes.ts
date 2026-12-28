/* What he grew up with, left beside the first stretch of road: the bicycle he rode to school, rusted
   where he left it, a cricket set, and the first computer. The jungle has built a shrine round that
   one, and its screen wakes and fills with lines as he comes near.

   How awake it is follows from where he is, so it goes back to sleep when the reader goes back. */

import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { assembly } from './assembly'
import { Plant, type Green } from './foliage'
import { creeper, grown } from './jungle-kit'
import type { Palette } from './palette'
import { clamp01, roadPoint, smooth } from './path'
import { grained, mossy, rusted, worn } from './shader'
import { Masonry } from './stonework'
import { STOPS, type Stop } from './stops'

/* Set down at its stop, facing along the road and then `turn` further round. `settle` is how far
   it lies with the slope: 1 for what rests on the ground, 0 for what is built level. */
export function setDown(group: Group, stop: Stop, turn = 0, settle = 0) {
  group.position.copy(stop.at)
  const rise = roadPoint(stop.s + 0.6, stop.side).y - roadPoint(stop.s - 0.6, stop.side).y
  group.rotation.set(0, stop.heading, Math.atan2(rise, 1.2) * settle, 'YXZ')
  const inner = new Group()
  inner.rotation.y = turn
  group.add(inner)
  return inner
}
/* Drawn from as far off as the mist lets it be seen until it is well behind the lens. */
export const inView = (stop: Stop, s: number, far: number) =>
  s < stop.s + 30 && stop.s - s < far + 20

const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
const LINES = [0.5, 0.78, 0.34, 0.66, 0.46]

export function createKeepsakes(green: Green) {
  const group = new Group()
  const timber = new MeshLambertMaterial(),
    frame = new MeshLambertMaterial(),
    metal = new MeshLambertMaterial(),
    rubber = new MeshLambertMaterial(),
    leather = new MeshLambertMaterial(),
    willow = new MeshLambertMaterial(),
    ball = new MeshLambertMaterial(),
    shell = new MeshLambertMaterial(),
    screen = new MeshBasicMaterial(),
    text = new MeshBasicMaterial({ side: DoubleSide }),
    stone = new MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    moss = { value: new Color() }
  mossy(stone, moss, { size: 1.5 })
  grained(timber, { size: 0.55 })
  grained(willow, { size: 0.5, strength: 0.4 })
  worn(leather)
  rusted(frame, 0.62)
  rusted(metal, 0.85)
  worn(shell, 0.16)

  /* ---------- the bicycle, against a bit of fence ---------- */
  const bicycle = new Group()
  {
    const left = new Group()
    const spot = setDown(left, STOPS.bicycle, 0, 1)
    const fence = assembly()
    for (const x of [-1.15, 0, 1.15])
      fence.add(
        timber,
        new CylinderGeometry(0.05, 0.062, 1.35, 7),
        [x, 0.42, -0.34],
        [0.03 * x, 0, 0.05 * Math.sin(x * 5)],
      )
    fence
      .rod(timber, [-1.35, 0.88, -0.3], [1.35, 0.8, -0.3], 0.036)
      .rod(timber, [-1.3, 0.42, -0.3], [1.35, 0.48, -0.3], 0.034)
    fence.build(spot)

    const lean = new Group()
    lean.scale.setScalar(0.86)
    lean.rotation.x = -0.2
    spot.add(lean)
    const bike = assembly()
    const R = 0.33,
      back: [number, number, number] = [-0.52, R, 0],
      front: [number, number, number] = [0.52, R, 0]
    for (const hub of [back, front]) {
      bike.add(rubber, new TorusGeometry(R - 0.02, 0.021, 7, 28), hub)
      bike.add(metal, new TorusGeometry(R - 0.045, 0.008, 5, 24), hub)
      bike.add(metal, new CylinderGeometry(0.025, 0.025, 0.09, 8).rotateX(Math.PI / 2), hub)
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 8 + 0.2,
          dx = Math.cos(a) * (R - 0.04),
          dy = Math.sin(a) * (R - 0.04)
        bike.rod(
          metal,
          [hub[0] - dx, hub[1] - dy, 0.012],
          [hub[0] + dx, hub[1] + dy, -0.012],
          0.0035,
          4,
        )
      }
    }
    const crank: [number, number, number] = [-0.06, 0.29, 0],
      seat: [number, number, number] = [-0.22, 0.76, 0],
      neck: [number, number, number] = [0.34, 0.78, 0]
    bike
      .rod(frame, crank, seat, 0.019)
      .rod(frame, seat, neck, 0.019)
      .rod(frame, crank, [0.36, 0.7, 0], 0.021)
      .rod(frame, [0.32, 0.86, 0], [0.38, 0.62, 0], 0.024)
    for (const z of [-0.045, 0.045])
      bike
        .rod(frame, [-0.2, 0.7, z * 0.4], [back[0], back[1], z], 0.011)
        .rod(frame, [crank[0], crank[1], z * 0.5], [back[0], back[1], z], 0.012)
        .rod(frame, [0.38, 0.63, z], [front[0], front[1], z], 0.014)
    bike
      .rod(metal, seat, [-0.25, 0.88, 0], 0.013)
      .add(leather, new RoundedBoxGeometry(0.25, 0.055, 0.13, 3, 0.025), [-0.25, 0.9, 0])
      .rod(metal, [0.32, 0.86, 0], [0.3, 0.97, 0], 0.013)
      .rod(metal, [0.3, 0.97, -0.24], [0.3, 0.97, 0.24], 0.012)
      .rod(leather, [0.29, 0.97, -0.27], [0.24, 0.965, -0.17], 0.019)
      .rod(leather, [0.29, 0.97, 0.27], [0.24, 0.965, 0.17], 0.019)
      .add(metal, new CylinderGeometry(0.075, 0.075, 0.012, 14).rotateX(Math.PI / 2), [
        crank[0],
        crank[1],
        0.05,
      ])
      .rod(metal, crank, [0.05, 0.16, 0.08], 0.01)
      .rod(metal, crank, [-0.17, 0.42, -0.08], 0.01)
      .add(leather, new BoxGeometry(0.09, 0.02, 0.07), [0.05, 0.155, 0.11])
      .add(leather, new BoxGeometry(0.09, 0.02, 0.07), [-0.17, 0.42, -0.11])
    // a schoolbag's worth of carrier behind the saddle
    bike
      .add(metal, new BoxGeometry(0.34, 0.012, 0.12), [-0.55, 0.72, 0])
      .rod(metal, [-0.66, 0.72, 0.05], back, 0.007)
      .rod(metal, [-0.66, 0.72, -0.05], back, 0.007)
      .add(leather, new RoundedBoxGeometry(0.27, 0.075, 0.2, 2, 0.02), [-0.56, 0.768, 0])
      .add(shell, new BoxGeometry(0.24, 0.03, 0.18), [-0.56, 0.82, 0.004])
    bike.build(lean)

    // up out of the grass, in through one wheel and the frame, and away along the rail
    const growth = new Plant()
    creeper(
      growth,
      [
        V(-0.78, -0.12, 0.12),
        V(-0.6, 0.12, 0.04),
        V(-0.38, 0.32, -0.06),
        V(-0.2, 0.56, -0.1),
        V(-0.02, 0.78, -0.26),
        V(0.3, 0.86, -0.27),
        V(0.75, 0.83, -0.27),
        V(1.12, 0.6, -0.27),
      ],
      5,
      0.17,
    )
    creeper(
      growth,
      [
        V(0.72, -0.1, 0.1),
        V(0.56, 0.16, 0.05),
        V(0.36, 0.3, -0.05),
        V(0.34, 0.52, -0.1),
        V(0.52, 0.5, -0.22),
        V(0.8, 0.46, -0.27),
      ],
      17,
      0.17,
    )
    creeper(
      growth,
      [
        V(-1.15, -0.2, -0.26),
        V(-1.12, 0.3, -0.27),
        V(-1.16, 0.86, -0.28),
        V(-0.8, 0.9, -0.26),
        V(-0.55, 0.74, -0.24),
      ],
      29,
      0.18,
    )
    bicycle.add(left, grown(growth, green, spot))
  }

  /* ---------- stumps, a bat against them, and the ball ---------- */
  const cricket = new Group()
  {
    const spot = setDown(cricket, STOPS.cricket, -1.3, 0.6)
    spot.scale.setScalar(1.2)
    const set = assembly()
    for (const [x, tip] of [
      [-0.11, -0.012],
      [0, 0],
      [0.11, 0.02],
    ])
      set.rod(willow, [x, -0.15, 0], [x + tip, 0.71, 0], 0.019, 9)
    for (const x of [-0.06, 0.062])
      set.add(willow, new CylinderGeometry(0.012, 0.012, 0.115, 6).rotateZ(Math.PI / 2), [
        x,
        0.725,
        0,
      ])
    set.build(spot)
    const bat = new Group()
    bat.position.set(0.3, 0.02, 0.17)
    bat.rotation.set(-0.27, 0.35, 0.34, 'YXZ')
    assembly()
      .add(willow, new RoundedBoxGeometry(0.108, 0.56, 0.05, 3, 0.02), [0, 0.28, 0])
      .add(willow, new CylinderGeometry(0.018, 0.05, 0.1, 8), [0, 0.59, 0])
      .add(leather, new CylinderGeometry(0.018, 0.018, 0.27, 8), [0, 0.75, 0])
      .build(bat)
    spot.add(bat)
    assembly()
      .add(ball, new SphereGeometry(0.045, 14, 10), [-0.34, 0.045, 0.3])
      .add(shell, new TorusGeometry(0.0445, 0.003, 4, 20), [-0.34, 0.045, 0.3], [0.5, 0.6, 0])
      .build(spot)
  }

  /* ---------- the first computer, let into a wayside shrine ---------- */
  const computer = new Group()
  const lines: Mesh[] = []
  {
    const shrine = new Group()
    const spot = setDown(shrine, STOPS.computer, -1.25)
    const blocks = new Masonry()
    blocks.block([1.16, 0.62, 0.96], [0, -0.06, 0], { wear: 0.05, shade: 0.88 })
    blocks.block([0.94, 0.2, 0.8], [0, 0.34, 0], { wear: 0.035 })
    blocks.block([1.06, 0.12, 0.92], [0, 0.5, 0.01], { wear: 0.03, shade: 1.06 })
    // the niche: a sill, two posts and what they carry, going up in steps
    blocks.block([0.72, 0.09, 0.42], [0, 0.605, -0.15], { wear: 0.012 })
    for (const x of [-0.3, 0.3]) {
      blocks.block([0.13, 0.42, 0.34], [x, 0.855, -0.16], { wear: 0.014 })
      blocks.block([0.17, 0.05, 0.38], [x, 0.675, -0.155], { wear: 0.01, shade: 1.08 })
      blocks.block([0.17, 0.05, 0.38], [x, 1.045, -0.155], { wear: 0.01, shade: 1.08 })
    }
    blocks.block([0.5, 0.46, 0.14], [0, 0.86, -0.3], { wear: 0.02, shade: 0.8 })
    blocks.block([0.84, 0.11, 0.48], [0, 1.12, -0.15], { wear: 0.025, shade: 1.05 })
    blocks.block([0.64, 0.1, 0.38], [0, 1.225, -0.16], { wear: 0.02 })
    blocks.block([0.44, 0.1, 0.3], [0, 1.325, -0.16], { wear: 0.02 })
    blocks.block([0.24, 0.11, 0.2], [0, 1.425, -0.16], { wear: 0.02, shade: 1.06 })
    // its keys, cut in stone like the rest of it
    blocks.block([0.7, 0.05, 0.27], [0, 0.578, 0.28], { turn: [0.1, 0, 0], wear: 0.012 })
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 9; i++)
        if (row < 2 || i < 2 || i > 6)
          blocks.block(
            [0.056, 0.026, 0.056],
            [(i - 4) * 0.068, 0.612 - row * 0.0066, 0.212 + row * 0.068],
            { turn: [0.1, 0, 0], wear: 0.006, shade: 1.16 },
          )
    blocks.block([0.31, 0.026, 0.056], [0, 0.5988, 0.348], {
      turn: [0.1, 0, 0],
      wear: 0.006,
      shade: 1.16,
    })
    const built = new Mesh(blocks.build(), stone)
    built.castShadow = built.receiveShadow = true
    spot.add(built)

    const face = new Group()
    face.position.set(0, 0.86, -0.2)
    face.scale.setScalar(1.36)
    spot.add(face)
    const glass = new Mesh(new BoxGeometry(0.345, 0.265, 0.01), screen)
    face.add(glass)
    LINES.forEach((wide, i) => {
      const line = new Mesh(new BoxGeometry(0.27 * wide, 0.016, 0.004), text)
      line.geometry.translate(0.135 * wide, 0, 0) // written from the left
      line.position.set(-0.135 + (i === 1 || i === 3 ? 0.03 : 0), 0.09 - i * 0.043, 0.007)
      face.add(line)
      lines.push(line)
    })
    const cursor = new Mesh(new BoxGeometry(0.014, 0.02, 0.004), text)
    cursor.position.set(-0.128, 0.09 - LINES.length * 0.043, 0.007)
    face.add(cursor)
    lines.push(cursor)

    const growth = new Plant()
    creeper(
      growth,
      [
        V(0.5, -0.3, -0.36),
        V(0.5, 0.3, -0.42),
        V(0.42, 0.62, -0.34),
        V(0.39, 1.0, -0.2),
        V(0.42, 1.2, 0.02),
        V(0.22, 1.29, 0.05),
        V(0.05, 1.4, -0.03),
      ],
      3,
      0.13,
    )
    creeper(
      growth,
      [
        V(0.05, 1.4, -0.03),
        V(-0.2, 1.3, 0.05),
        V(-0.36, 1.19, 0.1),
        V(-0.4, 1.0, 0.1),
        V(-0.42, 0.82, 0.09),
      ],
      11,
      0.12,
    )
    creeper(
      growth,
      [
        V(-0.62, -0.25, 0.3),
        V(-0.56, 0.2, 0.44),
        V(-0.5, 0.46, 0.5),
        V(-0.46, 0.6, 0.2),
        V(-0.39, 0.74, 0.03),
      ],
      23,
      0.13,
    )
    for (const [x, z, r] of [
      [0.68, 0.34, 0.5],
      [-0.7, -0.2, 0.62],
    ])
      for (let i = 0; i < 6; i++)
        growth.frond(V(x, -0.12, z), i * 1.05 + x, r, 0.42, 0.5, 0.15, 4, '#4a7a2f', 'fern')
    computer.add(shrine, grown(growth, green, spot))
  }

  group.add(bicycle, cricket, computer)
  const off = new Color(),
    on = new Color(),
    ink = new Color()

  return {
    group,
    update(s: number, far: number, time: number) {
      bicycle.visible = inView(STOPS.bicycle, s, far)
      cricket.visible = inView(STOPS.cricket, s, far)
      computer.visible = inView(STOPS.computer, s, far)
      if (!computer.visible) return
      const near = STOPS.computer.s - s
      const awake = smooth(8.5, 6.5, near)
      screen.color.lerpColors(off, on, awake)
      text.color.lerpColors(screen.color, ink, awake)
      const written = clamp01((7 - near) / 5) * LINES.length
      lines.forEach((line, i) => {
        const cursor = i === LINES.length
        const much = cursor ? Number(Math.sin(time * 5) > 0) : clamp01(written - i)
        line.scale.x = Math.max(0.001, much)
        line.visible = much > 0.001 && awake > 0
      })
    },
    paint(p: Palette) {
      timber.color.set(p.timber)
      frame.color.set(p.banner)
      metal.color.set(p.rock)
      rubber.color.set(p.boots)
      leather.color.set(p.pack)
      willow.color.set(p.willow)
      ball.color.set(p.ball)
      shell.color.set(p.shell)
      stone.color.set(p.stone)
      moss.value.set(p.moss)
      off.set(p.screen)
      on.set(p.screen).lerp(ink.set(p.glow), 0.12)
      ink.set(p.glow)
    },
  }
}

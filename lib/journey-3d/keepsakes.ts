/* What he grew up with, left beside the first stretch of road: the bicycle he rode to school, a
   cricket set, and the first computer, whose screen wakes and fills with lines as he comes near.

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
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { assembly } from './assembly'
import type { Palette } from './palette'
import { clamp01, roadPoint, smooth } from './path'
import { grained, worn } from './shader'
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

const LINES = [0.5, 0.78, 0.34, 0.66, 0.46]

export function createKeepsakes() {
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
    text = new MeshBasicMaterial({ side: DoubleSide })
  grained(timber, { size: 0.55 })
  grained(willow, { size: 0.5, strength: 0.4 })
  worn(leather)
  worn(frame, 0.22)
  worn(shell, 0.16)

  /* ---------- the bicycle, against a bit of fence ---------- */
  const bicycle = new Group()
  {
    const spot = setDown(bicycle, STOPS.bicycle, 0, 1)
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

  /* ---------- the first computer, on a crate ---------- */
  const computer = new Group()
  const lines: Mesh[] = []
  {
    const spot = setDown(computer, STOPS.computer, -1.25)
    const crate = assembly().add(timber, new BoxGeometry(0.78, 0.8, 0.56), [0, 0.14, 0])
    for (const y of [0.12, 0.31, 0.5])
      for (const z of [-0.29, 0.29])
        crate.add(timber, new BoxGeometry(0.86, 0.155, 0.03), [0, y, z])
    for (const x of [-0.4, 0.4])
      for (const y of [0.12, 0.31, 0.5])
        crate.add(timber, new BoxGeometry(0.03, 0.155, 0.6), [x, y, 0])
    crate.build(spot)

    const desk = new Group()
    desk.position.y = 0.58
    spot.add(desk)
    const set = assembly()
      .add(shell, new RoundedBoxGeometry(0.5, 0.12, 0.42, 3, 0.015), [0, 0.06, -0.05])
      .add(rubber, new BoxGeometry(0.17, 0.018, 0.01), [0.13, 0.075, 0.162])
      .add(metal, new BoxGeometry(0.05, 0.02, 0.01), [-0.17, 0.06, 0.162])
      .add(shell, new CylinderGeometry(0.1, 0.12, 0.04, 14), [0, 0.14, -0.06])
      // the tube: a deep box behind, a wide face in front
      .add(shell, new RoundedBoxGeometry(0.34, 0.29, 0.3, 3, 0.04), [0, 0.33, -0.17])
      .add(shell, new RoundedBoxGeometry(0.45, 0.38, 0.16, 3, 0.025), [0, 0.345, 0.0])
      .add(rubber, new BoxGeometry(0.36, 0.285, 0.01), [0, 0.36, 0.077])
      // the keyboard, pulled out in front of it
      .add(shell, new BoxGeometry(0.44, 0.024, 0.15), [0, 0.016, 0.21], [0.08, 0, 0])
    for (let row = 0; row < 3; row++)
      set.add(
        rubber,
        new BoxGeometry(0.39, 0.01, 0.028),
        [0, 0.032, 0.17 + row * 0.04],
        [0.08, 0, 0],
      )
    set.build(desk)
    const glass = new Mesh(new BoxGeometry(0.33, 0.255, 0.01), screen)
    glass.position.set(0, 0.36, 0.081)
    desk.add(glass)
    LINES.forEach((wide, i) => {
      const line = new Mesh(new BoxGeometry(0.27 * wide, 0.016, 0.004), text)
      line.geometry.translate(0.135 * wide, 0, 0) // written from the left
      line.position.set(-0.135 + (i === 1 || i === 3 ? 0.03 : 0), 0.45 - i * 0.043, 0.088)
      desk.add(line)
      lines.push(line)
    })
    const cursor = new Mesh(new BoxGeometry(0.014, 0.02, 0.004), text)
    cursor.position.set(-0.128, 0.45 - LINES.length * 0.043, 0.088)
    desk.add(cursor)
    lines.push(cursor)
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
      off.set(p.screen)
      on.set(p.screen).lerp(ink.set(p.glow), 0.12)
      ink.set(p.glow)
    },
  }
}

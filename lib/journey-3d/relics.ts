/* The relics: a small brass sun hung in the air beside the road at every milestone, picked
   up as the traveller walks past, or before that if the reader touches it. It turns, and glows as he
   comes near; taken, it goes in a burst of sparks.
   What has been taken is remembered for as long as the page is open. */

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  MeshLambertMaterial,
  NormalBlending,
  OctahedronGeometry,
  Points,
  PointsMaterial,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from 'three'
import { marks } from '@/lib/journey-scale'
import { assembly } from './assembly'
import type { Palette } from './palette'
import { rnd, roadAt, roadPoint, smooth } from './path'
import { gilded } from './shader'
import { softDisc } from './water'

const REACH = 9, // metres ahead of him, or behind, at which one can be taken
  SEEN = 26, // and at which it is drawn
  HIGH = 1.45, // how high it hangs
  SIDE = 1.05, // how far from the middle of the road, toward the lens
  SPARKS = 22,
  BURST = 0.9 // seconds

export function createRelics(onTake?: (found: number, name: string) => void) {
  const group = new Group()
  const brass = new MeshLambertMaterial()
  gilded(brass, { size: 6, goes: true })
  const shine = new SpriteMaterial({ map: softDisc(), transparent: true, depthWrite: false })

  const sun = assembly()
    .add(brass, new TorusGeometry(0.13, 0.024, 8, 28))
    .add(brass, new OctahedronGeometry(0.075))
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      out = i % 2 ? 0.2 : 0.235
    sun.rod(
      brass,
      [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0],
      [Math.cos(a) * out, Math.sin(a) * out, 0],
      0.014,
    )
  }
  const model = sun.build()
  model.scale.setScalar(1.45)

  const relics = marks.map((mark) => {
    // well along the stretch he walks while its board is down, so that it is ahead of him first
    const s = roadAt(mark.at + (mark.out - mark.at) * 0.7)
    const at = roadPoint(s, SIDE)
    at.y += HIGH
    const root = new Group(),
      body = model.clone(),
      halo = new Sprite(shine)
    root.position.copy(at)
    root.add(body, halo)
    group.add(root)
    return { s, at, root, body, halo, name: mark.name, taken: false }
  })

  /* One burst between them: nobody takes two at once. */
  const spark = new PointsMaterial({
    size: 0.09,
    map: softDisc(),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const flying = new BufferAttribute(new Float32Array(SPARKS * 3), 3)
  const burst = new Points(new BufferGeometry().setAttribute('position', flying), spark)
  burst.frustumCulled = false
  burst.renderOrder = 6
  burst.visible = false
  group.add(burst)
  const ways = Array.from({ length: SPARKS }, (_, i) => {
    const turn = rnd(i * 1.7) * Math.PI * 2,
      rise = rnd(i * 3.1) * 2 - 0.7
    return new Vector3(Math.cos(turn), rise, Math.sin(turn)).multiplyScalar(0.5 + rnd(i * 5.3))
  })
  let since = BURST

  /* One or more at once: only the last of them bursts, and is told of. */
  const take = (...which: number[]) => {
    const fresh = which.filter((i) => !relics[i].taken)
    if (!fresh.length) return
    for (const i of fresh) relics[i].taken = true
    const last = relics[fresh[fresh.length - 1]]
    burst.position.copy(last.at)
    since = 0
    onTake?.(relics.filter((one) => one.taken).length, last.name)
  }

  return {
    group,
    at: relics.map((one) => one.at),
    /* Those that can be taken from `s`. */
    within: (s: number) =>
      relics.flatMap((one, i) => (!one.taken && Math.abs(one.s - s) < REACH ? [i] : [])),
    take,
    update(s: number, time: number, dt: number) {
      // his once it is behind him, whether he walked there or the mist carried him
      take(...relics.flatMap((one, i) => (one.s <= s ? [i] : [])))
      relics.forEach(({ s: place, at, root, body, halo, taken }, i) => {
        const away = Math.abs(place - s)
        root.visible = !taken && away < SEEN
        if (!root.visible) return
        const near = smooth(REACH, 3, away)
        // grown out of nothing far off, rather than switched on
        root.scale.setScalar(smooth(SEEN, SEEN - 8, away) || 0.001)
        root.position.y = at.y + Math.sin(time * 1.6 + i) * 0.05
        body.rotation.y = time * (0.7 + near * 0.9) + i
        halo.scale.setScalar(0.55 + near * (0.45 + 0.08 * Math.sin(time * 4)))
      })
      since += dt
      burst.visible = since < BURST
      if (!burst.visible) return
      const u = since / BURST,
        out = 1 - (1 - u) * (1 - u)
      ways.forEach((way, i) =>
        flying.setXYZ(i, way.x * out, way.y * out - u * u * 0.6, way.z * out),
      )
      flying.needsUpdate = true
      spark.opacity = 1 - u * u
    },
    paint(p: Palette, isDark: boolean) {
      brass.color.set(p.gold)
      brass.emissive.set(isDark ? p.glow : '#e08a12').multiplyScalar(isDark ? 0.5 : 0.62)
      shine.color.set(isDark ? p.glow : '#ffb52e')
      shine.opacity = isDark ? 0.6 : 0.55
      shine.blending = isDark ? AdditiveBlending : NormalBlending
      spark.color.set(p.glow)
    },
  }
}

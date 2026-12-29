/* The agents he works with now: small guardians carved from the palace's own stone, trimmed in
   brass. The cleaning robot (robot.ts) was a cask on wheels that he made with his hands; these have
   no wheels and no joints. Asleep they are idols standing in the grass. Awake they float, hands and
   all, and what moves them cannot be seen.

   Each has a part in the work, and wears it on its head: the planner a halo that turns as it
   thinks, the builder the steps of a tower, and the watcher ears and a single great eye. */

import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  MeshLambertMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  type Material,
} from 'three'
import { assembly } from './assembly'
import type { Palette } from './palette'
import { mix, rnd } from './path'
import { gilded, grained, worn } from './shader'

export const AGENTS = ['planner', 'builder', 'watcher'] as const
export type AgentName = (typeof AGENTS)[number]

export function agentMaterials() {
  const stone = new MeshLambertMaterial(),
    slate = new MeshLambertMaterial(),
    metal = new MeshLambertMaterial(),
    moss = new MeshLambertMaterial({ flatShading: true }),
    sash: Record<AgentName, MeshLambertMaterial> = {
      planner: new MeshLambertMaterial(),
      builder: new MeshLambertMaterial(),
      watcher: new MeshLambertMaterial(),
    }
  // stone that goes along with what is carved from it: mossy() is for stone that stays put
  grained(stone, { of: 'wall', size: 0.8, strength: 0.7 })
  gilded(metal, { size: 0.9, goes: true })
  worn(moss, 0.7)
  for (const one of Object.values(sash)) worn(one, 0.35)
  return {
    stone,
    slate,
    metal,
    moss,
    sash,
    paint(p: Palette) {
      stone.color.set(p.stone).lerp(new Color(p.uniform), 0.12)
      slate.color.set(p.screen).lerp(new Color(p.banner), 0.12)
      metal.color.set(p.gold)
      moss.color.set(p.moss).multiplyScalar(1.25)
      sash.planner.color.set(p.warm)
      sash.builder.color.set(p.banner)
      sash.watcher.color.set(p.gold).lerp(new Color(p.moss), 0.55)
    },
  }
}

const SIDES = 22
/* Half the head's depth, height and width, and how high its middle is over the neck. */
const HEAD = { x: 0.215, y: 0.172, z: 0.262, up: 0.155 }
const RAYS = 8

/* A piece of the head's own surface, `out` times as large, `wide` and `tall` about the face. */
function mask(out: number, wide: number, tall: number) {
  const g = new SphereGeometry(1, 20, 12, Math.PI - wide, wide * 2, Math.PI / 2 - tall, tall * 2)
  return g.scale(HEAD.x * out, HEAD.y * out, HEAD.z * out)
}

/* One of them standing at the origin, facing +x. The parts that move are handed back to be moved;
   `turns` is how far its crest goes round before it looks the same again, or 0 if it does not. */
export function agentBody(
  name: AgentName,
  { stone, slate, metal, moss, sash }: ReturnType<typeof agentMaterials>,
  lamp: Material,
) {
  const root = new Group(),
    float = new Group(),
    head = new Group(),
    crest = new Group()
  root.add(float)

  /* the body: a drop of stone on a narrow foot, broad at the shoulder */
  const profile = [
    [0, 0],
    [0.05, 0],
    [0.056, 0.018],
    [0.07, 0.06],
    [0.108, 0.14],
    [0.152, 0.22],
    [0.178, 0.29],
    [0.172, 0.342],
    [0.12, 0.372],
    [0, 0.38],
  ].map(([r, y]) => new Vector2(r, y))
  const body = assembly()
    .add(stone, new LatheGeometry(profile, SIDES))
    .add(sash[name], new CylinderGeometry(0.184, 0.164, 0.066, SIDES, 1, true), [0, 0.268, 0])
    .add(metal, new TorusGeometry(0.183, 0.009, 6, SIDES).rotateX(Math.PI / 2), [0, 0.303, 0])
    .add(metal, new TorusGeometry(0.162, 0.009, 6, SIDES).rotateX(Math.PI / 2), [0, 0.232, 0])
    .add(metal, new CylinderGeometry(0.07, 0.09, 0.05, 14), [0, 0.39, 0])
    .add(metal, new TorusGeometry(0.062, 0.009, 6, SIDES).rotateX(Math.PI / 2), [0, 0.03, 0])
    // the light it works by, set in its chest
    .add(metal, new CylinderGeometry(0.05, 0.05, 0.03, 16).rotateZ(Math.PI / 2), [0.176, 0.27, 0])
    .add(lamp, new SphereGeometry(0.034, 12, 8).scale(0.5, 1, 1), [0.193, 0.27, 0])
  for (let i = 0; i < 5; i++) {
    const a = mix(1.9, 4.4, rnd(i * 4.7 + name.length)),
      s = mix(0.02, 0.034, rnd(i * 7.9))
    body.add(moss, new IcosahedronGeometry(s, 1).scale(1.3, 0.5, 1.3), [
      Math.cos(a) * 0.135,
      0.362,
      Math.sin(a) * 0.135,
    ])
  }
  body.build(float, false)

  /* the head: a smooth boulder with a dark face let into it */
  head.position.y = 0.41
  float.add(head)
  const face = assembly()
    .add(stone, new SphereGeometry(1, SIDES, 14).scale(HEAD.x, HEAD.y, HEAD.z), [0, HEAD.up, 0])
    .add(metal, mask(1.03, 1.06, 0.74), [0, HEAD.up, 0])
    .add(slate, mask(1.06, 0.98, 0.64), [0, HEAD.up, 0])
    .add(moss, new IcosahedronGeometry(0.045, 1).scale(1.4, 0.4, 1.2), [
      -0.1,
      HEAD.up + 0.142,
      0.06,
    ])
  const front = HEAD.x * 1.06
  if (name === 'watcher')
    face
      .add(metal, new TorusGeometry(0.094, 0.011, 6, 24).rotateY(Math.PI / 2), [front, HEAD.up, 0])
      .add(lamp, new TorusGeometry(0.066, 0.013, 6, 24).rotateY(Math.PI / 2), [front, HEAD.up, 0])
      .add(lamp, new SphereGeometry(0.031, 12, 8).scale(0.5, 1, 1), [front, HEAD.up, 0])
  else
    for (const z of [-0.09, 0.09])
      face.add(lamp, new SphereGeometry(0.037, 12, 8).scale(0.4, 1.35, 1), [
        front * 0.95,
        HEAD.up,
        z,
      ])
  face.build(head, false)

  head.add(crest)
  const worked = assembly()
  if (name === 'planner') {
    crest.position.set(-0.1, HEAD.up + 0.02, 0)
    worked.add(metal, new TorusGeometry(0.3, 0.015, 6, 36).rotateY(Math.PI / 2))
    for (let i = 0; i < RAYS; i++)
      worked.add(
        metal,
        new ConeGeometry(0.026, i % 2 ? 0.06 : 0.1, 4).translate(0, i % 2 ? 0.34 : 0.36, 0),
        [0, 0, 0],
        [(i / RAYS) * Math.PI * 2, 0, 0],
      )
  }
  if (name === 'builder') {
    crest.position.y = HEAD.up + HEAD.y - 0.012
    ;[0.25, 0.18, 0.115].forEach((wide, i) =>
      worked
        .add(stone, new BoxGeometry(wide, 0.05, wide), [0, 0.03 + i * 0.064, 0])
        .add(metal, new BoxGeometry(wide * 1.08, 0.014, wide * 1.08), [0, 0.062 + i * 0.064, 0]),
    )
    worked.add(metal, new ConeGeometry(0.032, 0.1, 8), [0, 0.245, 0])
  }
  if (name === 'watcher') {
    crest.position.set(-0.02, HEAD.up + 0.08, 0)
    for (const side of [-1, 1])
      worked
        .add(
          stone,
          new ConeGeometry(0.07, 0.27, 4).scale(0.6, 1, 1),
          [-0.03, 0.13, side * 0.175],
          [side * 0.42, 0, 0.22],
        )
        .add(
          sash.watcher,
          new ConeGeometry(0.042, 0.18, 4).scale(0.6, 1, 1),
          [0, 0.122, side * 0.172],
          [side * 0.42, 0, 0.22],
        )
  }
  worked.build(crest, false)

  /* hands of stone, with nothing between them and it */
  const hands = [-1, 1].map((side) => {
    const hand = new Group()
    float.add(hand)
    assembly()
      .add(stone, new SphereGeometry(0.062, 12, 9).scale(1.15, 0.85, 0.75))
      .add(stone, new SphereGeometry(0.026, 8, 6).scale(1.4, 1, 1), [0.035, 0.03, side * -0.035])
      .add(metal, new TorusGeometry(0.043, 0.012, 6, 16).rotateY(Math.PI / 2), [-0.045, 0, 0])
      .build(hand, false)
    return { hand, side }
  })

  const turns = { planner: (Math.PI * 4) / RAYS, builder: Math.PI / 2, watcher: 0 }[name]
  return { name, root, float, head, crest, hands, turns }
}

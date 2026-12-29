/* Ground, jungle and rocks. Static geometry — only the wind moves, and that runs on the GPU. */

import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  Frustum,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  type PerspectiveCamera,
  Quaternion,
  Vector3,
  type WebGLRenderer,
} from 'three'
import type { Palette } from './palette'
import { sightLines } from './camera'
import { SIDES, createFaraway } from './faraway'
import { broadleaf, canopyTree, fern, grass, palm, shrub, type Green } from './foliage'
import { createGround } from './ground'
import { mossy } from './shader'
import { createStand, type Planted, type View } from './stands'
import { taken } from './stops'
import {
  CASTLE,
  FIRST_END,
  GATE,
  HILL,
  ROAD_END,
  X_START,
  clamp01,
  fromRavine,
  groundY,
  mix,
  paced,
  pathZ,
  rnd,
  sAt,
  smooth,
  xAt,
} from './path'

/* How the jungle changes along the way: share of candidates kept, for the big trees, the palms
   and the undergrowth, and how far back the big trees stand. Read between rows by distance. */
const WILDS = [
  //  s, canopy, palms, floor, clear
  [-40, 1, 0.5, 1, 4.6],
  [16, 1, 0.6, 1, 4.6],
  [30, 0.9, 0.7, 1, 6.5],
  [42, 0.6, 0.9, 1, 8],
  [52, 0.18, 0.8, 0.9, 12],
  [66, 0.22, 0.8, 0.9, 11],
  [74, 0.9, 0.7, 1, 6],
  [92, 0.8, 0.5, 1, 6.5],
  [103, 0.3, 0.3, 0.8, 9],
  [110, 0.04, 0.15, 0.62, 12],
  [120, 0.1, 0.2, 0.7, 12],
  [130, 0.75, 0.6, 0.9, 8],
  [148, 0.5, 0.5, 0.85, 8],
  [172, 0.3, 0.35, 0.8, 8.5],
  [198, 0.24, 0.3, 0.7, 10],
  [290, 0.4, 0.3, 0.7, 16],
].map(([s, ...rest]) => [paced(s), ...rest])
function wildsAt(s: number) {
  let i = 1
  while (i < WILDS.length - 1 && s > WILDS[i][0]) i++
  const a = WILDS[i - 1],
    b = WILDS[i],
    t = clamp01((s - a[0]) / (b[0] - a[0]))
  const [, canopy, palms, floor, clear] = a.map((v, k) => mix(v, b[k], t))
  return { canopy, palms, floor, clear }
}

type Kind = {
  grow: ((seed: number, heavy: boolean) => BufferGeometry)[]
  count: number
  layer: 'canopy' | 'palms' | 'floor'
  verge: number // nearest it comes to the middle of the road; the canopy asks WILDS
  spread: number // and how far out it reaches
  hug: number // above 1, crowds toward the road where it will be seen
  drifts?: boolean // grows in patches, thinning out at their edges, not evenly all over
  size: [number, number]
  crown: [number, number] // height and radius of the part that could block a view
  whole: [number, number] // and of all of it
  last: number // metres off at which it is no longer drawn; the trees go on as flat pictures
  shadow: boolean
}
const many = (n: number, make: (seed: number) => BufferGeometry) =>
  Array.from({ length: n }, () => make)

const KINDS: Kind[] = [
  {
    grow: [11, 13.5, 16].map((h) => (seed, heavy) => canopyTree(seed, h, heavy ? 17 : 12)),
    count: 900,
    layer: 'canopy',
    verge: 0,
    spread: 60,
    hug: 1.3,
    size: [0.75, 1.15],
    crown: [13, 5.4],
    whole: [19, 6.6],
    last: 999,
    shadow: true,
  },
  {
    grow: [5, 7, 9].map((h) => (seed) => palm(seed, h)),
    count: 520,
    layer: 'palms',
    verge: 3.4,
    spread: 42,
    hug: 1.6,
    size: [0.8, 1.2],
    crown: [7, 3],
    whole: [11, 5],
    last: 999,
    shadow: true,
  },
  {
    grow: many(3, broadleaf),
    count: 1020,
    layer: 'floor',
    verge: 2.3,
    spread: 26,
    hug: 1.8,
    size: [0.6, 1.25],
    crown: [1, 1.5],
    whole: [2.2, 2.2],
    last: 62,
    shadow: true,
  },
  {
    grow: many(3, shrub),
    count: 620,
    layer: 'floor',
    verge: 2.7,
    spread: 34,
    hug: 1.5,
    size: [0.7, 1.7],
    crown: [1.1, 1.1],
    whole: [1.6, 1.4],
    last: 78,
    shadow: true,
  },
  {
    grow: many(3, fern),
    count: 1950,
    layer: 'floor',
    verge: 1.35,
    spread: 24,
    hug: 2,
    size: [0.7, 1.6],
    crown: [0.4, 0.8],
    whole: [0.9, 1.1],
    last: 40,
    shadow: false,
  },
  {
    grow: many(2, grass),
    count: 21000,
    layer: 'floor',
    verge: 0.95,
    spread: 22,
    hug: 1.9,
    drifts: true,
    size: [0.45, 1.35],
    crown: [0.4, 0.4],
    whole: [0.8, 0.8],
    last: 30,
    shadow: false,
  },
]

/* Weathered stone: round once, split and worn since. */
export function boulder() {
  const g = new IcosahedronGeometry(1, 2)
  const p = g.attributes.position
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const bulge =
      0.16 * Math.sin(v.x * 2.7 + 1) * Math.sin(v.y * 3.1 + 2) +
      0.1 * Math.sin(v.z * 5.3 + v.x * 3.7) +
      0.04 * Math.sin(v.y * 11 + v.z * 9)
    v.multiplyScalar(1 + bulge)
    // flats, where pieces have come away
    for (const [x, y, z, d] of SPLITS) {
      const over = v.x * x + v.y * y + v.z * z - d
      if (over > 0) v.set(v.x - x * over * 0.85, v.y - y * over * 0.85, v.z - z * over * 0.85)
    }
    p.setXYZ(i, v.x, v.y, v.z)
  }
  // the faces share corners in place only: weld the normals by hand
  g.computeVertexNormals()
  const n = g.attributes.normal,
    sums = new Map<string, Vector3>()
  const key = (i: number) =>
    `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`
  for (let i = 0; i < p.count; i++) {
    const sum = sums.get(key(i)) ?? new Vector3()
    sums.set(key(i), sum.add(v.fromBufferAttribute(n, i)))
  }
  for (let i = 0; i < p.count; i++) {
    v.copy(sums.get(key(i))!).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}
const SPLITS = [
  [0.8, 0.6, 0, 0.72],
  [-0.48, 0.64, 0.6, 0.78],
  [0, 0.28, -0.96, 0.74],
  [-0.9, -0.1, -0.42, 0.8],
]

/* 0..1, how thickly the grass stands at a place. */
const meadow = (x: number, z: number) =>
  smooth(
    -1,
    0.65,
    Math.sin(x * 0.42 + 1.3 * Math.sin(z * 0.31)) * Math.sin(z * 0.55 + x * 0.17 + 2) +
      0.5 * Math.sin(x * 1.1 + z * 0.8),
  )

/* Whether something `radius` across would stand in the palace, or in front of its gate. */
function within(x: number, z: number, radius: number) {
  const beside = Math.abs(z - CASTLE.z) - radius,
    on = x - CASTLE.x
  if (on < -GATE - 16 - radius || on > 28 + radius) return false
  if (on < -GATE - 3) return beside < (radius > 2.5 ? 26 : 9) // the way up to it
  return beside < (on > -20 && on < 16 ? 45 : 35)
}

const STRETCH = 48 // metres of rocks per batch, so what is out of frame is never drawn
const EYE_BACK = 40 // about how far off a tree is when its picture gives way to the tree itself

export async function createLandscape(
  renderer: WebGLRenderer,
  green: Green,
  heavy: boolean,
  breathe: () => Promise<unknown> | void,
) {
  const group = new Group()

  const lines = heavy ? sightLines(0) : [...sightLines(0), ...sightLines(1)]
  const near = new Vector3(),
    ray = new Vector3()
  /* Would this plant stand in the lens, in front of the traveller, or in front of the castle? */
  const blocked = (at: Vector3, height: number, radius: number) =>
    lines.some(({ from, to, thin }) => {
      if (at.x < Math.min(from.x, to.x) - 9 || at.x > Math.max(from.x, to.x) + 9) return false
      if (Math.hypot(at.x - from.x, at.z - from.z) < 2 + radius * 0.35 && height < 4) return true
      ray.subVectors(to, from)
      near.set(at.x, at.y + height, at.z).sub(from)
      const t = clamp01(near.dot(ray) / ray.lengthSq())
      if (near.addScaledVector(ray, -t).length() < radius + 0.5) return true
      // the trunk below the crown
      const flat = clamp01(
        ((at.x - from.x) * ray.x + (at.z - from.z) * ray.z) / (ray.x * ray.x + ray.z * ray.z),
      )
      const across = Math.hypot(at.x - from.x - ray.x * flat, at.z - from.z - ray.z * flat)
      return across < thin && height > 3 && from.y + ray.y * flat < at.y + height
    })

  /* Planted in two goes. The first is the jungle as it was laid out, to where the road used to end;
     the second carries it on with seeds of its own, as thickly. In one go over the whole length,
     every tree would stand somewhere new each time the road was made longer. */
  const x0 = X_START + 4,
    x1 = xAt(FIRST_END) + 74,
    x2 = xAt(ROAD_END) + 74
  const PLOTS = [
    { from: x0, to: x1, share: 1, seed: 0 },
    { from: x1, to: x2, share: (x2 - x1) / (x1 - x0), seed: 200000 },
  ]
  /* And the palace's hill, which is all trees: round about it, close under the walls and beyond. */
  const HILLSIDE = heavy ? 520 : 260
  const q = new Quaternion(),
    at = new Vector3(),
    hue = new Color()
  const canopies: Planted[] = [] // whatever is big enough to shade the ground
  const sown: { kind: Kind; grown: BufferGeometry[]; lists: Planted[][] }[] = []
  for (const [k, kind] of KINDS.entries()) {
    const grown: BufferGeometry[] = []
    for (const [v, make] of kind.grow.entries()) {
      grown.push(make(v * 17 + k * 5 + 3, heavy))
      await breathe()
    }
    const lists: Planted[][] = grown.map(() => [])
    const tree = kind.layer !== 'floor'
    const sow = (n: number, i: number, x: number, set?: number) => {
      const wilds = wildsAt(sAt(x))
      if (set === undefined && rnd(i * 6.7 + 3) > wilds[kind.layer]) return
      const side = rnd(i * 3.7 + 2) > 0.5 ? 1 : -1
      const canopy = kind.layer === 'canopy'
      // set back on the far side at first, so mist can gather behind the opening words
      const verge = canopy
        ? Math.max(wilds.clear, side < 0 ? mix(7.5, 4, smooth(paced(8), paced(30), x)) : 0)
        : kind.verge
      const z =
        set ??
        pathZ(x) +
          side *
            (verge * mix(1, 1.3, rnd(i + 0.5)) +
              Math.pow(rnd(i * 2.17 + 11), kind.hug) * kind.spread)
      const lush = kind.drifts ? meadow(x, z) : 1
      if (rnd(i * 9.1 + 7) > lush) return
      if (fromRavine(x, z) < (canopy ? 10.5 : 8.2)) return
      // the higher the road climbs, the lower everything grows
      const thin = canopy ? mix(1, 0.62, smooth(paced(95), paced(185), x)) : 1
      const size = mix(...kind.size, rnd(i * 5.3 + 1)) * thin * mix(0.6, 1, lush)
      at.set(x, groundY(x, z), z)
      if (taken(x, z, Math.min(1.6, kind.crown[1] * size * 0.6))) return
      if (within(x, z, kind.whole[1] * size * 0.8)) return
      if (blocked(at, kind.crown[0] * size, kind.crown[1] * size)) return
      // a tree shows the lens one of the sides it was pictured from, as the lens comes up
      const bearing = Math.atan2(pathZ(x - EYE_BACK) - z, EYE_BACK)
      const yaw = tree
        ? bearing + (Math.floor(rnd(i * 4.4) * SIDES) * Math.PI * 2) / SIDES
        : rnd(i * 4.4) * Math.PI * 2
      const b = mix(0.78, 1.16, rnd(i * 8.7))
      const one = {
        at: at.clone(),
        yaw,
        size,
        hue: hue.setRGB(b * mix(0.88, 1.14, rnd(i * 2.9)), b, b * 0.94).clone(),
      }
      lists[n % grown.length].push(one)
      if (tree) canopies.push(one)
    }
    for (const { from, to, share, seed } of PLOTS) {
      const count = Math.round(kind.count * (heavy ? 1 : 0.36) * share)
      for (let n = 0; n < count; n++) {
        if (n % 64 === 0) await breathe()
        const i = n + k * 9000 + seed
        sow(n, i, mix(from, to, rnd(i * 1.31 + 5)))
      }
    }
    if (tree)
      for (let n = 0; n < HILLSIDE * (kind.layer === 'canopy' ? 0.8 : 0.2); n++) {
        const i = n + k * 9000 + 400000
        const a = rnd(i * 1.7) * Math.PI * 2,
          r = mix(38, 90, Math.pow(rnd(i * 2.9), 0.8))
        const x = CASTLE.x - Math.cos(a) * r * 0.9
        if (x > HILL[1]) sow(n, i, x, CASTLE.z + Math.sin(a) * r)
      }
    sown.push({ kind, grown, lists })
    await breathe()
  }

  const trees = sown.filter(({ kind }) => kind.layer !== 'floor').flatMap(({ grown }) => grown)
  const away = createFaraway(renderer, trees, { green, most: 1400, heavy })
  group.add(away.group)
  await breathe()
  const stands: ReturnType<typeof createStand>[] = []
  for (const { kind, grown, lists } of sown)
    for (const [v, plant] of grown.entries()) {
      await breathe()
      const which = trees.indexOf(plant)
      const stand = createStand({
        plant,
        green,
        list: lists[v],
        crown: kind.whole,
        last: kind.last,
        shadow: kind.shadow,
        flat:
          which < 0
            ? undefined
            : {
                away,
                picture: ({ at, yaw }) => {
                  const turns =
                    ((yaw - Math.atan2(pathZ(at.x - EYE_BACK) - at.z, EYE_BACK)) * SIDES) /
                    (Math.PI * 2)
                  return which * SIDES + (Math.round(turns) % SIDES)
                },
              },
      })
      group.add(stand.group)
      stands.push(stand)
    }
  await breathe()

  const ground = createGround(heavy, canopies)
  group.add(ground.mesh)
  await breathe()
  const rockMaterial = new MeshLambertMaterial()
  mossy(rockMaterial, ground.moss)

  const rockCount = heavy ? 310 : 140
  const last = xAt(FIRST_END) + 24,
    more = Math.round((rockCount * (xAt(ROAD_END) - xAt(FIRST_END))) / (last + 10))
  const heaps = new Map<number, Matrix4[]>()
  for (let i = 0; i < rockCount + more; i++) {
    const along = rnd(i * 7.7 + 0.3)
    const x = i < rockCount ? mix(-10, last, along) : mix(last, xAt(ROAD_END) + 24, along)
    const side = rnd(i * 6.1 + 4) > 0.5 ? 1 : -1
    // boulders on the high ground, pebbles in the woods, and none of them in the way
    const r = mix(
      0.05,
      mix(0.34, 0.58, smooth(paced(95), paced(150), x)),
      Math.pow(rnd(i * 8.3), 3),
    )
    const z = pathZ(x) + side * (0.85 + r * 2.2 + Math.pow(rnd(i * 2.9 + 8), 2) * 11)
    if (fromRavine(x, z) < 8 || taken(x, z, r + 0.9)) continue
    q.setFromAxisAngle(new Vector3(rnd(i), 1, rnd(i + 3)).normalize(), rnd(i * 3.3) * 6)
    const key = Math.floor(x / STRETCH)
    const heap = heaps.get(key) ?? []
    heaps.set(key, heap)
    heap.push(
      new Matrix4().compose(
        new Vector3(x, groundY(x, z) + r * 0.15, z),
        q,
        new Vector3(r * 1.3, r * 0.75, r),
      ),
    )
  }
  const heapsOf: InstancedMesh[] = []
  const rock = boulder()
  heaps.forEach((list) => {
    const rocks = new InstancedMesh(rock, rockMaterial, list.length)
    list.forEach((where, i) => rocks.setMatrixAt(i, where))
    rocks.computeBoundingSphere()
    rocks.castShadow = rocks.receiveShadow = true
    group.add(rocks)
    heapsOf.push(rocks)
  })

  /* Gone through again only once the lens has moved enough to matter. */
  const seen = { eye: new Vector3(1e9, 0, 0), ahead: new Vector3(), fov: 0, far: 0 }
  const lit = new Vector3(1e9, 0, 0)
  const thinned = { now: 1, goal: 1 }
  const ahead = new Vector3(),
    frustum = new Frustum(),
    whole = new Matrix4()
  return {
    group,
    /* Find what is in the picture, and what casts a shadow within `span` metres of `sun`. */
    update(
      camera: PerspectiveCamera,
      { near, far }: { near: number; far: number },
      sun: Vector3,
      span: number,
      rain: number,
    ) {
      const eye = camera.position
      ground.update(rain)
      heapsOf.forEach((one) => {
        const { center, radius } = one.boundingSphere!
        one.visible = center.distanceTo(eye) - radius < far
      })
      if (lit.distanceTo(sun) > 1) {
        lit.copy(sun)
        stands.forEach((one) => one.cast(sun, span + 1))
      }
      if (thinned.now !== thinned.goal) {
        // those now within reach have to be found before they can fade in
        if (thinned.now < thinned.goal) seen.eye.x = 1e9
        const short = thinned.goal - thinned.now
        thinned.now =
          Math.abs(short) < 0.004 ? thinned.goal : thinned.now + Math.sign(short) * 0.004
        stands.forEach((one) => one.thin(thinned.now))
      }
      camera.getWorldDirection(ahead)
      if (
        seen.eye.distanceTo(eye) < 0.35 &&
        seen.ahead.distanceTo(ahead) < 0.012 &&
        Math.abs(seen.fov - camera.fov) < 0.3 &&
        Math.abs(seen.far - far) < 0.5
      )
        return
      seen.eye.copy(eye)
      seen.ahead.copy(ahead)
      seen.fov = camera.fov
      seen.far = far
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        whole.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
      const view: View = { eye, frustum, near, far }
      away.clear()
      stands.forEach((one) => one.look(view))
      away.show()
    },
    /* Draw small plants only to this share of the usual distance, moving there a little at a time. */
    thin(share: number) {
      thinned.goal = share
    },
    /* The screen has changed shape. */
    again() {
      seen.eye.x = 1e9
    },
    paint(p: Palette) {
      ground.paint(p)
      green.tint.value.set(p.leaf)
      green.pale.value = p.pale
      rockMaterial.color.set(p.rock)
    },
    dispose() {
      away.dispose()
      ground.dispose()
    },
  }
}

/* Ground, jungle and rocks. Static geometry — only the wind moves, and that runs on the GPU. */

import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three'
import type { Palette } from './palette'
import { sightLines } from './camera'
import { broadleaf, canopyTree, fern, type foliage, grass, palm, shrub } from './foliage'
import { mossy } from './shader'
import { taken } from './stops'
import {
  FIRST_END,
  PATH_GLSL,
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

function buildGround(detail: number) {
  const x0 = X_START,
    x1 = xAt(ROAD_END) + 78,
    depth = 180
  const g = new PlaneGeometry(
    x1 - x0,
    depth,
    Math.round((x1 - x0) * detail),
    Math.round(depth * detail * 0.7),
  )
  g.rotateX(-Math.PI / 2)
  g.translate((x0 + x1) / 2, 0, 0)
  const p = g.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) {
    // pack rows toward the road, where the camera is close enough to see facets
    const u = p.getZ(i) / (depth / 2)
    const z = Math.sign(u) * Math.pow(Math.abs(u), 1.7) * (depth / 2)
    p.setZ(i, z)
    p.setY(i, groundY(p.getX(i), z))
  }
  g.computeVertexNormals()

  const trail = { value: new Color() },
    crag = { value: new Color() },
    moss = { value: new Color() }
  const material = new MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTrail = trail
    shader.uniforms.uCrag = crag
    shader.uniforms.uMoss = moss
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLand;\nvarying float vFlat;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLand = position.xz;\nvFlat = normal.y;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vLand;
        varying float vFlat;
        uniform vec3 uTrail;
        uniform vec3 uCrag;
        uniform vec3 uMoss;
        ${PATH_GLSL}
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float grain(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
            mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float rough = grain(vLand * 2.2) * 0.5 + grain(vLand * 9.0) * 0.25;
        float off = abs(vLand.y - roadZ(vLand.x)) + (rough - 0.37) * 0.7;
        float patches = grain(vLand * 0.4) * 0.65 + grain(vLand * 1.9) * 0.35;
        diffuseColor.rgb = mix(diffuseColor.rgb, uMoss, smoothstep(0.32, 0.7, patches));
        diffuseColor.rgb = mix(uTrail * (0.86 + 0.3 * grain(vLand * 5.0)), diffuseColor.rgb,
          smoothstep(0.5, 1.15, off));
        // steep ground sheds its cover and shows rock
        float bare = 1.0 - smoothstep(0.62, 0.86, vFlat + (grain(vLand * 0.9) - 0.5) * 0.16);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(uMoss, uCrag * (0.7 + 0.5 * grain(vLand * 3.0)), 0.35 + 0.65 * grain(vLand * 0.7)), bare);
        diffuseColor.rgb *= 0.95 + 0.1 * grain(vLand * 1.1);
        // close to, the green is blades and the rest is what has fallen on it. Both go as soon as
        // they are finer than the screen can show, or they would shimmer
        float fine = max(length(dFdx(vLand)), length(dFdy(vLand)));
        float close = 1.0 - smoothstep(0.012, 0.05, fine);
        float green = smoothstep(0.6, 1.3, off) * (1.0 - bare);
        float blades = grain(vec2(vLand.x * 34.0 + vLand.y * 9.0, vLand.y * 11.0)) * 0.6
          + grain(vec2(vLand.x * 13.0, vLand.y * 41.0 - vLand.x * 12.0)) * 0.4;
        diffuseColor.rgb *= 1.0 + close * mix(0.16, 0.62, green) * (blades - 0.5);
        float fallen = smoothstep(0.76, 0.84, grain(vLand * vec2(9.0, 14.0) + 7.0))
          * smoothstep(0.42, 0.62, grain(vLand * 0.8 + 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb,
          vec3(0.26, 0.15, 0.055) * (0.6 + 0.9 * grain(vLand * 5.0)) * max(diffuseColor.g * 5.0, 0.4),
          fallen * (1.0 - smoothstep(0.03, 0.1, fine)) * mix(0.7, 0.35, green));`,
      )
  }
  const mesh = new Mesh(g, material)
  mesh.receiveShadow = true
  return { mesh, trail, crag, moss }
}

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
  shadow: boolean
}
const many = (n: number, make: (seed: number) => BufferGeometry) =>
  Array.from({ length: n }, () => make)

const KINDS: Kind[] = [
  {
    grow: [11, 13.5, 16].map((h) => (seed, heavy) => canopyTree(seed, h, heavy ? 24 : 18)),
    count: 900,
    layer: 'canopy',
    verge: 0,
    spread: 60,
    hug: 1.3,
    size: [0.75, 1.15],
    crown: [13, 5.4],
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
    shadow: false,
  },
]

/* Weathered stone: round once, split and worn since. */
function boulder() {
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

const STRETCH = 48 // metres of jungle per batch, so what is out of frame is never drawn

export function createLandscape(green: ReturnType<typeof foliage>, heavy: boolean) {
  const group = new Group()
  const ground = buildGround(heavy ? 1.15 : 0.75)
  group.add(ground.mesh)

  const rockMaterial = new MeshLambertMaterial()
  mossy(rockMaterial, ground.moss)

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
  const up = new Vector3(0, 1, 0),
    q = new Quaternion(),
    at = new Vector3(),
    hue = new Color()
  const stands: InstancedMesh[] = []
  KINDS.forEach((kind, k) => {
    const geometries = kind.grow.map((make, v) => make(v * 17 + k * 5 + 3, heavy))
    const batches = new Map<string, { variant: number; list: Matrix4[]; hues: Color[] }>()
    const sow = (n: number, i: number, x: number) => {
      const wilds = wildsAt(sAt(x))
      if (rnd(i * 6.7 + 3) > wilds[kind.layer]) return
      const side = rnd(i * 3.7 + 2) > 0.5 ? 1 : -1
      const canopy = kind.layer === 'canopy'
      // set back on the far side at first, so mist can gather behind the opening words
      const verge = canopy
        ? Math.max(wilds.clear, side < 0 ? mix(7.5, 4, smooth(paced(8), paced(30), x)) : 0)
        : kind.verge
      const z =
        pathZ(x) +
        side *
          (verge * mix(1, 1.3, rnd(i + 0.5)) + Math.pow(rnd(i * 2.17 + 11), kind.hug) * kind.spread)
      const lush = kind.drifts ? meadow(x, z) : 1
      if (rnd(i * 9.1 + 7) > lush) return
      if (fromRavine(x, z) < (canopy ? 10.5 : 8.2)) return
      // the higher the road climbs, the lower everything grows
      const thin = canopy ? mix(1, 0.62, smooth(paced(95), paced(185), x)) : 1
      const size = mix(...kind.size, rnd(i * 5.3 + 1)) * thin * mix(0.6, 1, lush)
      at.set(x, groundY(x, z), z)
      if (taken(x, z, Math.min(1.6, kind.crown[1] * size * 0.6))) return
      if (blocked(at, kind.crown[0] * size, kind.crown[1] * size)) return
      q.setFromAxisAngle(up, rnd(i * 4.4) * Math.PI * 2)
      const variant = n % geometries.length
      const key = `${variant}:${Math.floor(x / STRETCH)}`
      const batch = batches.get(key) ?? { variant, list: [], hues: [] }
      batches.set(key, batch)
      batch.list.push(new Matrix4().compose(at, q, new Vector3(size, size, size)))
      const b = mix(0.78, 1.16, rnd(i * 8.7))
      batch.hues.push(hue.setRGB(b * mix(0.88, 1.14, rnd(i * 2.9)), b, b * 0.94).clone())
    }
    for (const { from, to, share, seed } of PLOTS) {
      const count = Math.round(kind.count * (heavy ? 1 : 0.36) * share)
      for (let n = 0; n < count; n++) {
        const i = n + k * 9000 + seed
        sow(n, i, mix(from, to, rnd(i * 1.31 + 5)))
      }
    }
    batches.forEach(({ variant, list, hues }) => {
      // the camera looks up the road: nearest first, so what they hide is never worked out
      const nearest = list
        .map((_, i) => i)
        .sort((a, b) => list[a].elements[12] - list[b].elements[12])
      const plants = new InstancedMesh(geometries[variant], green.material, list.length)
      plants.customDepthMaterial = green.shadow
      nearest.forEach((from, i) => {
        plants.setMatrixAt(i, list[from])
        plants.setColorAt(i, hues[from])
      })
      plants.computeBoundingSphere()
      plants.boundingSphere!.radius += 2 // room to blow about in
      plants.castShadow = kind.shadow
      plants.receiveShadow = true
      group.add(plants)
      stands.push(plants)
    })
  })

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
  const rock = boulder()
  heaps.forEach((list) => {
    const rocks = new InstancedMesh(rock, rockMaterial, list.length)
    list.forEach((where, i) => rocks.setMatrixAt(i, where))
    rocks.computeBoundingSphere()
    rocks.castShadow = rocks.receiveShadow = true
    group.add(rocks)
    stands.push(rocks)
  })

  return {
    group,
    /* Leave out whatever the mist hides altogether. */
    update(eye: Vector3, far: number) {
      stands.forEach((one) => {
        const { center, radius } = one.boundingSphere!
        one.visible = center.distanceTo(eye) - radius < far
      })
    },
    paint(p: Palette) {
      ground.mesh.material.color.set(p.ground)
      ground.trail.value.set(p.trail)
      ground.crag.value.set(p.rock)
      ground.moss.value.set(p.moss)
      green.material.color.set(p.leaf)
      rockMaterial.color.set(p.rock)
    },
  }
}

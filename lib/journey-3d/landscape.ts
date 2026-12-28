/* Ground, jungle and rocks. Static geometry — only the wind moves, and that runs on the GPU. */

import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  DodecahedronGeometry,
  DoubleSide,
  Group,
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
import { asFoliage, broadleaf, canopyTree, fern, grass, palm } from './foliage'
import {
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

export type Shared = { time: { value: number } }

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
        diffuseColor.rgb *= 0.95 + 0.1 * grain(vLand * 1.1) + 0.04 * grain(vLand * 24.0);`,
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
  grow: ((seed: number) => BufferGeometry)[]
  count: number
  layer: 'canopy' | 'palms' | 'floor'
  verge: number // nearest it comes to the middle of the road; the canopy asks WILDS
  spread: number // and how far out it reaches
  hug: number // above 1, crowds toward the road where it will be seen
  size: [number, number]
  crown: [number, number] // height and radius of the part that could block a view
  shadow: boolean
}
const many = (n: number, make: (seed: number) => BufferGeometry) =>
  Array.from({ length: n }, () => make)

const KINDS: Kind[] = [
  {
    grow: [11, 13.5, 16].map((h) => (seed) => canopyTree(seed, h)),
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
    count: 2350,
    layer: 'floor',
    verge: 1,
    spread: 22,
    hug: 2,
    size: [0.6, 1.35],
    crown: [0.4, 0.4],
    shadow: false,
  },
]

const STRETCH = 48 // metres of jungle per batch, so what is out of frame is never drawn

export function createLandscape(shared: Shared, heavy: boolean) {
  const group = new Group()
  const ground = buildGround(heavy ? 1.15 : 0.75)
  group.add(ground.mesh)

  const leafMaterial = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  asFoliage(leafMaterial, shared.time)
  const rockMaterial = new MeshLambertMaterial({ flatShading: true })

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

  const x0 = X_START + 4,
    x1 = xAt(ROAD_END) + 74
  const up = new Vector3(0, 1, 0),
    q = new Quaternion(),
    at = new Vector3(),
    hue = new Color()
  KINDS.forEach((kind, k) => {
    const geometries = kind.grow.map((make, v) => make(v * 17 + k * 5 + 3))
    const batches = new Map<string, { variant: number; list: Matrix4[]; hues: Color[] }>()
    const count = Math.round(kind.count * (heavy ? 1 : 0.36))
    for (let n = 0; n < count; n++) {
      const i = n + k * 9000
      const x = mix(x0, x1, rnd(i * 1.31 + 5))
      const wilds = wildsAt(sAt(x))
      if (rnd(i * 6.7 + 3) > wilds[kind.layer]) continue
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
      if (fromRavine(x, z) < (canopy ? 10.5 : 8.2)) continue
      // the higher the road climbs, the lower everything grows
      const thin = canopy ? mix(1, 0.62, smooth(paced(95), paced(185), x)) : 1
      const size = mix(...kind.size, rnd(i * 5.3 + 1)) * thin
      at.set(x, groundY(x, z), z)
      if (blocked(at, kind.crown[0] * size, kind.crown[1] * size)) continue
      q.setFromAxisAngle(up, rnd(i * 4.4) * Math.PI * 2)
      const variant = n % geometries.length
      const key = `${variant}:${Math.floor(x / STRETCH)}`
      const batch = batches.get(key) ?? { variant, list: [], hues: [] }
      batches.set(key, batch)
      batch.list.push(new Matrix4().compose(at, q, new Vector3(size, size, size)))
      const b = mix(0.78, 1.16, rnd(i * 8.7))
      batch.hues.push(hue.setRGB(b * mix(0.88, 1.14, rnd(i * 2.9)), b, b * 0.94).clone())
    }
    batches.forEach(({ variant, list, hues }) => {
      const plants = new InstancedMesh(geometries[variant], leafMaterial, list.length)
      list.forEach((m, i) => {
        plants.setMatrixAt(i, m)
        plants.setColorAt(i, hues[i])
      })
      plants.computeBoundingSphere()
      plants.castShadow = kind.shadow
      plants.receiveShadow = true
      group.add(plants)
    })
  })

  const rockCount = heavy ? 310 : 140
  const rocks = new InstancedMesh(new DodecahedronGeometry(1, 0), rockMaterial, rockCount)
  rocks.count = 0
  rocks.frustumCulled = false
  for (let i = 0; i < rockCount; i++) {
    const x = mix(-10, xAt(ROAD_END) + 24, rnd(i * 7.7 + 0.3))
    const side = rnd(i * 6.1 + 4) > 0.5 ? 1 : -1
    // boulders on the high ground, pebbles in the woods, and none of them in the way
    const r = mix(
      0.05,
      mix(0.34, 0.58, smooth(paced(95), paced(150), x)),
      Math.pow(rnd(i * 8.3), 3),
    )
    const z = pathZ(x) + side * (0.85 + r * 2.2 + Math.pow(rnd(i * 2.9 + 8), 2) * 11)
    if (fromRavine(x, z) < 8) continue
    q.setFromAxisAngle(new Vector3(rnd(i), 1, rnd(i + 3)).normalize(), rnd(i * 3.3) * 6)
    rocks.setMatrixAt(
      rocks.count++,
      new Matrix4().compose(
        new Vector3(x, groundY(x, z) + r * 0.15, z),
        q,
        new Vector3(r * 1.3, r * 0.75, r),
      ),
    )
  }
  rocks.castShadow = rocks.receiveShadow = true
  group.add(rocks)

  return {
    group,
    paint(p: Palette) {
      ground.mesh.material.color.set(p.ground)
      ground.trail.value.set(p.trail)
      ground.crag.value.set(p.rock)
      ground.moss.value.set(p.moss)
      leafMaterial.color.set(p.leaf)
      rockMaterial.color.set(p.rock)
    },
  }
}

/* Ground, forest and rocks. Static geometry — only the wind moves, and that runs on the GPU. */

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DodecahedronGeometry,
  Float32BufferAttribute,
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
import {
  PATH_GLSL,
  ROAD_END,
  X_START,
  clamp01,
  fromRavine,
  groundY,
  mix,
  pathZ,
  rnd,
  sAt,
  smooth,
  xAt,
} from './path'

export type Shared = { time: { value: number } }

/* A conifer built the way one grows: whorls of drooping branches, wide at the skirt and
   tightening to the crown. Alternate rim points are pulled in so the outline reads as boughs. */
function coniferGeometry(seed: number, tiers: number, boughs: number) {
  const pos: number[] = [],
    col: number[] = []
  const tri = (a: number[], b: number[], c: number[], shade: number[]) => {
    pos.push(...a, ...b, ...c)
    for (const v of shade) col.push(v, v, v)
  }
  const sides = 6
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2,
      a1 = ((i + 1) / sides) * Math.PI * 2
    const r = 0.026
    tri(
      [Math.cos(a1) * r, -0.05, Math.sin(a1) * r],
      [Math.cos(a0) * r, -0.05, Math.sin(a0) * r],
      [0, 0.9, 0],
      [0.7, 0.7, 0.7],
    )
  }
  const leanX = (rnd(seed) - 0.5) * 0.06,
    leanZ = (rnd(seed + 9) - 0.5) * 0.06
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1)
    const y = 0.13 + 0.75 * Math.pow(f, 0.92)
    const radius = (0.2 * Math.pow(1 - f, 0.85) + 0.022) * mix(0.86, 1.14, rnd(seed * 3 + t))
    const rise = 0.17 * mix(1, 0.72, f)
    const cx = leanX * f,
      cz = leanZ * f
    const twist = rnd(seed * 7 + t * 1.7) * 6
    const rim: number[][] = []
    const n = boughs * 2
    for (let i = 0; i < n; i++) {
      const tip = i % 2 === 0
      const a = twist + ((i + (rnd(seed + t * 13 + i) - 0.5) * 0.5) / n) * Math.PI * 2
      const r = radius * (tip ? mix(0.85, 1.2, rnd(seed * 5 + t * 31 + i)) : 0.55)
      rim.push([cx + Math.cos(a) * r, y - (tip ? 0.05 * (1.2 - f) : 0), cz + Math.sin(a) * r])
    }
    const apex = [cx, y + rise, cz],
      core = [cx, y + 0.03, cz]
    for (let i = 0; i < n; i++) {
      const a = rim[i],
        b = rim[(i + 1) % n]
      const sa = i % 2 === 0 ? 1.25 : 0.7,
        sb = i % 2 === 0 ? 0.7 : 1.25
      tri(apex, b, a, [0.75, sb, sa])
      tri(core, a, b, [0.35, 0.5, 0.5])
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}

/* Bends with the square of height so trunks stay rooted; phase comes from world position. */
function addWind(material: MeshLambertMaterial, shared: Shared) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.time
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec2 root = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        float gust = sin(uTime * 0.9 - root.x * 0.16 + root.y * 0.1) * 0.6
          + sin(uTime * 2.3 + root.x * 0.7 + root.y) * 0.25;
        float bend = position.y * position.y * 0.022;
        transformed.x += gust * bend;
        transformed.z += gust * bend * 0.5 + sin(uTime * 3.1 + position.x * 40.0) * bend * 0.12;`,
      )
  }
}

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
    crag = { value: new Color() }
  const material = new MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTrail = trail
    shader.uniforms.uCrag = crag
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
        diffuseColor.rgb = mix(uTrail, diffuseColor.rgb, smoothstep(0.38, 0.95, off));
        // steep ground sheds its cover and shows rock
        float bare = 1.0 - smoothstep(0.62, 0.86, vFlat + (grain(vLand * 0.9) - 0.5) * 0.16);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCrag * (0.75 + 0.5 * grain(vLand * 3.0)), bare);
        diffuseColor.rgb *= 0.95 + 0.1 * grain(vLand * 1.1) + 0.04 * grain(vLand * 24.0);`,
      )
  }
  const mesh = new Mesh(g, material)
  mesh.receiveShadow = true
  return { mesh, trail, crag }
}

/* The forest changes along the way. density: share of candidates kept; clear: open ground either
   side of the road; tall: scale. Read between rows by distance walked. */
const WOODS = [
  //  s, density, clear, tall
  [-40, 1, 2.3, 1],
  [16, 1, 2.6, 1],
  [30, 0.9, 7, 1],
  [44, 0.55, 8, 1],
  [52, 0.12, 17, 0.9],
  [66, 0.16, 15, 0.9],
  [74, 0.9, 6, 1.05],
  [92, 0.75, 7, 1],
  [103, 0.3, 9, 0.7],
  [110, 0.05, 13, 0.6],
  [120, 0.1, 13, 0.6],
  [130, 0.6, 9, 0.85],
  [148, 0.42, 9, 0.8],
  [172, 0.22, 9, 0.7],
  [198, 0.16, 11, 0.65],
  [290, 0.2, 20, 0.7],
]
function woodsAt(s: number) {
  let i = 1
  while (i < WOODS.length - 1 && s > WOODS[i][0]) i++
  const a = WOODS[i - 1],
    b = WOODS[i],
    t = clamp01((s - a[0]) / (b[0] - a[0]))
  return { density: mix(a[1], b[1], t), clear: mix(a[2], b[2], t), tall: mix(a[3], b[3], t) }
}

const STRETCH = 48 // metres of forest per batch, so what is out of frame is never drawn

export function createLandscape(shared: Shared, heavy: boolean) {
  const group = new Group()
  const ground = buildGround(heavy ? 1.15 : 0.75)
  group.add(ground.mesh)

  const treeMaterial = new MeshLambertMaterial({ vertexColors: true })
  addWind(treeMaterial, shared)
  const rockMaterial = new MeshLambertMaterial({ flatShading: true })

  const lines = heavy ? sightLines(0) : [...sightLines(0), ...sightLines(1)]
  const blocked = (x: number, z: number, size: number) =>
    lines.some(({ eye, walker }) => {
      const dx = walker.x - eye.x,
        dz = walker.z - eye.z
      const t = clamp01(((x - eye.x) * dx + (z - eye.z) * dz) / (dx * dx + dz * dz))
      if (Math.hypot(x - eye.x, z - eye.z) < 2.5 + size * 0.75) return true // boughs across the lens
      return Math.hypot(x - eye.x - dx * t, z - eye.z - dz * t) < 0.6 + size * 0.16
    })

  const x0 = X_START + 4,
    x1 = xAt(ROAD_END) + 74
  const geometries = Array.from({ length: heavy ? 5 : 3 }, (_, v) =>
    coniferGeometry(v * 17 + 3, heavy ? 9 : 7, heavy ? 8 : 6),
  )
  const batches = new Map<string, { variant: number; list: Matrix4[] }>()
  const wanted = heavy ? 3700 : 1500
  const up = new Vector3(0, 1, 0),
    q = new Quaternion()
  for (let i = 0; i < wanted; i++) {
    const x = mix(x0, x1, rnd(i * 1.31 + 5))
    const woods = woodsAt(sAt(x))
    if (rnd(i * 6.7 + 3) > woods.density) continue
    const spread = Math.pow(rnd(i * 2.17 + 11), 1.35) * 62
    const far = rnd(i * 3.7 + 2) > 0.5
    // set back on the far side at first, so mist can gather behind the opening words
    const verge = Math.max(woods.clear, far ? mix(6.5, 3, smooth(8, 30, x)) : 0)
    const z = pathZ(x) + (far ? -1 : 1) * (verge * mix(0.85, 1.4, rnd(i + 0.5)) + spread)
    const size =
      mix(3.4, 8.6, Math.pow(rnd(i * 5.3 + 1), 1.3)) *
      mix(0.75, 1.1, clamp01(spread / 9)) *
      woods.tall
    if (fromRavine(x, z) < 9.5 || blocked(x, z, size)) continue
    const girth = size * mix(0.9, 1.25, rnd(i * 9.1))
    q.setFromAxisAngle(up, rnd(i * 4.4) * Math.PI * 2)
    const variant = i % geometries.length
    const key = `${variant}:${Math.floor(x / STRETCH)}`
    const batch = batches.get(key) ?? { variant, list: [] }
    batches.set(key, batch)
    batch.list.push(
      new Matrix4().compose(
        new Vector3(x, groundY(x, z) - 0.05, z),
        q,
        new Vector3(girth, size, girth),
      ),
    )
  }
  batches.forEach(({ variant, list }) => {
    const trees = new InstancedMesh(geometries[variant], treeMaterial, list.length)
    list.forEach((m, i) => trees.setMatrixAt(i, m))
    trees.computeBoundingSphere()
    trees.castShadow = true
    trees.receiveShadow = heavy
    group.add(trees)
  })

  const rockCount = heavy ? 400 : 180
  const rocks = new InstancedMesh(new DodecahedronGeometry(1, 0), rockMaterial, rockCount)
  rocks.count = 0
  rocks.frustumCulled = false
  for (let i = 0; i < rockCount; i++) {
    const x = mix(-10, xAt(ROAD_END) + 24, rnd(i * 7.7 + 0.3))
    const side = rnd(i * 6.1 + 4) > 0.5 ? 1 : -1
    // boulders on the high ground, pebbles in the woods, and none of them in the way
    const r = mix(0.05, mix(0.34, 0.58, smooth(95, 150, x)), Math.pow(rnd(i * 8.3), 3))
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
      treeMaterial.color.set(p.tree)
      rockMaterial.color.set(p.rock)
    },
  }
}

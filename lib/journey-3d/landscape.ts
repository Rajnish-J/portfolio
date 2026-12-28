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
import {
  PATH_LENGTH,
  cameraAt,
  castleBase,
  clamp01,
  groundY,
  mix,
  pathZ,
  rnd,
  roadPoint,
  smooth,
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
  const x0 = -34,
    x1 = PATH_LENGTH + 88,
    depth = 170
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

  const trail = { value: new Color() }
  const material = new MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTrail = trail
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position.xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vLand;
        uniform vec3 uTrail;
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
        float road = 2.4 * sin(vLand.x * 0.06) + 0.9 * sin(vLand.x * 0.13 + 1.0);
        float rough = grain(vLand * 2.2) * 0.5 + grain(vLand * 9.0) * 0.25;
        float off = abs(vLand.y - road) + (rough - 0.37) * 0.7;
        diffuseColor.rgb = mix(uTrail, diffuseColor.rgb, smoothstep(0.38, 0.95, off));
        diffuseColor.rgb *= 0.95 + 0.1 * grain(vLand * 1.1) + 0.04 * grain(vLand * 24.0);`,
      )
  }
  const mesh = new Mesh(g, material)
  mesh.receiveShadow = true
  return { mesh, trail }
}

/* Where the camera and the traveller will be, so nothing is ever planted on top of them. */
function sightLines() {
  const lines: { eye: Vector3; walker: Vector3 }[] = []
  for (let s = 0; s <= PATH_LENGTH; s += 1) {
    const eye = new Vector3()
    cameraAt(s, 0, eye, new Vector3())
    lines.push({ eye, walker: roadPoint(s) })
  }
  return lines
}

export function createLandscape(shared: Shared, heavy: boolean) {
  const group = new Group()
  const ground = buildGround(heavy ? 1.15 : 0.75)
  group.add(ground.mesh)

  const treeMaterial = new MeshLambertMaterial({ vertexColors: true })
  addWind(treeMaterial, shared)
  const rockMaterial = new MeshLambertMaterial({ flatShading: true })

  const lines = sightLines()
  const castle = castleBase()
  const blocked = (x: number, z: number, reach: number) =>
    lines.some(({ eye, walker }) => {
      const dx = walker.x - eye.x,
        dz = walker.z - eye.z
      const t = clamp01(((x - eye.x) * dx + (z - eye.z) * dz) / (dx * dx + dz * dz))
      if (Math.hypot(x - eye.x, z - eye.z) < reach * 3.2) return true // boughs across the lens
      return Math.hypot(x - eye.x - dx * t, z - eye.z - dz * t) < reach
    })

  const variants = heavy ? 5 : 3
  const slots: Matrix4[][] = Array.from({ length: variants }, () => [])
  const wanted = heavy ? 1900 : 700
  const up = new Vector3(0, 1, 0),
    q = new Quaternion()
  for (let i = 0; i < wanted; i++) {
    const x = mix(-32, PATH_LENGTH + 84, rnd(i * 1.31 + 5))
    const spread = Math.pow(rnd(i * 2.17 + 11), 1.35) * 62
    const far = rnd(i * 3.7 + 2) > 0.5
    // set back on the far side at first, so mist can gather behind the opening words
    const verge = far ? mix(6.5, 3, smooth(8, 30, x)) : 2.3
    const z = pathZ(x) + (far ? -1 : 1) * (verge + spread)
    // the forest thins toward the end of the road and opens a view to the castle
    const t = clamp01((x - PATH_LENGTH) / (castle.x - PATH_LENGTH))
    const toCastle = Math.abs(z - mix(pathZ(PATH_LENGTH) + 3, castle.z, t))
    const open = smooth(24, PATH_LENGTH, x)
    if (toCastle < open * 15 * mix(0.6, 1.3, rnd(i + 0.5))) continue
    if (blocked(x, z, 1.5)) continue
    const size =
      mix(3.4, 8.6, Math.pow(rnd(i * 5.3 + 1), 1.3)) * mix(0.75, 1.1, clamp01(spread / 9))
    const girth = size * mix(0.9, 1.25, rnd(i * 9.1))
    q.setFromAxisAngle(up, rnd(i * 4.4) * Math.PI * 2)
    slots[i % variants].push(
      new Matrix4().compose(
        new Vector3(x, groundY(x, z) - 0.05, z),
        q,
        new Vector3(girth, size, girth),
      ),
    )
  }
  slots.forEach((list, v) => {
    const geometry = coniferGeometry(v * 17 + 3, heavy ? 9 : 7, heavy ? 8 : 6)
    const trees = new InstancedMesh(geometry, treeMaterial, list.length)
    list.forEach((m, i) => trees.setMatrixAt(i, m))
    trees.castShadow = true
    trees.receiveShadow = heavy
    trees.frustumCulled = false
    group.add(trees)
  })

  const rockCount = heavy ? 150 : 60
  const rocks = new InstancedMesh(new DodecahedronGeometry(1, 0), rockMaterial, rockCount)
  for (let i = 0; i < rockCount; i++) {
    const x = mix(-10, PATH_LENGTH + 20, rnd(i * 7.7 + 0.3))
    const side = rnd(i * 6.1 + 4) > 0.5 ? 1 : -1
    const z = pathZ(x) + side * (0.95 + Math.pow(rnd(i * 2.9 + 8), 2) * 9)
    const r = mix(0.05, 0.34, Math.pow(rnd(i * 8.3), 3))
    q.setFromAxisAngle(new Vector3(rnd(i), 1, rnd(i + 3)).normalize(), rnd(i * 3.3) * 6)
    rocks.setMatrixAt(
      i,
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
      treeMaterial.color.set(p.tree)
      rockMaterial.color.set(p.rock)
    },
  }
}

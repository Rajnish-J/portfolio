/* The destination: a palace the jungle has had for a few centuries and not finished with. It is
   there from the first step, a rumour in the mist, and gets nearer all the way until he stands
   before its gate. Through chapter two it wakes a part at a time, one for every role and every
   milestone; one window, and whatever burns behind the doors, have been alight all along. */

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DepthTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  UnsignedIntType,
  Vector3,
  WebGLRenderTarget,
  type Material,
  type WebGLRenderer,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { FIRE_GLSL, air } from './air'
import { track } from './camera'
import { Carving } from './carving'
import { Plant, broadleaf, fern, palm, shrub, type Green } from './foliage'
import type { Palette } from './palette'
import { palaceGate } from './palace-gate'
import { TOP, palaceStone, type Wing } from './palace-stone'
import { CASTLE, GATE, groundY, mix, rnd, smooth } from './path'
import { flowing, grained, mossy, patch } from './shader'
import { surfaces } from './surfaces'
import { ribbon, softDisc } from './water'

/* How it comes and goes. A rumour through the trees, lost in the storm, plain from the summit, and
   nearer after that. T, haze on the stone, haze on its lights, halo, and between which heights,
   measured from its courtyard, the mist about its foot thins out. */
const CLARITY = [
  [0, 0.95, 0.9, 0, 8, 46],
  [4, 0.88, 0.7, 0.1, 6, 42],
  [8, 0.46, 0.25, 0.6, 2, 30],
  [14, 0.44, 0.25, 0.5, 0, 26],
  [18.5, 0.9, 0.85, 0.15, 4, 30],
  [22, 0.93, 0.85, 0.1, 4, 30],
  [27.4, 0.34, 0.1, 0.8, -3, 17],
  [36, 0.31, 0.08, 0.8, -5, 15],
  [47, 0.25, 0.04, 0.8, -9, 10],
  [58, 0.19, 0, 0.8, -16, 4],
  [68, 0.13, 0, 0.7, -26, -6],
  [78, 0.08, 0, 0.6, -40, -16],
]

/* When each part of it is lit, in story time: beats of lib/journey-beats.ts. */
const WINGS: Record<Wing | 'torches' | 'road', [number, number]> = {
  always: [-9, -9],
  intern: [37.2, 39.8], // the near gallery to the left, and the eyes over the gate
  onJob: [41.2, 45], // the one to the right
  torches: [43.6, 46.4],
  trainee: [47, 51], // the second terrace
  award: [53.4, 55], // a tower of its own
  associate: [57.6, 61], // the great tower
  courses: [63.6, 65], // the small pavilions round it
  road: [66, 74], // the lanterns he passes between
  azure: [72.8, 74.2], // the far towers
  future: [76.5, 77.6], // and the room under its last roof
}

const LIT = `
  float on = smoothstep(vLit, vLit + 0.3, uNow);
  float flare = on * (1.0 - smoothstep(vLit + 0.3, vLit + 1.1, uNow));`

/* Lamps carry the moment they are lit, and flare for an instant when it comes. They are seen
   through the mist before the stone round them is. */
function lit(
  material: Material,
  uniforms: { uNow: object; uDark: object; uThin: object },
  points = false,
) {
  patch(material, points ? 'litpoints' : 'lit', (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float litAt;\nvarying float vLit;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = litAt;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vLit;\nuniform float uNow, uThin;\nuniform vec3 uDark;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${LIT}
        ${
          points
            ? 'diffuseColor.a *= on * (1.0 + 0.8 * flare);'
            : `diffuseColor.rgb = mix(uDark, diffuseColor.rgb * (1.0 + 0.5 * flare), on);`
        }`,
      )
      .replace(
        '#include <fog_fragment>',
        points
          ? 'gl_FragColor.a *= 1.0 - uThin;'
          : `vec3 lampAt = cameraPosition + vAirWay;
             float veil = mix(palaceMist(lampAt), uThin, on);
             gl_FragColor.rgb = mix(gl_FragColor.rgb, airAt(fogColor, normalize(vAirWay)), veil);`,
      )
  })
}
/* Lit from a fire on the floor inside: brightest low down, and redder as it goes up. */
const stamp = (g: BufferGeometry, T: number) => {
  const p = g.attributes.position,
    tone = new Float32Array(p.count * 3)
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  for (let i = 0; i < p.count; i++) {
    const up = (p.getY(i) - min.y) / (max.y - min.y),
      power = mix(1.25, 0.6, up)
    tone.set([power, power * mix(1, 0.74, up), power * mix(1, 0.45, up)], i * 3)
  }
  g.setAttribute('color', new BufferAttribute(tone, 3))
  g.setAttribute('litAt', new BufferAttribute(new Float32Array(p.count).fill(T), 1))
  g.deleteAttribute('normal')
}

/* Old gold: what sky and land it still reflects, a spark of the sun, and tarnish over the rest. */
function gilded(material: Material) {
  patch(material, 'gilded', (shader) => {
    shader.uniforms.uGrain = surfaces.grain
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFace;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFace = mat3(modelMatrix) * normal;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFace;\nuniform sampler2D uGrain;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec4 wear = texture2D(uGrain, vec2(vAt.x + vAt.z, vAt.y * 0.4) / 7.0);
        float worn = smoothstep(0.42, 0.7, wear.r * 0.45 + wear.a * 0.4 + wear.g * 0.15);
        vec3 gold = diffuseColor.rgb;
        diffuseColor.rgb = mix(gold, vec3(dot(gold, vec3(0.4))) * vec3(0.72, 0.86, 0.74), worn * 0.8);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `{ vec3 way = normalize(vAirWay), n = normalize(vFace + (wear.rgb - 0.5) * 0.24);
          vec3 back = reflect(way, n);
          vec3 seen = mix(gold * 0.25, mix(fogColor * fogColor, vec3(0.75, 0.86, 1.0), 0.35),
            smoothstep(-0.25, 0.55, back.y));
          float spark = pow(max(dot(back, uSunWay), 0.0), 26.0);
          float shine = 1.0 - worn * 0.85;
          outgoingLight += gold * shine * (seen * 0.75
          #if NUM_DIR_LIGHTS > 0
            + directionalLights[0].color * spark * 0.55 * ownShade
          #endif
          ); }
        #include <opaque_fragment>`,
      )
  })
}

/* In reach of the torches. `at` is where in the world, and `n` which way it faces, in the words of
   whatever else has been done to the material. */
function firelit(material: Material, at: string, n: string) {
  patch(material, 'firelit', (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FIRE_GLSL}`)
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.directDiffuse += diffuseColor.rgb * firelight(${at}, normalize(${n}));`,
      )
  })
}

/* The sun's shadows proper stay with the traveller, so the palace keeps a set for itself, drawn
   again only when the sun has moved. */
function createOwnShadow(casters: BufferGeometry[], size: number) {
  const depth = new DepthTexture(size, size, UnsignedIntType)
  depth.compareFunction = LessEqualCompare
  depth.minFilter = depth.magFilter = LinearFilter
  const target = new WebGLRenderTarget(size, size, { depthTexture: depth })
  const span = 47
  const lens = new OrthographicCamera(-span, span, span, -span, 1, 260)
  const middle = new Vector3(CASTLE.x - 8, CASTLE.y + 17, CASTLE.z)
  const scene = new Scene()
  const plain = new MeshBasicMaterial({ side: DoubleSide, colorWrite: false })
  for (const g of casters) {
    const one = new Mesh(g, plain)
    one.position.copy(CASTLE)
    scene.add(one)
  }
  const matrix = { value: new Matrix4() },
    map = { value: depth as DepthTexture | null }
  const drawn = new Vector3(0, -1, 0)
  const half = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  return {
    on(material: Material) {
      patch(material, 'ownshade', (shader) => {
        shader.uniforms.uOwnShade = map
        shader.uniforms.uOwnFrame = matrix
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nuniform sampler2DShadow uOwnShade;\nuniform mat4 uOwnFrame;\nfloat ownShade = 1.0;',
          )
          .replace(
            '#include <aomap_fragment>',
            `{ vec3 lift = normalize(vFace) * 0.14;
              vec3 s = (uOwnFrame * vec4(vAt + lift, 1.0)).xyz;
              if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0) {
                float d = s.z - 0.0012, e = ${(0.8 / size).toFixed(6)};
                ownShade = 0.25 * (texture(uOwnShade, vec3(s.xy + vec2(-e, -e * 0.4), d))
                  + texture(uOwnShade, vec3(s.xy + vec2(e * 0.4, -e), d))
                  + texture(uOwnShade, vec3(s.xy + vec2(e, e * 0.4), d))
                  + texture(uOwnShade, vec3(s.xy + vec2(-e * 0.4, e), d)));
              }
              reflectedLight.directDiffuse *= ownShade; }`,
          )
      })
    },
    /* `near` is whether anyone is close enough to see them jump. */
    draw(renderer: WebGLRenderer, sun: Vector3, near: boolean) {
      if (drawn.dot(sun) > (near ? 0.99996 : 0.9995)) return
      drawn.copy(sun)
      lens.position.copy(middle).addScaledVector(sun, 120)
      lens.up.set(0, 1, 0)
      lens.lookAt(middle)
      lens.updateMatrixWorld()
      matrix.value.copy(half).multiply(lens.projectionMatrix).multiply(lens.matrixWorldInverse)
      const before = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene, lens)
      renderer.setRenderTarget(before)
    },
    dispose() {
      target.dispose()
      depth.dispose()
      plain.dispose()
    },
  }
}

/* Creepers, bushes and a few trees that have found a hold in it. */
function overgrowth(green: Green, heavy: boolean) {
  const group = new Group()
  const curtain = (seed: number) => {
    const p = new Plant()
    for (let i = 0; i < 6; i++)
      p.vine(
        new Vector3((rnd(seed + i) - 0.5) * 0.3, 0.1, (i / 5 - 0.5) * 2.6),
        mix(1.2, 4.2, rnd(seed * 3 + i * 1.7)),
        seed * 7 + i,
      )
    return p.build()
  }
  type Place = [x: number, y: number, z: number, size: number]
  const G = -GATE,
    share = heavy ? 1 : 0.5
  const along = (n: number, place: (u: number, i: number) => Place) =>
    Array.from({ length: Math.round(n * share) }, (_, i) => place(rnd(i * 7.3 + n) * 2 - 1, i))
  const hanging: Place[] = [
    ...along(20, (u, i) => [G - 1.35, 5.1, Math.sign(u) * mix(9.4, 32, Math.abs(u)), 0.8 + rnd(i)]),
    ...along(7, (u, i) => [
      G - 2.8,
      11.8,
      Math.sign(u) * mix(3.8, 7.6, Math.abs(u)),
      0.4 + rnd(i) * 0.25, // short of the faces
    ]),
    ...along(16, (u, i) => [
      -20.9,
      11.1,
      Math.sign(u) * mix(6, 27, Math.abs(u)),
      0.6 + rnd(i) * 0.6,
    ]),
    ...along(12, (u, i) => [
      -12.5,
      18.6,
      Math.sign(u) * mix(3.8, 15, Math.abs(u)),
      0.6 + rnd(i) * 0.6,
    ]),
    ...along(8, (u, i) => [
      -6.9,
      21.4,
      Math.sign(u) * mix(3.4, 12, Math.abs(u)),
      0.8 + rnd(i) * 0.8,
    ]),
    ...along(8, (u, i) => [-16.4, 2.2, Math.sign(u) * mix(32, 42.4, Math.abs(u)), 0.9 + rnd(i)]),
    ...along(5, (u, i) => [-2.9, 27.2, u * 7, 0.6 + rnd(i) * 0.5]),
  ]
  const bushes: Place[] = [
    ...along(16, (u, i) => [
      G - 0.4,
      5.2,
      Math.sign(u) * mix(9.4, 32, Math.abs(u)),
      0.35 + rnd(i) * 0.5,
    ]),
    ...along(18, (u, i) => [
      G - mix(1.8, 4.5, rnd(i * 3)),
      -0.6,
      Math.sign(u) * mix(9.6, 32, Math.abs(u)),
      0.8 + rnd(i),
    ]),
    ...along(14, (u, i) => [
      -21.7,
      6.4,
      Math.sign(u) * mix(5, 31, Math.abs(u)),
      0.3 + rnd(i) * 0.5,
    ]),
    ...along(12, (u, i) => [
      -13.2,
      14.4,
      Math.sign(u) * mix(3.8, 20, Math.abs(u)),
      0.4 + rnd(i) * 0.6,
    ]),
    ...along(8, (u, i) => [-6, 21.6, Math.sign(u) * mix(3, 12, Math.abs(u)), 0.35 + rnd(i) * 0.5]),
    ...along(12, (u, i) => [-15, 2.4, Math.sign(u) * mix(32, 42, Math.abs(u)), 0.7 + rnd(i) * 0.9]),
  ]
  const ferns: Place[] = [
    ...along(20, (u, i) => [G - 0.7, 5.3, Math.sign(u) * mix(9, 33, Math.abs(u)), 0.9 + rnd(i)]),
    ...along(14, (u, i) => [-21.2, 12.2, Math.sign(u) * mix(5, 28, Math.abs(u)), 0.9 + rnd(i)]),
    ...along(9, (u, i) => [
      G - 2.4,
      12.6,
      Math.sign(u) * mix(3.6, 8, Math.abs(u)),
      0.8 + rnd(i) * 0.6,
    ]),
  ]
  const broad: Place[] = along(22, (u, i) => [
    G - mix(2.4, 7, rnd(i * 5)),
    -0.5,
    Math.sign(u) * mix(9.8, 32, Math.abs(u)),
    0.8 + rnd(i) * 0.7,
  ])
  const palms: Place[] = [
    [G + 6, 0, -14, 0.95],
    [G + 7.5, 0, 12.5, 1.15],
    [G + 5.5, 0, 24, 1],
    [G + 8, 0, -27, 1.2],
    [-12, 2.4, 40, 0.9],
    [-10.5, 2.4, -39.5, 1.1],
    [0, 6.4, -27.5, 0.7],
  ]
  const m = new Matrix4(),
    q = new Quaternion(),
    at = new Vector3(),
    up = new Vector3(0, 1, 0),
    hue = new Color()
  const plant = (g: BufferGeometry, places: Place[], turned: boolean) => {
    if (!places.length) return
    const mesh = new InstancedMesh(g, green.dress(), places.length)
    places.forEach(([x, y, z, size], i) => {
      q.setFromAxisAngle(up, turned ? rnd(i * 3.1 + x) * 6.28 : (rnd(i) - 0.5) * 0.3)
      // on the ground, wherever that is; the rest hold to the stone
      const foot = y < 0 ? groundY(CASTLE.x + x, CASTLE.z + z) : CASTLE.y + y
      mesh.setMatrixAt(
        i,
        m.compose(at.set(CASTLE.x + x, foot, CASTLE.z + z), q, new Vector3(size, size, size)),
      )
      const b = mix(0.72, 1.12, rnd(i * 8.7 + z))
      mesh.setColorAt(i, hue.setRGB(b * mix(0.9, 1.15, rnd(i * 2.9)), b, b * 0.92))
    })
    mesh.frustumCulled = false
    group.add(mesh)
  }
  const thirds = <T>(list: T[], k: number, n = 3) => list.filter((_, i) => i % n === k)
  for (let k = 0; k < 3; k++) plant(curtain(k * 5 + 2), thirds(hanging, k), false)
  for (let k = 0; k < 2; k++) plant(shrub(k * 7 + 5), thirds(bushes, k, 2), true)
  plant(fern(12), ferns, true)
  plant(broadleaf(9), broad, true)
  plant(palm(21, 7.5), palms, true)
  return group
}

/* A strangler fig that has sat down on the wall and let its roots over the side. */
function fig(green: Green) {
  const p = new Plant()
  const V = (x: number, y: number, z: number) => new Vector3(x, y, z)
  const bark = '#8a7c62'
  p.stem(
    [V(0, 0.4, 0), V(0.1, 2.6, 0.2), V(-0.2, 5, 0.1), V(0.2, 7.4, -0.2)],
    [0.95, 0.6, 0.46, 0.24],
    9,
    bark,
  )
  for (let i = 0; i < 13; i++) {
    const z = (i / 12 - 0.5) * 6.4,
      side = i % 4 === 3 ? 1 : -1
    const face = side < 0 ? -1.55 : 1.75
    const wave = (k: number) => 0.34 * Math.sin(k * 1.9 + i * 2.1)
    p.stem(
      [
        V(0, 1.2, z * 0.1),
        V(face * 0.62, 0.62, z * 0.42 + wave(0)),
        V(face, -0.3, z * 0.74 + wave(1)),
        V(face * 1.04, -1.9, z * 0.9 + wave(2)),
        V(face * 1.02, -3.6, z * 0.96 + wave(3)),
        V(face * 1.3, -5.7, z * 1.06 + wave(4)),
      ],
      [0.34, 0.27, 0.22, 0.17, 0.13, 0.17].map((r) => r * mix(0.55, 1.1, rnd(i * 3.7))),
      6,
      bark,
    )
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28 + rnd(i),
      reach = mix(1.8, 3.6, rnd(i * 3))
    const end = V(Math.cos(a) * reach, mix(7.4, 9.6, rnd(i * 5)), Math.sin(a) * reach)
    p.stem(
      [
        V(0, mix(4.4, 6.6, rnd(i)), 0),
        end
          .clone()
          .multiplyScalar(0.55)
          .setY(end.y - 1.2),
        end,
      ],
      [0.24, 0.16, 0.07],
      5,
      bark,
    )
    p.clump(
      end,
      mix(1.5, 2.1, rnd(i * 7)),
      0.62,
      ['#3f7434', '#55893a', '#4a7a2f'][i % 3],
      i * 9 + 4,
      0.4,
      17,
    )
    if (i % 2) p.vine(end, 3.4, i)
  }
  p.clump(V(0, 9.4, 0), 2, 0.7, '#4a7a2f', 77, 0.4, 18)
  const mesh = new InstancedMesh(p.build(), green.dress(), 1)
  mesh.setMatrixAt(
    0,
    new Matrix4().makeTranslation(CASTLE.x - GATE + 0.2, CASTLE.y + 5.2, CASTLE.z - 22),
  )
  mesh.frustumCulled = false
  return mesh
}

/* Water let out under the wall and gone over the edge of the hill, in two leaps. */
function falls() {
  const line = (z: number, lip: number, foot: number) => {
    const points: Vector3[] = []
    let y = Infinity
    for (let i = 0; i <= 26; i++) {
      const t = i / 26
      const x = mix(lip, foot, t)
      const land = groundY(CASTLE.x + x, CASTLE.z + z + t * 3) - CASTLE.y
      // thrown clear of the rock at the top, and again halfway
      const leap =
        1.6 * Math.sin(Math.PI * Math.min(1, t * 2.4)) +
        0.9 * Math.sin(Math.PI * smooth(0.45, 1, t))
      y = Math.min(y - 0.05, land + 0.35 + leap)
      points.push(new Vector3(x - leap * 0.5, y, z + t * 3))
    }
    return ribbon(points, new Vector3(0.12, 0, 1).normalize(), (t) =>
      mix(2.6, 5.4, smooth(0, 1, t)),
    )
  }
  return mergeGeometries([line(27.5, -37.4, -57), line(21.5, -38, -54)])
}

export function createPalace(time: { value: number }, green: Green, heavy: boolean) {
  const group = new Group(),
    built = new Group()
  built.position.copy(CASTLE)
  group.add(built)

  const carved = palaceStone()
  const gate = palaceGate(carved)
  const walls = Carving.join(carved.stone),
    crowns = Carving.join(carved.gold),
    doors = mergeGeometries(gate.wood),
    drapes = mergeGeometries(gate.cloth)

  const now = { value: 0 },
    unlit = { value: new Color() },
    thin = { value: 1 },
    moss = { value: new Color() }
  const shade = createOwnShadow([walls, crowns, doors], heavy ? 2048 : 1024)

  const stone = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  mossy(stone, moss, { of: 'wall', size: 4.4, lean: 1.1 })
  firelit(stone, 'vAt', 'vFace + bent * 0.6')
  shade.on(stone) // after the fires, which it would otherwise put in shadow
  const gold = new MeshLambertMaterial({ vertexColors: true })
  gilded(gold)
  shade.on(gold)
  const wood = new MeshLambertMaterial({ side: DoubleSide })
  grained(wood, { size: 1.6 })
  const cloth = new MeshLambertMaterial({ side: DoubleSide })
  grained(cloth, { size: 0.7, strength: 0.35 })
  // these two are measured from the middle of the palace, and may be seen from behind
  const placed = `vAt + vec3(${CASTLE.toArray().join(', ')})`
  for (const one of [wood, cloth]) firelit(one, placed, '-abs(vFace)')
  gate.fires
    .filter(({ wing, at }) => wing === 'torches' && at.z > 0)
    .forEach(({ at, size }, i) =>
      air.uFires.value[i].set(at.x, at.y + size * 0.6, at.z, size * 1.7),
    )
  const lamp = new MeshBasicMaterial({ side: DoubleSide, vertexColors: true })
  lit(lamp, { uNow: now, uDark: unlit, uThin: thin })
  const water = new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide })
  flowing(water, time, 3)

  // each part is lit from the ground up
  for (const wing of Object.keys(WINGS)) {
    const own = carved.panes.filter((one) => one.wing === wing).sort((a, b) => a.y - b.y)
    const [from, to] = WINGS[wing as Wing]
    own.forEach(({ g }, i) => stamp(g, mix(from, to, i / Math.max(1, own.length - 1))))
  }
  const lights = mergeGeometries(carved.panes.map(({ g }) => g))
  const fall = new Mesh(falls(), water)
  built.add(
    new Mesh(walls, stone),
    new Mesh(crowns, gold),
    new Mesh(doors, wood),
    new Mesh(drapes, cloth),
    new Mesh(lights, lamp),
    fall,
  )
  group.add(overgrowth(green, heavy), fig(green))

  /* ---------- fire ---------- */
  const { fires } = gate
  const litAt = new Float32Array(fires.map(({ wing, turn }) => mix(...WINGS[wing], turn)))
  const card = new PlaneGeometry(1, 1).translate(0, 0.5, 0)
  const tongues = new InstancedBufferGeometry()
  tongues.index = card.index
  tongues.setAttribute('position', card.attributes.position)
  tongues.setAttribute(
    'stand',
    new InstancedBufferAttribute(
      new Float32Array(
        fires.flatMap(({ at, size }) => [CASTLE.x + at.x, CASTLE.y + at.y, CASTLE.z + at.z, size]),
      ),
      4,
    ),
  )
  tongues.setAttribute('litAt', new InstancedBufferAttribute(litAt, 1))
  tongues.instanceCount = fires.length
  const flame = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: time,
      uNow: now,
      uThin: thin,
      uHot: { value: new Color() },
      uGrain: surfaces.grain,
    },
    vertexShader: `
      attribute vec4 stand;
      attribute float litAt;
      uniform float uNow;
      varying vec2 vAt;
      varying float vSeed, vOn;
      void main() {
        vAt = position.xy;
        vSeed = fract(stand.z * 0.37 + stand.x * 0.11);
        vOn = smoothstep(litAt, litAt + 0.4, uNow);
        vec3 toward = normalize(vec3(cameraPosition.x - stand.x, 0.0, cameraPosition.z - stand.z));
        vec3 side = vec3(toward.z, 0.0, -toward.x);
        vec3 p = stand.xyz + side * position.x * stand.w * 0.8 * vOn
          + vec3(0.0, position.y * stand.w * 1.5 * vOn, 0.0) + toward * 0.2;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime, uThin;
      uniform vec3 uHot;
      uniform sampler2D uGrain;
      varying vec2 vAt;
      varying float vSeed, vOn;
      void main() {
        float lick = texture2D(uGrain, vec2(vAt.x * 0.05 + vSeed, vAt.y * 0.07 - uTime * 0.12)).a
          + 0.5 * texture2D(uGrain, vec2(vAt.x * 0.11 + vSeed * 3.0, vAt.y * 0.12 - uTime * 0.21)).b;
        float x = vAt.x + (lick - 0.75) * 0.34 * vAt.y;
        float body = 1.0 - abs(x) / (0.36 * sqrt(max(1.0 - vAt.y, 0.0)) * (0.4 + 1.6 * min(vAt.y * 3.0, 0.42)) + 0.001);
        float heat = clamp(body, 0.0, 1.0) * smoothstep(1.0, 0.35, vAt.y + (lick - 0.75) * 0.5);
        vec3 colour = mix(uHot, vec3(1.0, 0.93, 0.7), smoothstep(0.45, 1.0, heat));
        gl_FragColor = vec4(colour, smoothstep(0.05, 0.5, heat) * vOn * (1.0 - uThin));
      }`,
  })
  const burning = new Mesh(tongues, flame)
  burning.frustumCulled = false
  burning.renderOrder = 4
  group.add(burning)

  // a soft bloom round every flame
  const glowMap = softDisc()
  const bloom = new BufferGeometry().setFromPoints(
    fires.map(({ at, size }) => at.clone().setY(at.y + size * 0.5)),
  )
  bloom.setAttribute('litAt', new BufferAttribute(litAt, 1))
  const bloomMaterial = new PointsMaterial({
    size: 5,
    map: glowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  })
  lit(bloomMaterial, { uNow: now, uDark: unlit, uThin: thin }, true)
  const blooms = new Points(bloom, bloomMaterial)
  blooms.renderOrder = 3
  built.add(blooms)

  /* ---------- what gets out between the doors ---------- */
  const spill = new BufferGeometry()
  {
    // down the steps, wider and fainter as it goes
    const at: number[] = [],
      tone: number[] = [],
      index: number[] = []
    const rows = 12
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        x = mix(-GATE + 0.4, -GATE - 11, t),
        y = 0.22 - 2.9 * smooth(3.2, 9, -GATE - x),
        w = mix(0.7, 3.4, t)
      for (const u of [-1, -0.45, 0.45, 1]) {
        at.push(x, y, u * w)
        tone.push(1, 1, 1, (Math.abs(u) > 0.9 ? 0 : 1) * Math.pow(1 - t, 1.3))
      }
      if (i)
        for (let k = 0; k < 3; k++) {
          const a = i * 4 + k
          index.push(a - 4, a - 3, a, a - 3, a + 1, a)
        }
    }
    spill.setAttribute('position', new Float32BufferAttribute(at, 3))
    spill.setAttribute('color', new Float32BufferAttribute(tone, 4))
    spill.setIndex(index)
  }
  const spillMaterial = new MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    fog: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  })
  const spilt = new Mesh(spill, spillMaterial)
  spilt.renderOrder = 2
  const hearthMaterial = new SpriteMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: AdditiveBlending,
  })
  const hearth = new Sprite(hearthMaterial)
  hearth.position.set(-GATE - 2.4, 4, 0)
  hearth.scale.set(9, 13, 1)
  hearth.renderOrder = 3
  built.add(spilt, hearth)

  // pennant on the last finial, rippling from the hoist outward
  const flag = new Mesh(new PlaneGeometry(4.8, 1.7, 14, 1), cloth)
  flag.geometry.translate(2.4, 0, 0)
  const rest = (flag.geometry.attributes.position as BufferAttribute).clone()
  flag.position.set(5.5, TOP + 1.6, 0)
  flag.rotation.y = -Math.PI / 2 + 0.3
  const pole = new Mesh(new CylinderGeometry(0.07, 0.09, 5), cloth)
  pole.position.set(5.5, TOP, 0)
  built.add(flag, pole)

  const haloMaterial = new SpriteMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  const halo = new Sprite(haloMaterial)
  halo.position.set(30, 26, 0)
  halo.renderOrder = -8
  built.add(halo)

  let glowPower = 0,
    night = false

  return {
    group,
    /* Its shadows, if the sun has moved since they were last drawn. */
    shade: (renderer: WebGLRenderer) =>
      shade.draw(renderer, air.uSunWay.value, now.value > WINGS.torches[0]),
    paint(p: Palette, dark: boolean) {
      night = dark
      stone.color.set(p.keep)
      moss.value.set(p.moss)
      gold.color.set(p.gold)
      wood.color.set(p.timber)
      cloth.color.set(p.warm).multiplyScalar(0.62)
      water.color.set(p.water)
      lamp.color.set(p.glow).multiplyScalar(dark ? 1.25 : 1.3)
      unlit.value.set(p.boots).multiplyScalar(0.3)
      bloomMaterial.color.set(p.glow)
      bloomMaterial.blending = dark ? AdditiveBlending : NormalBlending
      bloomMaterial.opacity = dark ? 0.6 : 0.4
      flame.uniforms.uHot.value.set('#ff8a2b')
      spillMaterial.color.set(p.glow)
      hearthMaterial.color.set(p.glow)
      haloMaterial.color.set(p.glow)
      glowPower = p.glowPower
    },
    update(clock: number, T: number) {
      now.value = T
      thin.value = track(CLARITY, 2, T)
      air.uPalaceAir.value.set(
        track(CLARITY, 1, T),
        CASTLE.y + track(CLARITY, 4, T),
        CASTLE.y + track(CLARITY, 5, T),
      )
      haloMaterial.opacity = glowPower * track(CLARITY, 3, T) * (0.96 + 0.04 * Math.sin(clock))
      halo.scale.setScalar(mix(90, 120, smooth(37, 61, T))) // as more of it is lit
      const burn = smooth(WINGS.torches[0], WINGS.torches[1] + 0.4, T)
      air.uFire.value
        .setRGB(1, 0.46, 0.15)
        .multiplyScalar(
          burn *
            (1 + 0.07 * Math.sin(clock * 9.1) + 0.05 * Math.sin(clock * 15.7 + 1)) *
            (night ? 2.6 : 0.4),
        )
      const breath = (0.94 + 0.06 * Math.sin(clock * 1.7)) * (1 - thin.value)
      spillMaterial.opacity = (night ? 0.42 : 0.3) * breath
      hearthMaterial.opacity = (night ? 0.55 : 0.34) * breath
      const p = flag.geometry.attributes.position as BufferAttribute
      for (let i = 0; i < p.count; i++) {
        const x = rest.getX(i)
        p.setZ(i, Math.sin(x * 1.7 - clock * 4.2) * 0.16 * x)
        p.setY(i, rest.getY(i) * (1 - x * 0.17) - x * 0.06)
      }
      p.needsUpdate = true
    },
    dispose() {
      shade.dispose()
      glowMap.dispose()
    },
  }
}

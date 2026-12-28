/* The destination: a keep on a mountain, far enough off that the air itself hides it. */

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Palette } from './palette'
import { track } from './camera'
import { CASTLE, mix, rnd, smooth } from './path'

const PEAK = 62

/* How the castle comes and goes. A rumour through the trees, lost in the storm, plain from the
   summit, and nearer after that. T, haze on the stone, haze on the lit windows, halo. */
const CLARITY = [
  [0, 0.95, 0.97, 0],
  [4, 0.9, 0.9, 0.1],
  [8, 0.55, 0.35, 0.75],
  [14, 0.6, 0.5, 0.6],
  [18.5, 0.9, 0.85, 0.15],
  [22, 0.93, 0.85, 0.1],
  [27.4, 0.38, 0.15, 0.9],
  [36, 0.36, 0.12, 0.9],
  [47, 0.26, 0.06, 0.95],
  [58, 0.16, 0, 1],
]

/* Scene fog would erase anything this far away, so these materials carry their own air:
   `haze` thins as the traveller gets closer, and always pools around the mountain's foot. */
function airy(material: MeshLambertMaterial | MeshBasicMaterial, haze: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHaze = haze
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvUp = (modelMatrix * vec4(position, 1.0)).y;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;\nuniform float uHaze;')
      .replace(
        '#include <fog_fragment>',
        `float pool = 1.0 - smoothstep(${(CASTLE.y + 2).toFixed(1)}, ${(CASTLE.y + 40).toFixed(1)}, vUp);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, max(uHaze, pool));`,
      )
  }
}

function ridgeNoise(x: number, z: number) {
  let sum = 0,
    amp = 1,
    f = 0.034
  for (let o = 0; o < 4; o++) {
    const v =
      Math.sin(x * f + o * 1.7 + Math.sin(z * f * 0.8 + o) * 1.4) * Math.cos(z * f + o * 2.3)
    sum += (1 - Math.abs(v) * 2) * amp
    amp *= 0.5
    f *= 2.07
  }
  return sum
}

function mountainGeometry() {
  const size = 270,
    cells = 120
  const plane = new PlaneGeometry(size, size, cells, cells)
  plane.rotateX(-Math.PI / 2)
  const p = plane.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + (rnd(i) - 0.5) * 2,
      z = p.getZ(i) + (rnd(i + 0.4) - 0.5) * 2
    const r = Math.hypot(x, z * 0.92)
    const cone = Math.pow(Math.max(0, 1 - r / 130), 2.5)
    // crags fade out toward the flattened summit the walls stand on
    const rugged = smooth(8, 26, r) * (1 - smooth(70, 130, r))
    let y = PEAK * 1.34 * cone + ridgeNoise(x, z) * 10 * rugged
    // a second, lower shoulder keeps the silhouette from being a plain cone
    y += 24 * Math.exp(-(Math.pow((x + 8) / 30, 2) + Math.pow((z + 52) / 24, 2)))
    y += 15 * Math.exp(-(Math.pow((x - 4) / 34, 2) + Math.pow((z - 60) / 26, 2)))
    y = mix(PEAK, y, smooth(10, 19, r))
    p.setXYZ(i, x, y, z)
  }
  const g = plane.toNonIndexed()
  g.computeVertexNormals()
  // ink wash: ledges catch the light, faces stay dark
  const n = g.attributes.normal,
    shade = new Float32Array(n.count * 3)
  for (let i = 0; i < n.count; i++)
    shade.fill(
      mix(0.62, 1.42, smooth(0.58, 0.9, n.getY(i) + (rnd(i) - 0.5) * 0.08)),
      i * 3,
      i * 3 + 3,
    )
  g.setAttribute('color', new BufferAttribute(shade, 3))
  return g
}

type Part = BufferGeometry
const at = (g: Part, x: number, y: number, z: number) => g.translate(x, y, z)

function castleGeometry() {
  const stone: Part[] = [],
    roof: Part[] = [],
    light: Part[] = []

  const windowOn = (x: number, z: number, r: number, y: number, a: number, s = 1) => {
    const g = new BoxGeometry(0.12, 0.85 * s, 0.36 * s)
    g.translate(r, y, 0)
    g.rotateY(a)
    light.push(at(g, x, 0, z))
  }
  const tower = (x: number, z: number, r: number, h: number, cap: number) => {
    stone.push(at(new CylinderGeometry(r, r * 1.14, h, 14), x, h / 2, z))
    stone.push(at(new CylinderGeometry(r * 1.24, r, 0.9, 14), x, h - 0.1, z))
    stone.push(at(new CylinderGeometry(r * 1.24, r * 1.24, 0.5, 14), x, h + 0.55, z))
    roof.push(at(new ConeGeometry(r * 1.36, cap, 14), x, h + 0.8 + cap / 2, z))
    // windows face the road, which lies toward -x
    for (let y = h - 1.6, k = 0; y > 3.5; y -= 2.7, k++)
      windowOn(x, z, r * 1.06, y, Math.PI + (k % 2 ? 0.55 : -0.35))
  }
  const wall = (x0: number, z0: number, x1: number, z1: number, h: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      a = Math.atan2(-(z1 - z0), x1 - x0)
    const put = (g: Part, along: number, y: number) => {
      g.translate(along, y, 0)
      g.rotateY(a)
      stone.push(at(g, x0, 0, z0))
    }
    put(new BoxGeometry(len, h, 1.1), len / 2, h / 2)
    const teeth = Math.floor(len / 1.15)
    for (let i = 0; i < teeth; i++)
      put(new BoxGeometry(0.62, 0.75, 1.25), ((i + 0.5) / teeth) * len, h + 0.35)
  }

  // curtain wall, broad side to the road, with the gatehouse in the middle
  const ring: [number, number, number, number, number][] = [
    [-8, -11, 1.75, 9.5, 4.6],
    [-9.5, 11, 1.95, 11.5, 5.4],
    [8, 9.5, 1.6, 10, 4.4],
    [8, -10, 1.7, 12.5, 5],
  ]
  ring.forEach(([x, z, r, h, cap]) => tower(x, z, r, h, cap))
  ring.forEach(([x, z], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length]
    wall(x, z, x1, z1, 6)
  })
  tower(-9.9, -2.3, 1.15, 9, 3.4)
  tower(-10.1, 2.3, 1.15, 9, 3.4)
  stone.push(at(new BoxGeometry(2.4, 7.6, 4), -9.6, 3.8, 0))
  light.push(at(new BoxGeometry(0.2, 2.9, 1.7), -10.8, 1.45, 0))
  light.push(at(new CylinderGeometry(0.85, 0.85, 0.2, 16).rotateZ(Math.PI / 2), -10.8, 2.9, 0))

  // great hall and the keep, stepping up to one tall spire
  stone.push(at(new BoxGeometry(7, 10, 8.5), 1, 5, -2.2))
  const hall = new CylinderGeometry(0.01, 5.9, 4.4, 4, 1).rotateY(Math.PI / 4)
  hall.scale(0.95, 1, 1.12)
  roof.push(at(hall, 1, 12.2, -2.2))
  for (let k = -1; k <= 1; k++) windowOn(1, -2.2 + k * 2.3, 3.5, 7.3, Math.PI, 1.35)
  tower(-1.2, 3.9, 2.5, 21, 8.6)
  tower(2.4, 6.4, 1.35, 15.5, 5.2)
  tower(-2.6, -6.6, 1.5, 15, 5.8)
  tower(3.6, -5.2, 1.25, 18, 5.6)

  const flatten = (list: Part[]) =>
    mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))
  return { stone: flatten(stone), roof: flatten(roof), light: flatten(light) }
}

function haloTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,1)')
  r.addColorStop(0.35, 'rgba(255,255,255,0.42)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}

export function createCastle() {
  const group = new Group()
  group.position.copy(CASTLE)
  const haze = { value: 1 }
  const lampHaze = { value: 1 }

  const rock = new MeshLambertMaterial({ flatShading: true, vertexColors: true })
  const stone = new MeshLambertMaterial({ flatShading: true })
  const roof = new MeshLambertMaterial({ flatShading: true })
  const lamp = new MeshBasicMaterial()
  const cloth = new MeshLambertMaterial({ side: DoubleSide })
  ;[rock, stone, roof, cloth].forEach((m) => airy(m, haze))
  airy(lamp, lampHaze)

  group.add(new Mesh(mountainGeometry(), rock))

  const keep = new Group()
  keep.position.y = PEAK - 1.2
  keep.scale.setScalar(0.92)
  const parts = castleGeometry()
  keep.add(new Mesh(parts.stone, stone), new Mesh(parts.roof, roof), new Mesh(parts.light, lamp))

  // pennant on the tallest spire, rippling from the hoist outward
  const flag = new Mesh(new PlaneGeometry(4.6, 1.9, 14, 1), cloth)
  flag.geometry.translate(2.3, 0, 0)
  const rest = (flag.geometry.attributes.position as BufferAttribute).clone()
  flag.position.set(-1.2, 33.4, 3.9)
  flag.rotation.y = -Math.PI / 2 + 0.3
  const pole = new Mesh(new CylinderGeometry(0.09, 0.09, 5), roof)
  pole.position.set(-1.2, 32.2, 3.9)
  keep.add(flag, pole)
  group.add(keep)

  const haloMaterial = new SpriteMaterial({
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  const halo = new Sprite(haloMaterial)
  halo.position.set(26, PEAK + 14, 0)
  halo.scale.setScalar(130)
  group.add(halo)

  const glow = new Color()
  let glowPower = 0

  return {
    group,
    paint(p: Palette) {
      rock.color.set(p.mountain)
      stone.color.set(p.stone)
      roof.color.set(p.roof)
      cloth.color.set(p.warm)
      glow.set(p.glow)
      lamp.color.copy(glow)
      haloMaterial.color.copy(glow)
      glowPower = p.glowPower
    },
    update(time: number, T: number) {
      haze.value = track(CLARITY, 1, T)
      lampHaze.value = track(CLARITY, 2, T)
      haloMaterial.opacity = glowPower * track(CLARITY, 3, T) * (0.96 + 0.04 * Math.sin(time))
      const p = flag.geometry.attributes.position as BufferAttribute
      for (let i = 0; i < p.count; i++) {
        const x = rest.getX(i)
        p.setZ(i, Math.sin(x * 1.7 - time * 4.2) * 0.16 * x)
        p.setY(i, rest.getY(i) * (1 - x * 0.17) - x * 0.06)
      }
      p.needsUpdate = true
    },
  }
}

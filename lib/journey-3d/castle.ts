/* The destination: a keep on a mountain, far enough off that the air itself hides it. Through
   chapter two its windows are lit one at a time, a wing for every role, while lanterns climb the
   road to its gate. One window has been burning all along. */

import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Sprite,
  SpriteMaterial,
  Vector2,
  type Material,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { track } from './camera'
import { PEAK, canopy, mountainFall, mountainGeometry, roadUp } from './mountain'
import type { Palette } from './palette'
import { CASTLE, mix, rnd, smooth } from './path'
import { WORLD, flowing, patch } from './shader'
import { softDisc } from './water'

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
  [58, 0.17, 0.02, 1],
  [78, 0.1, 0, 1],
]

/* Scene fog would erase anything this far away, so these materials carry their own air:
   `haze` thins as the traveller gets closer, and always pools around the mountain's foot and
   outskirts, so nothing on its far side is left floating above the mist. */
function airy(material: Material, haze: { value: number }) {
  patch(material, 'airy', (shader) => {
    shader.uniforms.uHaze = haze
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;\nvarying float vOut;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { ${WORLD} vUp = placed.y;
          vOut = length(placed.xz - vec2(${CASTLE.x.toFixed(1)}, ${CASTLE.z.toFixed(1)})); }`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vUp;\nvarying float vOut;\nuniform float uHaze;',
      )
      .replace(
        '#include <fog_fragment>',
        `float pool = 1.0 - smoothstep(${(CASTLE.y + 2).toFixed(1)}, ${(CASTLE.y + 40).toFixed(1)}, vUp);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, max(uHaze, max(pool, smoothstep(52.0, 88.0, vOut))));`,
      )
  })
}

/* When each part of the castle is lit, in story time: beats of lib/journey-beats.ts. */
const WINGS = {
  always: [-9, -9],
  intern: [37.2, 39.8], // the gatehouse and the front towers
  onJob: [41.2, 45], // the far towers
  trainee: [47, 51], // the great hall
  award: [53.4, 55], // a tower of its own beside it
  associate: [57.6, 61], // the keep
  courses: [63.6, 65], // and the turrets that hang from it
  azure: [72.8, 74.2],
  future: [76.5, 77.6], // the lantern room at its top
}
type Wing = keyof typeof WINGS
const ROAD_LIT = [36.6, 52.5]

/* Lamps carry the moment they are lit, and flare for an instant when it comes. */
function lit(material: Material, now: { value: number }, dark: { value: Color }) {
  patch(material, 'lit', (shader) => {
    shader.uniforms.uNow = now
    shader.uniforms.uDark = dark
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float litAt;\nvarying float vLit;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = litAt;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vLit;\nuniform float uNow;\nuniform vec3 uDark;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float on = smoothstep(vLit, vLit + 0.3, uNow);
        float flare = on * (1.0 - smoothstep(vLit + 0.3, vLit + 1.1, uNow));
        diffuseColor.rgb = mix(uDark, diffuseColor.rgb * (1.0 + 0.5 * flare), on);
        #ifdef USE_POINTS_LIT
          diffuseColor.a *= on * (1.0 + 0.8 * flare);
        #endif`,
      )
  })
}
const stamp = (g: BufferGeometry, T: number) =>
  g.setAttribute(
    'litAt',
    new BufferAttribute(new Float32Array(g.attributes.position.count).fill(T), 1),
  )

type Part = BufferGeometry
const at = (g: Part, x: number, y: number, z: number) => g.translate(x, y, z)

/* Roofs flare at the eaves, as steep old roofs do. */
const spire = (r: number, h: number, sides = 14) =>
  new LatheGeometry(
    [
      [0.0001, 0],
      [1.16, -0.02],
      [1, 0.07],
      [0.68, 0.32],
      [0.36, 0.64],
      [0.13, 0.88],
      [0.0001, 1],
    ].map(([x, y]) => new Vector2(x * r, y * h)),
    sides,
  )

function castleGeometry() {
  const stone: Part[] = [],
    roof: Part[] = [],
    cloth: Part[] = [],
    windows: { g: Part; wing: Wing; y: number }[] = []

  const windowOn = (x: number, z: number, r: number, y: number, a: number, wing: Wing, s = 1) => {
    // an arched light: a tall pane and a round head
    const pane = new BoxGeometry(0.14, 0.95 * s, 0.5 * s)
    const arch = new CylinderGeometry(0.25 * s, 0.25 * s, 0.14, 10).rotateZ(Math.PI / 2)
    arch.translate(0, 0.475 * s, 0)
    const g = mergeGeometries([pane.toNonIndexed(), arch.toNonIndexed()])
    g.translate(r, y, 0)
    g.rotateY(a)
    windows.push({ g: at(g, x, 0, z), wing, y: y + rnd(windows.length) * 1.5 })
  }
  const tower = (x: number, z: number, r: number, h: number, cap: number, wing: Wing, y0 = 0) => {
    const tall = h - y0
    stone.push(at(new CylinderGeometry(r, r * (y0 ? 1 : 1.16), tall, 14), x, y0 + tall / 2, z))
    if (y0) stone.push(at(new CylinderGeometry(r, r * 0.25, r * 1.5, 14), x, y0 - r * 0.74, z))
    // corbelled gallery with its own battlements
    stone.push(at(new CylinderGeometry(r * 1.26, r, 0.9, 14), x, h - 0.1, z))
    stone.push(at(new CylinderGeometry(r * 1.26, r * 1.26, 0.5, 14), x, h + 0.55, z))
    const teeth = Math.max(7, Math.round(r * 6))
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * Math.PI * 2
      const g = new BoxGeometry(0.26, 0.55, ((Math.PI * 2 * r * 1.26) / teeth) * 0.56)
      stone.push(at(g.translate(r * 1.2, 0, 0).rotateY(a), x, h + 1, z))
    }
    roof.push(at(spire(r * 1.16, cap), x, h + 0.75, z))
    roof.push(at(new CylinderGeometry(0.05, 0.07, 1.1, 5), x, h + 0.75 + cap + 0.3, z))
    // string courses
    for (let y = y0 + 4.6; y < h - 2; y += 4.8)
      stone.push(at(new CylinderGeometry(r * 1.1, r * 1.13, 0.26, 14), x, y, z))
    // windows face the road, which lies toward -x
    for (let y = h - 1.7, k = 0; y > y0 + (y0 ? 0.8 : 3.4); y -= 2.7, k++)
      windowOn(x, z, r * 1.06, y, Math.PI + (k % 2 ? 0.55 : -0.35), wing)
  }
  const wall = (x0: number, z0: number, x1: number, z1: number, h: number, foot = 0) => {
    const len = Math.hypot(x1 - x0, z1 - z0),
      a = Math.atan2(-(z1 - z0), x1 - x0)
    const put = (g: Part, along: number, y: number, out = 0) => {
      g.translate(along, y, out)
      g.rotateY(a)
      stone.push(at(g, x0, 0, z0))
    }
    put(new BoxGeometry(len, h - foot, 1.1), len / 2, (h + foot) / 2)
    put(new BoxGeometry(len, 0.3, 1.45), len / 2, h - 0.2)
    const teeth = Math.floor(len / 1.15)
    for (let i = 0; i < teeth; i++)
      put(new BoxGeometry(0.62, 0.75, 1.25), ((i + 0.5) / teeth) * len, h + 0.35)
    for (let i = 1; i < len / 3.6 - 0.5; i++)
      for (const side of [-1, 1])
        put(
          new BoxGeometry(0.7, (h - foot) * 0.72, 0.7),
          i * 3.6,
          foot + (h - foot) * 0.36,
          side * 0.8,
        )
  }

  // curtain wall, broad side to the road, with the gatehouse in the middle
  const ring: [number, number, number, number, number, Wing][] = [
    [-8, -11, 1.75, 9.5, 4.8, 'intern'],
    [-9.5, 11, 1.95, 11.5, 5.8, 'intern'],
    [8, 9.5, 1.6, 12.5, 4.8, 'onJob'],
    [8, -10, 1.7, 14.5, 5.6, 'onJob'],
  ]
  ring.forEach(([x, z, r, h, cap, wing]) => tower(x, z, r, h, cap, wing))
  ring.forEach(([x, z], i) => {
    const [x1, z1] = ring[(i + 1) % ring.length]
    wall(x, z, x1, z1, 6)
  })
  // an outer ward, a step down the rock on either hand of the road
  wall(-14, 5.6, -11, 15.5, 2.4, -6)
  wall(-11, 15.5, 2, 17.5, 2.6, -6)
  wall(-12.4, -5.6, -10.5, -15.2, 2, -6)
  wall(-10.5, -15.2, 2, -16.4, 2.4, -6)
  tower(-11.3, 15.6, 1.35, 5.2, 3.3, 'intern', -4)
  tower(-10.8, -15.2, 1.25, 4.6, 3.1, 'intern', -4)

  tower(-9.9, -2.5, 1.2, 9.4, 3.8, 'intern')
  tower(-10.1, 2.5, 1.2, 9.4, 3.8, 'intern')
  stone.push(at(new BoxGeometry(2.4, 7.6, 4), -9.6, 3.8, 0))
  windows.push({
    g: at(new BoxGeometry(0.2, 2.9, 1.7).toNonIndexed(), -10.8, 1.45, 0),
    wing: 'always',
    y: 0,
  })
  windows.push({
    g: at(
      new CylinderGeometry(0.85, 0.85, 0.2, 16).rotateZ(Math.PI / 2).toNonIndexed(),
      -10.8,
      2.9,
      0,
    ),
    wing: 'always',
    y: 0,
  })
  // banners in the scarf's own red, either side of the gate
  for (const z of [-5.6, 5.6]) cloth.push(at(new BoxGeometry(0.12, 3.6, 1.3), -10.15, 3.7, z))

  // great hall, buttressed, stepping up to the keep and its lantern room
  stone.push(at(new BoxGeometry(7, 10, 8.5), 1, 5, -2.2))
  for (let k = 0; k < 4; k++) {
    const z = -2.2 + (k - 1.5) * 2.7
    stone.push(at(new BoxGeometry(1, 8.6, 0.6), -2.8, 4.3, z))
    stone.push(at(spire(0.42, 1.8, 6), -2.95, 8.6, z))
  }
  const hall = new CylinderGeometry(0.01, 5.9, 4.8, 4, 1).rotateY(Math.PI / 4)
  roof.push(at(hall.scale(0.95, 1, 1.12), 1, 12.4, -2.2))
  for (let k = -1; k <= 1; k++)
    for (const y of [4.4, 7.6]) windowOn(1, -2.2 + k * 2.7, 3.55, y, Math.PI, 'trainee', 1.4)
  tower(2.4, 6.4, 1.35, 16.5, 5.6, 'trainee')
  tower(-2.6, -7, 1.45, 15.5, 6, 'trainee')
  tower(3.8, -5.4, 1.3, 20, 6, 'award')
  tower(-1.2, 3.9, 2.5, 21, 3.4, 'associate')
  tower(-3.3, 2.1, 0.85, 17.4, 3.4, 'courses', 13.4)
  tower(-2.6, 6.2, 0.8, 15.6, 3.2, 'azure', 12)
  tower(-1.2, 3.9, 1.5, 27.2, 7.4, 'future', 22)
  // a high passage from the keep across to the hall tower
  stone.push(at(new BoxGeometry(1, 1.1, 8.4), 0.4, 14.4, -0.8))
  // the light that was always on
  windowOn(-1.2, 3.9, 2.66, 16.2, Math.PI + 0.08, 'always', 1.25)

  // weathering: dark and green at the foot, sun-bleached at the top
  const flatten = (list: Part[]) => {
    const g = mergeGeometries(list.map((one) => (one.index ? one.toNonIndexed() : one)))
    const p = g.attributes.position
    const tones = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3
      const up = smooth(-3, 9, y),
        b = mix(0.9, 1.08, rnd(i * 0.37))
      for (let k = 0; k < 3; k++)
        tones.set([mix(0.55, 1, up) * b, mix(0.68, 1, up) * b, mix(0.45, 1, up) * b], (i + k) * 3)
    }
    g.setAttribute('color', new BufferAttribute(tones, 3))
    return g
  }
  // light each wing from the ground up
  for (const wing of Object.keys(WINGS) as Wing[]) {
    const own = windows.filter((w) => w.wing === wing).sort((a, b) => a.y - b.y)
    const [from, to] = WINGS[wing]
    own.forEach(({ g }, i) => stamp(g, mix(from, to, i / Math.max(1, own.length - 1))))
  }
  return {
    stone: flatten(stone),
    roof: flatten(roof),
    cloth: mergeGeometries(cloth),
    light: mergeGeometries(windows.map((w) => w.g)),
  }
}

export function createCastle(time: { value: number }, heavy: boolean) {
  const group = new Group()
  group.position.copy(CASTLE)
  const haze = { value: 1 },
    lampHaze = { value: 1 },
    now = { value: 0 },
    unlit = { value: new Color() }

  const rock = new MeshLambertMaterial({ flatShading: true, vertexColors: true })
  const stone = new MeshLambertMaterial({ flatShading: true, vertexColors: true })
  const roof = new MeshLambertMaterial({ flatShading: true, vertexColors: true })
  const lamp = new MeshBasicMaterial()
  const cloth = new MeshLambertMaterial({ side: DoubleSide })
  const tops = new MeshLambertMaterial({ flatShading: true })
  const parapet = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  const water = new MeshBasicMaterial({ transparent: true, depthWrite: false, side: DoubleSide })
  flowing(water, time, 5)
  ;[rock, stone, roof, cloth, tops, parapet, water].forEach((m) => airy(m, haze))
  lit(lamp, now, unlit)
  airy(lamp, lampHaze)

  /* ---------- the mountain and the road up it ---------- */
  const road = roadUp()
  const lightAt = (t: number) => mix(ROAD_LIT[0], ROAD_LIT[1], t)
  road.lamps.forEach((g, i) => stamp(g, lightAt(road.lights[i].t)))
  const fall = new Mesh(mountainFall(), water)
  group.add(
    new Mesh(mountainGeometry(), rock),
    new Mesh(road.wall, parapet),
    new Mesh(mergeGeometries(road.lamps), lamp),
    canopy(tops, heavy ? 950 : 480),
    fall,
  )

  // a soft bloom round each lantern
  const glowMap = softDisc()
  const bloom = new BufferGeometry().setFromPoints(road.lights.map((l) => l.at))
  bloom.setAttribute(
    'litAt',
    new BufferAttribute(new Float32Array(road.lights.map((l) => lightAt(l.t))), 1),
  )
  const bloomMaterial = new PointsMaterial({
    size: 7,
    map: glowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.6,
  })
  bloomMaterial.defines = { USE_POINTS_LIT: '' }
  lit(bloomMaterial, now, unlit)
  // it thins with the haze rather than whitening
  patch(bloomMaterial, 'thin', (shader) => {
    shader.uniforms.uHaze = lampHaze
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uHaze;')
      .replace('#include <fog_fragment>', 'gl_FragColor.a *= 1.0 - uHaze;')
  })
  const blooms = new Points(bloom, bloomMaterial)
  blooms.renderOrder = 3
  group.add(blooms)

  /* ---------- the castle ---------- */
  const keep = new Group()
  keep.position.y = PEAK - 1.2
  keep.scale.setScalar(0.92)
  const parts = castleGeometry()
  keep.add(
    new Mesh(parts.stone, stone),
    new Mesh(parts.roof, roof),
    new Mesh(parts.cloth, cloth),
    new Mesh(parts.light, lamp),
  )

  // pennant on the tallest spire, rippling from the hoist outward
  const flag = new Mesh(new PlaneGeometry(4.6, 1.9, 14, 1), cloth)
  flag.geometry.translate(2.3, 0, 0)
  const rest = (flag.geometry.attributes.position as BufferAttribute).clone()
  flag.position.set(-1.2, 38.4, 3.9)
  flag.rotation.y = -Math.PI / 2 + 0.3
  const pole = new Mesh(new CylinderGeometry(0.09, 0.09, 5), cloth)
  pole.position.set(-1.2, 37, 3.9)
  keep.add(flag, pole)
  group.add(keep)

  const haloMaterial = new SpriteMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  const halo = new Sprite(haloMaterial)
  halo.position.set(26, PEAK + 14, 0)
  group.add(halo)

  let glowPower = 0

  return {
    group,
    paint(p: Palette, dark: boolean) {
      rock.color.set(p.mountain)
      tops.color.set(p.canopy)
      stone.color.set(p.keep)
      parapet.color.set(p.keep)
      roof.color.set(p.roof)
      cloth.color.set(p.warm)
      water.color.set(p.water)
      lamp.color.set(p.glow)
      unlit.value.set(p.roof).multiplyScalar(0.45)
      bloomMaterial.color.set(p.glow)
      bloomMaterial.blending = dark ? AdditiveBlending : NormalBlending
      haloMaterial.color.set(p.glow)
      glowPower = p.glowPower
    },
    update(clock: number, T: number) {
      now.value = T
      haze.value = track(CLARITY, 1, T)
      lampHaze.value = track(CLARITY, 2, T)
      haloMaterial.opacity = glowPower * track(CLARITY, 3, T) * (0.96 + 0.04 * Math.sin(clock))
      halo.scale.setScalar(mix(118, 150, smooth(37, 57, T))) // as more of it is lit
      const p = flag.geometry.attributes.position as BufferAttribute
      for (let i = 0; i < p.count; i++) {
        const x = rest.getX(i)
        p.setZ(i, Math.sin(x * 1.7 - clock * 4.2) * 0.16 * x)
        p.setY(i, rest.getY(i) * (1 - x * 0.17) - x * 0.06)
      }
      p.needsUpdate = true
    },
  }
}

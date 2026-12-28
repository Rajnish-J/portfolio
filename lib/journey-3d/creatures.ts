/* Company on the road: white egrets turning over the valley, and blue butterflies by the trail that
   lift away as the traveller comes up. */

import {
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Mood } from './moods'
import { CASTLE, damp, mix, paced, rnd, roadAt, roadPoint, smooth } from './path'
import { patch } from './shader'
import { DOWNWIND, gustAt } from './wind'

/* One side of a butterfly, fore wing and hind wing, dark along the edges. +x is forward, and it
   reaches out along +z. */
function petals() {
  const WINGS = [
    [
      [0.006, 0.004],
      [0.06, 0.03],
      [0.092, 0.072],
      [0.099, 0.112],
      [0.082, 0.134],
      [0.044, 0.118],
      [0.012, 0.088],
    ],
    [
      [0, 0.004],
      [0.008, 0.06],
      [-0.012, 0.096],
      [-0.044, 0.104],
      [-0.074, 0.086],
      [-0.08, 0.05],
      [-0.044, 0.014],
    ],
  ]
  const at: number[] = [],
    tone: number[] = []
  const put = ([x, z]: number[], lift: number, shade: number) => {
    at.push(x, lift, z)
    tone.push(shade, shade, shade)
  }
  WINGS.forEach((edge, k) => {
    const n = edge.length
    const mid = edge.reduce((sum, p) => [sum[0] + p[0] / n, sum[1] + p[1] / n], [0, 0])
    const inner = edge.map((p) => [mix(mid[0], p[0], 0.74), mix(mid[1], p[1], 0.74)])
    const lift = k * -0.002
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      for (const p of [mid, inner[i], inner[j]]) put(p, lift, 1)
      put(inner[i], lift, 1)
      put(edge[i], lift, 0.1)
      put(edge[j], lift, 0.1)
      put(inner[i], lift, 1)
      put(edge[j], lift, 0.1)
      put(inner[j], lift, 1)
    }
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(at, 3))
  g.setAttribute('color', new Float32BufferAttribute(tone, 3))
  g.computeVertexNormals()
  return g
}

/* ---------- egrets ----------
   +x is forward. The wings are bent in the vertex shader, at the shoulder and again at the wrist,
   by two angles that each bird carries. */

const FLOCK = 11

function egret() {
  const parts: BufferGeometry[] = []
  const add = (g: BufferGeometry, tone: (x: number, z: number) => number[], wing = 0) => {
    const one = g.index ? g.toNonIndexed() : g
    one.deleteAttribute('uv')
    const p = one.attributes.position
    const colour = new Float32Array(p.count * 3),
      reach = new Float32Array(p.count)
    for (let i = 0; i < p.count; i++) {
      colour.set(tone(p.getX(i), p.getZ(i)), i * 3)
      reach[i] = wing * Math.abs(p.getZ(i))
    }
    one.setAttribute('color', new BufferAttribute(colour, 3))
    one.setAttribute('reach', new BufferAttribute(reach, 1))
    parts.push(one)
  }
  const white = () => [1, 1, 1]
  // body, the neck folded back on itself, bill, legs trailing
  add(new SphereGeometry(0.1, 9, 7).scale(2.5, 0.95, 0.9), white)
  add(new SphereGeometry(0.055, 7, 6).scale(1.9, 1.1, 0.9).translate(0.25, 0.035, 0), white)
  add(new SphereGeometry(0.042, 7, 6).scale(1.35, 1, 0.9).translate(0.37, 0.055, 0), white)
  add(new ConeGeometry(0.018, 0.17, 5).rotateZ(-Math.PI / 2).translate(0.5, 0.048, 0), () => [
    0.95, 0.6, 0.14,
  ])
  add(
    new ConeGeometry(0.075, 0.26, 5)
      .rotateZ(Math.PI / 2)
      .scale(1, 0.3, 1)
      .translate(-0.33, 0, 0),
    white,
  )
  for (const z of [-0.018, 0.018])
    add(
      new CylinderGeometry(0.008, 0.006, 0.36, 4).rotateZ(Math.PI / 2).translate(-0.5, -0.02, z),
      () => [0.1, 0.1, 0.1],
    )
  // one wing: where its front and back edges run, from the shoulder out to the last feather
  const EDGES = [
    // out, front, back
    [0.04, 0.15, -0.15],
    [0.2, 0.19, -0.17],
    [0.4, 0.2, -0.15],
    [0.55, 0.17, -0.15],
    [0.7, 0.1, -0.16],
    [0.84, 0, -0.19],
    [0.94, -0.12, -0.21],
  ]
  for (const side of [-1, 1]) {
    const points: number[] = []
    for (let i = 0; i < EDGES.length - 1; i++) {
      const [z0, a0, b0] = EDGES[i],
        [z1, a1, b1] = EDGES[i + 1]
      // cambered: the middle of it stands higher than either edge
      const row = (z: number, a: number, b: number) => [
        [a, 0.02, z * side],
        [mix(a, b, 0.35), 0.05, z * side],
        [b, 0.012, z * side],
      ]
      const [p, q] = [row(z0, a0, b0), row(z1, a1, b1)]
      for (const k of [0, 1]) {
        const quad = [p[k], p[k + 1], q[k], q[k], p[k + 1], q[k + 1]]
        points.push(...(side > 0 ? quad : quad.reverse()).flat())
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(points, 3))
    g.computeVertexNormals()
    // greyer toward the trailing edge, where the light comes through between the feathers
    add(g, (x) => (x < -0.1 ? [0.8, 0.82, 0.84] : [1, 1, 1]), side)
  }
  return mergeGeometries(parts)
}

function createFlock() {
  const g = egret()
  const beats = new InstancedBufferAttribute(new Float32Array(FLOCK * 2), 2)
  g.setAttribute('beat', beats)
  const material = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  patch(material, 'flying', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float reach;\nattribute vec2 beat;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        if (reach != 0.0) {
          float out0 = min(abs(reach), 0.42), out1 = abs(reach) - out0;
          transformed.y += out0 * sin(beat.x) + out1 * sin(beat.y);
          transformed.z = sign(reach) * (out0 * cos(beat.x) + out1 * cos(beat.y));
          transformed.x -= out1 * 0.35 * abs(beat.y - beat.x);
        }`,
      )
  })
  const mesh = new InstancedMesh(g, material, FLOCK)
  mesh.frustumCulled = false
  const bird = new Object3D(),
    ahead = new Vector3()
  /* They keep company with the traveller over the valley, well out in front of the lens; then, as
     the palace comes near, they are the birds that go round its towers. */
  const over = (i: number, t: number, walker: Vector3, home: number, up: number, v: Vector3) => {
    const own = rnd(i * 3.3)
    const a = t * 0.1 + i * 0.17 + rnd(i) * 0.4,
      b = t * 0.075 + (i % 3) * 2.1 + i * 0.12
    v.set(
      walker.x + 68 + Math.cos(a) * (27 + own * 9),
      walker.y + 17 + rnd(i * 5) * 7 + Math.sin(a * 2 + i) * 1.6,
      walker.z + 9 + Math.sin(a) * (17 + own * 8),
    )
    if (home > 0) {
      const r = 35 + own * 12
      ahead.set(
        CASTLE.x + 4 + Math.cos(b) * r,
        CASTLE.y + 33 + rnd(i * 5) * 13 + Math.sin(b * 2 + i) * 2,
        CASTLE.z + Math.sin(b) * r,
      )
      v.lerp(ahead, home)
    }
    v.y += up
    return v
  }
  const here = new Vector3(),
    next = new Vector3()
  return {
    mesh,
    paint(dark: boolean) {
      material.color.set(dark ? '#8fa3a8' : '#f6f4ea')
    },
    update(s: number, walker: Vector3, mood: Mood, time: number) {
      // they go to ground when it rains, and are first seen, small, as the road opens
      const out = 1 - smooth(0.05, 0.5, mood.rain)
      const size = smooth(0, 0.3, out) * smooth(paced(10), paced(26), s)
      mesh.visible = size > 0.01
      if (!mesh.visible) return
      const home = smooth(roadAt(40), roadAt(56), s)
      for (let i = 0; i < FLOCK; i++) {
        over(i, time, walker, home, (1 - out) * 26, here)
        over(i, time + 0.5, walker, home, (1 - out) * 26, next).sub(here)
        const level = Math.hypot(next.x, next.z)
        bird.position.copy(here)
        // into the turn, and nose a little up or down as it climbs or drops
        bird.rotation.set(
          -0.22,
          Math.atan2(-next.z, next.x),
          Math.atan2(next.y, level) * 0.7,
          'YXZ',
        )
        bird.scale.setScalar(size * mix(1.05, 1.35, rnd(i * 7)))
        bird.updateMatrix()
        mesh.setMatrixAt(i, bird.matrix)
        // some slow beats, then a glide; the tips follow after
        const work = smooth(-0.35, 0.35, Math.sin(time * 0.55 + i * 1.7)),
          at = time * 6.2 + i * 2.3
        beats.setXY(
          i,
          0.12 + Math.sin(at) * 0.55 * work,
          0.02 + Math.sin(at - 0.9) * 0.8 * work - 0.1 * (1 - work),
        )
      }
      mesh.instanceMatrix.needsUpdate = beats.needsUpdate = true
    },
  }
}

export function createCreatures() {
  const group = new Group()
  const pair = (geometry: BufferGeometry, material: MeshLambertMaterial) => {
    const body = new Group()
    const wings = [1, -1].map((side) => {
      const m = new Mesh(geometry, material)
      m.scale.z = side
      body.add(m)
      return m
    })
    group.add(body)
    return { body, wings }
  }

  const flock = createFlock()
  group.add(flock.mesh)

  const morpho = new MeshLambertMaterial({ side: DoubleSide, vertexColors: true })
  const petal = petals()
  const HAUNTS = [5, 11, 19, 27, 49, 97, 118, 146, 171, 217, 262].map(paced)
  const flies = HAUNTS.map((s, i) => ({
    ...pair(petal, morpho),
    i,
    s,
    home: roadPoint(s, i % 3 === 2 ? 1.5 : -1.35),
    startled: 0,
  }))

  const ahead = new Vector3(),
    to = new Vector3()
  return {
    group,
    paint(dark: boolean) {
      flock.paint(dark)
      morpho.color.set(dark ? '#5c93c9' : '#3b8fd6')
      morpho.emissive.set(dark ? '#16365a' : '#0b3a66')
    },
    update(s: number, walker: Vector3, mood: Mood, time: number, dt: number) {
      flock.update(s, walker, mood, time)

      flies.forEach((fly) => {
        const { body, wings, i, home } = fly
        const near = Math.abs(s - fly.s)
        const here = (1 - smooth(15, 26, near)) * (1 - smooth(0.05, 0.3, mood.rain))
        body.visible = here > 0.01
        if (!body.visible) return
        body.scale.setScalar(here)
        const shove = gustAt(home.x, home.z, time) * mood.wind
        fly.startled = damp(fly.startled, near < 2.2 ? 1 : 0, near < 2.2 ? 2.2 : 0.5, dt)
        const t = time * mix(0.6, 1, rnd(i)) + i * 9
        to.set(
          home.x + Math.sin(t * 0.7) * 0.9 + Math.sin(t * 2.3) * 0.2 + DOWNWIND.x * shove * 0.5,
          home.y + 0.95 + Math.sin(t * 1.1) * 0.35 + Math.sin(t * 3.7) * 0.1 + fly.startled * 1.5,
          home.z + Math.cos(t * 0.6) * 0.6 - fly.startled * 0.7 + DOWNWIND.z * shove * 0.5,
        )
        ahead.subVectors(to, body.position)
        if (ahead.lengthSq() > 1e-7) body.rotation.y = Math.atan2(-ahead.z, ahead.x)
        body.position.copy(to)
        body.rotation.z = 0.3
        const flap = 0.25 + Math.abs(Math.sin(time * 8 + i)) * 1.05
        wings.forEach((w, k) => (w.rotation.x = (k ? 1 : -1) * flap))
      })
    },
  }
}

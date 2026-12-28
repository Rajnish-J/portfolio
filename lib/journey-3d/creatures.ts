/* Company on the road: a flock turning over the valley, and blue butterflies by the trail that
   lift away as the traveller comes up. */

import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  Vector3,
} from 'three'
import type { Mood } from './moods'
import { damp, mix, paced, rnd, roadPoint, smooth } from './path'
import { DOWNWIND, gustAt } from './wind'

const wing = (points: number[]) => {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.computeVertexNormals()
  return g
}

export function createCreatures() {
  const group = new Group()
  const pair = (geometry: BufferGeometry, material: MeshBasicMaterial | MeshLambertMaterial) => {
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

  /* +x forward, one wing toward +z */
  const feather = new MeshBasicMaterial({ side: DoubleSide })
  const birdWing = wing([
    0.42, 0, 0, -0.34, 0, 0, 0.12, 0.05, 0.62, 0.12, 0.05, 0.62, -0.34, 0, 0, -0.12, 0.02, 1.35,
  ])
  // the whole flock is one thing to draw; these only work out where each wing goes
  const birds = Array.from({ length: 11 }, (_, i) => {
    const body = new Group()
    const wings = [1, -1].map((side) => {
      const w = new Object3D()
      w.scale.z = side
      body.add(w)
      return w
    })
    return { body, wings, i }
  })
  const flock = new InstancedMesh(birdWing, feather, birds.length * 2)
  flock.frustumCulled = false
  group.add(flock)

  const morpho = new MeshLambertMaterial({ side: DoubleSide })
  const petal = wing([
    0, 0, 0, 0.075, 0, 0.1, -0.012, 0, 0.115, 0, 0, 0, -0.012, 0, 0.115, -0.085, 0, 0.062,
  ])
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
      feather.color.set(dark ? '#0a1514' : '#4a5a45')
      morpho.color.set(dark ? '#5c93c9' : '#3b8fd6')
      morpho.emissive.set(dark ? '#16365a' : '#0b3a66')
    },
    update(s: number, walker: Vector3, mood: Mood, time: number, dt: number) {
      // the flock circles out over the valley, and goes to ground when it rains
      const out = 1 - smooth(0.05, 0.5, mood.rain)
      // they come over the trees as the road opens, small at first
      const here = smooth(0, 0.3, out) * smooth(paced(10), paced(26), s)
      flock.visible = here > 0.01
      birds.forEach(({ body, wings, i }) => {
        if (!flock.visible) return
        body.scale.setScalar(here)
        const at = (t: number, v: Vector3) => {
          const a = t * 0.13 + i * 0.16 + rnd(i) * 0.5,
            r = 21 + rnd(i * 3) * 9
          return v.set(
            walker.x + 46 + Math.cos(a) * r * 1.5,
            walker.y + 17 + rnd(i * 5) * 6 + Math.sin(a * 2 + i) * 2 + (1 - out) * 26,
            walker.z - 7 + Math.sin(a) * r,
          )
        }
        at(time, body.position)
        at(time + 0.4, ahead).sub(body.position)
        body.rotation.set(0, Math.atan2(-ahead.z, ahead.x), 0)
        // a few beats, then a glide
        const beat = smooth(-0.2, 0.5, Math.sin(time * 0.7 + i * 1.3))
        const flap = Math.sin(time * 9 + i * 2) * 0.62 * beat + 0.16
        wings.forEach((w, k) => (w.rotation.x = (k ? 1 : -1) * flap))
        body.updateMatrixWorld()
        wings.forEach((w, k) => flock.setMatrixAt(i * 2 + k, w.matrixWorld))
      })
      flock.instanceMatrix.needsUpdate = true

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

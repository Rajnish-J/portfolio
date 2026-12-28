/* Puts a model together from simple solids and hands it back as one mesh for each material, so that
   a bicycle of forty pieces is drawn in three goes. */

import {
  type BufferGeometry,
  CylinderGeometry,
  Euler,
  Group,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Triple = [number, number, number]

export function assembly() {
  const parts = new Map<Material, BufferGeometry[]>()
  const kit = {
    add(material: Material, geometry: BufferGeometry, at: Triple = [0, 0, 0], turn?: Triple) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry
      // only what every solid has in common can be merged
      for (const name of Object.keys(g.attributes))
        if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
      if (turn) g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(...turn)))
      g.translate(...at)
      parts.set(material, [...(parts.get(material) ?? []), g])
      return kit
    },
    /* A straight rod from one point to another. */
    rod(material: Material, a: Triple, b: Triple, radius: number, sides = 7) {
      const from = new Vector3(...a),
        along = new Vector3(...b).sub(from)
      const g = new CylinderGeometry(radius, radius, along.length(), sides)
      const middle = from.addScaledVector(along, 0.5)
      g.applyMatrix4(
        new Matrix4().makeRotationFromQuaternion(
          new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize()),
        ),
      )
      return kit.add(material, g, [middle.x, middle.y, middle.z])
    },
    build(into = new Group(), shaded = true) {
      parts.forEach((list, material) => {
        const mesh = new Mesh(mergeGeometries(list), material)
        mesh.castShadow = true
        mesh.receiveShadow = shaded
        into.add(mesh)
      })
      return into
    },
  }
  return kit
}

/* The same models as they stand at this moment, `within` the group they are in: one mesh for each
   material, for things that are often seen and seldom move. */
export function frozen(models: Object3D[], within: Object3D) {
  within.updateWorldMatrix(true, true)
  const home = within.matrixWorld.clone().invert(),
    parts = new Map<Material, BufferGeometry[]>()
  for (const model of models)
    model.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const g = (o.geometry as BufferGeometry).clone()
      g.applyMatrix4(new Matrix4().multiplyMatrices(home, o.matrixWorld))
      parts.set(o.material, [...(parts.get(o.material) ?? []), g])
    })
  const group = new Group()
  parts.forEach((list, material) => {
    const mesh = new Mesh(mergeGeometries(list), material)
    mesh.castShadow = true
    group.add(mesh)
  })
  return group
}

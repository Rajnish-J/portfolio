/* The traveller in the flesh: a body, clothes, hair and hat baked by scripts/build-traveller into
   public/journey/traveller. How he moves is not here. traveller.ts works that out, joint by joint,
   and every frame `follow` puts the bones where it says.

   - He is kept as a man and as a boy, point for point the same, and `grow` mixes the two.
   - One pair of trousers does for shorts, and one shirt for short sleeves: cloth past the hem is
     not drawn, and the skin under it is.
   - `along` is what the hems go by: 0 at the elbow or the knee, 1 at the wrist or the ankle. On
     the hair it is how far a lock stands above the hat's brim. */

import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshLambertMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Skeleton,
  SkinnedMesh,
  Texture,
  Vector3,
  type Object3D,
} from 'three'
import type { Palette } from './palette'
import { mix, smooth } from './path'
import { patch } from './shader'
import type { stageAt } from './stages'
import { bitmap } from './surfaces'
import type { Build } from './traveller'

const FROM = '/journey/traveller/'
type Kind = 'man' | 'boy'
type Name =
  | 'skin'
  | 'shins'
  | 'arms'
  | 'shirt'
  | 'trousers'
  | 'jacket'
  | 'shoes'
  | 'straps'
  | 'eyes'
  | 'brows'
  | 'lashes'
  | 'hair'
  | 'hat'
type Part = { name: Name; vertices: number; indices: number } & Record<
  Kind | 'manNormal' | 'boyNormal' | 'uv' | 'bones' | 'share' | 'along' | 'index',
  number
>
type Head = {
  reach: number
  middle: number
  size: number // of everything, unpacked
  parts: Part[]
  bones: string[]
  rest: Record<Kind, number[][]>
}

/* Where traveller.ts has put everything. */
export type Pose = {
  pelvis: Object3D
  spine: Object3D
  neck: Object3D
  head: Object3D
  arms: { side: 1 | -1; shoulder: Object3D; elbow: Object3D }[]
  legs: { side: 1 | -1; thigh: Object3D; shin: Object3D; boot: Object3D }[]
  yaw: number
  toes: number[] // how far each heel is up, which the toes don't follow
  grips: number[] // how far each hand is closed on something
  size: number
}
export type Person = Awaited<ReturnType<typeof createPerson>>

/* Opens what scripts/build-traveller/lighten.mjs packed: every number is a step from the vertex
   before, channel by channel, low bytes first. */
const BLOCKS = [
  ['man', 3, Int16Array],
  ['boy', 3, Int16Array],
  ['manNormal', 3, Int8Array],
  ['boyNormal', 3, Int8Array],
  ['uv', 2, Uint16Array],
  ['bones', 4, Uint8Array],
  ['share', 4, Uint8Array],
  ['along', 1, Int8Array],
  ['index', 1, Uint16Array],
] as const
type Numbers = new (from: ArrayBuffer, at: number, length: number) => Int16Array | Uint16Array
async function unpack(file: string) {
  const response = await fetch(file)
  if (!response.ok || !response.body) throw new Error(`${file}: ${response.status}`)
  const open = response.body.pipeThrough(new DecompressionStream('deflate'))
  const packed = await new Response(open).arrayBuffer()
  const length = new DataView(packed).getUint32(0, true)
  const head: Head = JSON.parse(new TextDecoder().decode(new Uint8Array(packed, 4, length)))
  const raw = new ArrayBuffer(head.size)
  const bytes = new Uint8Array(packed)
  let from = 4 + length
  for (const part of head.parts)
    for (const [key, each, Kind] of BLOCKS) {
      const n = key === 'index' ? part.indices : part.vertices,
        all = n * each
      const a = new (Kind as Numbers)(raw, part[key], all)
      const wide = Kind.BYTES_PER_ELEMENT === 2
      const man = key === 'boy' ? new Int16Array(raw, part.man, all) : null
      for (let c = 0, k = from; c < each; c++) {
        let v = 0
        for (let i = c; i < all; i += each, k++) {
          v += wide ? bytes[k] | (bytes[k + all] << 8) : bytes[k]
          a[i] = man ? v + man[i] : v // too large a number wraps round to the right one
        }
      }
      from += all * Kind.BYTES_PER_ELEMENT
    }
  return { head, raw }
}

async function picture(from: string, name: string, colour: boolean) {
  const texture = new Texture(await bitmap(`${from}${name}.webp`))
  texture.flipY = false
  texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/* Phones (`heavy` false) get fewer triangles, smaller pictures and simpler cloth. */
export async function createPerson(heavy: boolean) {
  const from = heavy ? FROM : `${FROM}s/`
  const PLAIN = ['skin', 'suit', 'jacket', 'shoes', 'hat', 'hair', 'brows', 'lashes', 'eyes']
  const RAISED = heavy ? ['suit-n', 'jacket-n', 'shoes-n', 'hat-n'] : ['suit-n', 'jacket-n']
  const [{ head, raw }, ...pictures] = await Promise.all([
    unpack(`${from}traveller.bin`),
    ...PLAIN.map((n) => picture(from, n, true)),
    ...RAISED.map((n) => picture(from, n, false)),
  ])
  const map = Object.fromEntries([...PLAIN, ...RAISED].map((n, i) => [n, pictures[i]]))

  /* ---------- materials ---------- */
  const edge = {
    sleeve: { value: 2 }, // where the cloth stops, by `along`
    hem: { value: 2 },
    jacket: { value: 0 }, // 0..1 on
    hat: { value: 0 },
  }
  const cloth = (name: string, roughness: number) =>
    heavy
      ? new MeshStandardMaterial({ map: map[name], normalMap: map[`${name}-n`], roughness })
      : new MeshLambertMaterial({ map: map[name], normalMap: map[`${name}-n`] ?? null })
  const hairy = (name: string) =>
    new MeshStandardMaterial({
      map: map[name],
      roughness: 0.62,
      alphaTest: 0.4,
      alphaToCoverage: true,
      side: DoubleSide,
    })
  const skin = () => new MeshStandardMaterial({ map: map.skin, roughness: 0.58 })
  const material: Record<Name, MeshStandardMaterial | MeshLambertMaterial> = {
    skin: skin(),
    shins: skin(),
    arms: skin(),
    shirt: cloth('suit', 0.92),
    trousers: cloth('suit', 0.95),
    jacket: cloth('jacket', 0.94),
    shoes: cloth('shoes', 0.6),
    straps: new MeshStandardMaterial({ roughness: 0.7 }),
    eyes: new MeshStandardMaterial({ map: map.eyes, roughness: 0.12 }),
    brows: hairy('brows'),
    lashes: hairy('lashes'),
    hair: hairy('hair'),
    hat: cloth('hat', 0.9),
  }
  for (const n of ['shirt', 'trousers', 'jacket', 'hat'] as const) material[n].side = DoubleSide
  /* Leave out what `gone` says, given `vAlong` and the uniforms above. */
  const cut = (of: Name, declare: string, gone: string, uniforms: (keyof typeof edge)[]) =>
    patch(material[of], `person-${of}`, (shader) => {
      for (const u of uniforms) shader.uniforms[`uP${u}`] = edge[u]
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nattribute float along;\nvarying float vAlong;\nvarying vec3 vRest;`,
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvAlong = along;\nvRest = position;',
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying float vAlong;\nvarying vec3 vRest;\n${declare}`,
        )
        .replace('#include <color_fragment>', `#include <color_fragment>\n${gone}`)
    })
  const hemmed = (by: string) => `if (vAlong > ${by}) discard;
    diffuseColor.rgb *= 1.0 - 0.28 * smoothstep(0.075, 0.06, ${by} - vAlong)
      * smoothstep(0.05, 0.06, ${by} - vAlong);`
  cut(
    'shirt',
    'uniform float uPsleeve;\nuniform float uPjacket;',
    `${hemmed('uPsleeve')}\nif (uPjacket > 0.99 && vAlong > -0.98) discard;`,
    ['sleeve', 'jacket'],
  )
  cut('trousers', 'uniform float uPhem;', hemmed('uPhem'), ['hem'])
  cut('arms', 'uniform float uPsleeve;', 'if (vAlong < uPsleeve - 0.08) discard;', ['sleeve'])
  cut('shins', 'uniform float uPhem;', 'if (vAlong < uPhem - 0.08) discard;', ['hem'])
  cut('hair', 'uniform float uPhat;', 'if (vAlong > 0.0 && uPhat > 0.5) discard;', ['hat'])
  // socks, which long trousers cover
  cut('shoes', 'uniform float uPhem;', 'if (vAlong < 0.9 && uPhem > 1.0) discard;', ['hem'])
  // put on from the shoulders down, thread by thread
  cut(
    'jacket',
    'uniform float uPjacket;',
    `float thread = fract(sin(dot(floor(vRest * 260.0), vec3(12.9, 78.2, 37.7))) * 43758.5);
     if (1.5 - vRest.y + thread * 0.25 > uPjacket * 1.2) discard;`,
    ['jacket'],
  )
  /* Light goes a little way into skin, and comes out red. */
  for (const one of [material.skin, material.shins, material.arms])
    patch(one, 'person-skin', (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          float into = dot(normal, directionalLights[0].direction);
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb
            * vec3(0.07, 0.022, 0.012) * smoothstep(-0.45, 0.1, into) * smoothstep(0.7, 0.0, into);
        #endif`,
      )
    })

  /* ---------- bones ---------- */
  const group = new Group()
  const bones = head.bones.map(() => {
    const bone = new Bone()
    bone.matrixAutoUpdate = bone.matrixWorldAutoUpdate = false
    return bone
  })
  const skeleton = new Skeleton(bones)
  const index = Object.fromEntries(head.bones.map((n, i) => [n, i]))
  const rest = (kind: Kind) =>
    head.rest[kind].map(([x, y, z, a, b, c, d]) => ({
      at: new Vector3(x, y, z),
      turn: new Quaternion(a, b, c, d),
    }))
  const man = rest('man'),
    boy = rest('boy'),
    now = rest('man')

  /* ---------- meshes ---------- */
  type Grown = { geometry: BufferGeometry; part: Part }
  const grown: Grown[] = []
  const mesh = {} as Record<Name, SkinnedMesh>
  for (const part of head.parts) {
    const n = part.vertices
    const geometry = new BufferGeometry()
    const set = (name: string, a: BufferAttribute) => geometry.setAttribute(name, a)
    set('position', new BufferAttribute(new Float32Array(n * 3), 3))
    set('normal', new BufferAttribute(new Float32Array(n * 3), 3))
    set('uv', new BufferAttribute(new Uint16Array(raw, part.uv, n * 2), 2, true))
    set('skinIndex', new BufferAttribute(new Uint8Array(raw, part.bones, n * 4), 4))
    set('skinWeight', new BufferAttribute(new Uint8Array(raw, part.share, n * 4), 4, true))
    set(
      'along',
      new BufferAttribute(
        Float32Array.from(new Int8Array(raw, part.along, n), (v) => v / 80),
        1,
      ),
    )
    geometry.setIndex(new BufferAttribute(new Uint16Array(raw, part.index, part.indices), 1))
    const one = new SkinnedMesh(geometry, material[part.name])
    one.castShadow = !['eyes', 'brows', 'lashes'].includes(part.name)
    one.receiveShadow = true
    one.frustumCulled = false
    one.bind(skeleton, new Matrix4())
    mesh[part.name] = one
    group.add(one)
    grown.push({ geometry, part })
  }

  const build: Build = {
    thigh: 0,
    shin: 0,
    ankle: 0,
    hip: 0,
    shoulder: new Vector3(),
    upper: 0,
    hand: 0,
    neck: new Vector3(),
    head: 0,
    heel: 0,
    ball: 0,
  }
  const gap = (a: string, b: string) => now[index[a]].at.distanceTo(now[index[b]].at)
  let youth = -1
  /* 1 is the boy, 0 the man. Both stand as tall: how much of it he has yet is `size`. */
  function grow(young: number) {
    if (young === youth) return
    youth = young
    now.forEach((one, i) => {
      one.at.lerpVectors(man[i].at, boy[i].at, young)
      one.turn.slerpQuaternions(man[i].turn, boy[i].turn, young)
      skeleton.boneInverses[i].compose(one.at, one.turn, ONE).invert()
    })
    for (const { geometry, part } of grown) {
      const n = part.vertices * 3
      const at = (kind: Kind) => new Int16Array(raw, part[kind], n),
        way = (kind: Kind) => new Int8Array(raw, part[`${kind}Normal`], n)
      const a = at('man'),
        b = at('boy'),
        c = way('man'),
        d = way('boy')
      const { position, normal } = geometry.attributes
      const p = position.array,
        q = normal.array
      const k = head.reach / 32767
      for (let i = 0; i < n; i++) {
        p[i] = mix(a[i], b[i], young) * k + (i % 3 === 1 ? head.middle : 0)
        q[i] = mix(c[i], d[i], young) / 127
      }
      position.needsUpdate = normal.needsUpdate = true
    }
    const foot = now[index['foot.R']].at,
      toe = now[index['toes.R']].at,
      chest = now[index.chest].at,
      nape = now[index.neck].at
    build.thigh = gap('thigh.R', 'shin.R')
    build.shin = gap('shin.R', 'foot.R')
    build.ankle = foot.y
    build.hip = now[index['thigh.R']].at.z
    build.shoulder.subVectors(now[index['upper.R']].at, chest)
    build.upper = gap('upper.R', 'fore.R')
    build.hand = gap('fore.R', 'hand.R') + gap('hand.R', 'fingers.R') * 0.75
    build.neck.subVectors(nape, chest)
    build.head = now[index.head].at.y - nape.y
    build.ball = Math.hypot(toe.x - foot.x, toe.z - foot.z)
    build.heel = -0.55 * build.ball
  }

  /* ---------- every frame ---------- */
  const at = new Vector3(),
    other = new Vector3(),
    turn = new Quaternion(),
    second = new Quaternion(),
    spin = new Quaternion(),
    size = new Vector3(),
    step = new Matrix4()
  const ACROSS = new Vector3(0, 0, 1)
  const place = (name: string) => bones[index[name]].matrixWorld.compose(at, turn, size)
  /* Hung from another bone just as it is at rest, but for a turn about its own hinge. */
  const hang = (name: string, from: string, hinge = 0) => {
    const a = now[index[from]],
      b = now[index[name]]
    second.copy(a.turn).invert()
    other.subVectors(b.at, a.at).applyQuaternion(second)
    step.compose(other, second.multiply(b.turn).multiply(spin.setFromAxisAngle(ACROSS, hinge)), ONE)
    bones[index[name]].matrixWorld.multiplyMatrices(bones[index[from]].matrixWorld, step)
  }
  const as = (name: string, of: Object3D) => {
    at.setFromMatrixPosition(of.matrixWorld)
    of.getWorldQuaternion(turn)
    place(name)
  }

  const colour = {
    uniform: new Color(),
    student: new Color(),
    under: new Color(),
    trousers: new Color(),
  }
  function follow(pose: Pose, stage: ReturnType<typeof stageAt>, time: number) {
    size.setScalar(pose.size)
    as('hips', pose.pelvis)
    as('chest', pose.spine)
    // the back bends along its length, and so does the neck
    hang('belly', 'hips')
    at.setFromMatrixPosition(bones[index.belly].matrixWorld)
    pose.pelvis.getWorldQuaternion(turn).slerp(pose.spine.getWorldQuaternion(second), 0.5)
    place('belly')
    at.setFromMatrixPosition(pose.neck.matrixWorld)
    pose.spine.getWorldQuaternion(turn).slerp(pose.head.getWorldQuaternion(second), 0.5)
    place('neck')
    hang('head', 'neck')
    at.setFromMatrixPosition(bones[index.head].matrixWorld)
    pose.head.getWorldQuaternion(turn)
    place('head')
    hang('hat', 'head')
    // a blink every few seconds, now and then two
    const beat = (time % 4.3) + (Math.floor(time / 4.3) % 3 === 0 ? 0.35 : 0)
    const shut = Math.max(0, 1 - Math.abs(beat - 0.5) / 0.09)
    hang('lids', 'head', -0.07 - 0.38 * smooth(0, 1, shut))

    pose.arms.forEach(({ side, shoulder, elbow }, i) => {
      const s = side === 1 ? 'R' : 'L'
      hang(`clavicle.${s}`, 'chest')
      as(`upper.${s}`, shoulder)
      as(`fore.${s}`, elbow)
      hang(`hand.${s}`, `fore.${s}`)
      const grip = pose.grips[i]
      hang(`fingers.${s}`, `hand.${s}`, mix(0.26, 0.75, grip))
      hang(`tips.${s}`, `fingers.${s}`, mix(0.38, 1.05, grip))
      hang(`thumb.${s}`, `hand.${s}`, mix(0.05, 0.4, grip))
    })
    pose.legs.forEach(({ side, thigh, shin, boot }, i) => {
      const s = side === 1 ? 'R' : 'L'
      as(`thigh.${s}`, thigh)
      as(`shin.${s}`, shin)
      as(`foot.${s}`, boot)
      hang(`toes.${s}`, `foot.${s}`, pose.toes[i])
    })

    edge.sleeve.value = mix(-0.34, 1.6, stage.student)
    edge.hem.value = mix(-0.14, 1.6, stage.trousers)
    edge.jacket.value = stage.grown
    edge.hat.value = stage.hat
    mesh.arms.visible = stage.student < 1
    mesh.shins.visible = stage.trousers < 1
    mesh.jacket.visible = stage.grown > 0.01
    mesh.hat.visible = stage.hat > 0.02
    material.shirt.color
      .lerpColors(colour.uniform, colour.student, stage.student)
      .lerp(colour.under, stage.grown)
  }

  grow(0)
  return {
    group,
    build,
    grow,
    follow,
    paint(p: Palette) {
      colour.uniform.set(p.uniform)
      colour.student.set(p.student)
      colour.under.set(p.uniform)
      colour.trousers.set(p.trousers)
      // as light by day as by night: the folds in the picture darken them enough
      colour.trousers.multiplyScalar(0.16 / colour.trousers.g)
      material.trousers.color.copy(colour.trousers)
      material.jacket.color.set(p.shirt)
      material.jacket.color.multiplyScalar(0.72)
      material.hat.color.set(p.hat)
      material.straps.color.set(p.pack).multiplyScalar(0.45)
    },
  }
}
const ONE = new Vector3(1, 1, 1)

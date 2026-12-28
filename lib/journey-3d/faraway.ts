/* Trees in the distance, each one a flat picture of the real thing that turns to face the lens.
   The pictures are taken once, as the scene is set up, of the very trees that stand nearer, from
   four sides; a tree is planted turned so that the side which was pictured is the side it shows
   as the lens comes up (landscape.ts), and one gives way to the other without being noticed. */

import {
  type BufferGeometry,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  DynamicDrawUsage,
  DoubleSide,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector4,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three'
import { AIR_GLSL, air } from './air'
import { COVER, COVERED, LEAFLIGHT, LIGHTS, type Green } from './foliage'
import { BRIGHT } from './leaves'
import { EVEN, surfaces } from './surfaces'
import { WIND_GLSL, wind } from './wind'

export const SIDES = 4
/* Where the flat trees take over from the solid ones. They are fully there before those begin to
   go, or the hill behind would show through both. */
export const FLAT_FROM = [34, 40],
  SOLID_TO = 49

const TAKE_VERTEX = `
  varying vec2 vLeaf;
  varying vec3 vTone;
  varying vec3 vWay;
  void main() {
    vLeaf = uv;
    vTone = color;
    vWay = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const TAKE_FRAGMENT = `
  uniform sampler2D uLeaves, uBark;
  uniform bool uShape;
  varying vec2 vLeaf;
  varying vec3 vTone;
  varying vec3 vWay;
  ${COVER}
  void main() {
    vec4 leaf = texture2D(uLeaves, vLeaf);
    bool wood = vLeaf.x > 1.5;
    vec3 bark = texture2D(uBark, vLeaf).rgb;
    float a = cover(wood ? 1.0 : leaf.a, vLeaf, wood ? 0.0 : float(textureSize(uLeaves, 0).x), 1.0);
    if (a < 0.1) discard;
    vec3 skin = vTone * (wood ? bark * ${(EVEN * 0.9).toFixed(2)} : leaf.rgb * ${BRIGHT.toFixed(2)});
    // kept as a root, which spends the few steps there are where the eye can tell them apart
    gl_FragColor = vec4(uShape ? normalize(vWay) * 0.5 + 0.5 : sqrt(clamp(skin * 0.6, 0.0, 1.0)), a);
  }`

type Picture = { cell: Vector4; wide: number; tall: number; foot: number }

function take(renderer: WebGLRenderer, trees: BufferGeometry[], size: number) {
  const box = trees.map((tree) => {
    tree.computeBoundingBox()
    const { min, max } = tree.boundingBox!
    const half = Math.max(-min.x, max.x, -min.z, max.z) + 0.2
    return { half, foot: min.y, tall: max.y - min.y + 0.4 }
  })
  /* As large as they will go: rows of one height, the tallest first. */
  const shots = trees
    .flatMap((_, tree) => Array.from({ length: SIDES }, (_, side) => ({ tree, side })))
    .sort((a, b) => box[b.tree].tall - box[a.tree].tall || a.tree - b.tree)
  const lay = (scale: number) => {
    let x = 0,
      y = 0,
      row = 0
    const places = shots.map(({ tree }) => {
      const w = Math.ceil(box[tree].half * 2 * scale) + 4,
        h = Math.ceil(box[tree].tall * scale) + 4
      if (x + w > size) {
        x = 0
        y += row
        row = 0
      }
      row = Math.max(row, h)
      const at = { x: x + 2, y: y + 2 }
      x += w
      return at
    })
    return y + row <= size ? places : null
  }
  let scale = size / 30,
    places = lay(scale)
  while (!places) places = lay((scale *= 0.96))

  const scene = new Scene(),
    camera = new OrthographicCamera(0, size, size, 0, 0, 4000)
  camera.position.z = 2000
  const material = new ShaderMaterial({
    vertexColors: true,
    side: DoubleSide,
    alphaToCoverage: true,
    uniforms: { uLeaves: surfaces.leaves, uBark: surfaces.bark, uShape: { value: false } },
    vertexShader: TAKE_VERTEX,
    fragmentShader: TAKE_FRAGMENT,
  })
  const pictures: Picture[] = Array(trees.length * SIDES)
  shots.forEach(({ tree, side }, i) => {
    const { half, foot, tall } = box[tree],
      { x, y } = places[i]
    const mesh = new Mesh(trees[tree], material)
    mesh.position.set(x + half * scale, y - foot * scale, 0)
    mesh.scale.setScalar(scale)
    mesh.rotation.y = Math.PI / 2 + (side * Math.PI * 2) / SIDES
    scene.add(mesh)
    pictures[tree * SIDES + side] = {
      cell: new Vector4(x, y, half * 2 * scale, tall * scale).divideScalar(size),
      wide: half * 2,
      tall,
      foot,
    }
  })
  const before = renderer.getClearColor(new Color()),
    alpha = renderer.getClearAlpha()
  const shoot = (shape: boolean, wide: number) => {
    const target = new WebGLRenderTarget(wide, wide, {
      samples: 4,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
    })
    material.uniforms.uShape.value = shape
    // empty, but in the colour of leaves, or every outline would go dark
    renderer.setClearColor(shape ? '#8080ff' : '#566b3a', 0)
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene, camera)
    return target
  }
  const colour = shoot(false, size),
    shape = shoot(true, size / 2)
  renderer.setRenderTarget(null)
  renderer.setClearColor(before, alpha)
  material.dispose()
  return { colour, shape, pictures }
}

const VERTEX = `
  #define IMPOSTOR
  #include <common>
  ${LIGHTS}
  attribute vec4 stand; // where it stands, and its size
  attribute vec4 tone; // its own hue, and which picture
  uniform vec4 uCells[COUNT];
  uniform vec3 uSizes[COUNT];
  uniform float fogNear, fogFar;
  uniform vec3 fogColor, uTint;
  uniform vec2 uFrom;
  varying vec2 vAt;
  varying vec3 vTone;
  varying vec3 vSunWay;
  varying vec3 vThrough;
  varying vec4 vAir;
  varying float vShown;
  ${WIND_GLSL}
  ${AIR_GLSL}
  ${LEAFLIGHT}
  void main() {
    int which = int(tone.w + 0.5);
    vec4 cell = uCells[which];
    vec3 size = uSizes[which] * stand.w;
    vec3 toward = stand.xyz - cameraPosition;
    float off = length(toward);
    vec3 ahead = normalize(vec3(toward.x, 0.0, toward.z));
    vec3 side = vec3(-ahead.z, 0.0, ahead.x);
    float high = size.z + size.y * position.y;
    // bent by the same gust as when it is near
    float gust = gustAt(stand.xz);
    float push = 1.6 * (1.0 - exp(-uWind * (0.22 + 0.85 * gust) / 1.6));
    float spring = 1.0 + 0.34 * sin(uTime * 2.3 + stand.x * 1.7 + stand.z * 2.9);
    vec3 world = stand.xyz + side * size.x * position.x + vec3(0.0, high, 0.0)
      + DOWNWIND * push * 0.002 * high * high * spring;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
    vAt = cell.xy + cell.zw * vec2(position.x + 0.5, position.y);
    vTone = uTint * tone.rgb * RECIPROCAL_PI;

    vec3 way = world - cameraPosition;
    float away = length(way);
    way /= away;
    float mist = mistAt(world, away, fogNear, fogFar);
    vAir = vec4(airAt(fogColor, way), mist);
    vShown = (1.0 - smoothstep(0.72, 0.995, mist)) * smoothstep(uFrom.x, uFrom.y, off);
    vSunWay = vec3(0.0, 1.0, 0.0);
    vThrough = vec3(0.0);
    #if NUM_DIR_LIGHTS > 0
      vec3 sun = (vec4(directionalLights[0].direction, 0.0) * viewMatrix).xyz;
      vSunWay = vec3(dot(sun, side), sun.y, -dot(sun, ahead));
      vThrough = through(dot(way, sun));
    #endif
  }`
const FRAGMENT = `
  #include <common>
  ${LIGHTS}
  uniform sampler2D uColour, uShape;
  uniform float uPale;
  varying vec2 vAt;
  varying vec3 vTone;
  varying vec3 vSunWay;
  varying vec3 vThrough;
  varying vec4 vAir;
  varying float vShown;
  ${COVER}
  ${LEAFLIGHT}
  void main() {
    vec4 skin = texture2D(uColour, vAt);
    #ifdef FAINT
      float a = smoothstep(0.2, 0.6, skin.a) * vShown;
      if (a < 0.01) discard;
    #else
      float a = cover(skin.a, vAt, 0.0, vShown);
      if (a < 0.1) discard;
    #endif
    vec3 facing = texture2D(uShape, vAt).xyz * 2.0 - 1.0;
    vec3 light = ambientLightColor;
    #if NUM_HEMI_LIGHTS > 0
      light += 1.25 * mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, facing.y * 0.5 + 0.5);
    #endif
    #if NUM_DIR_LIGHTS > 0
      light += directionalLights[0].color * (wrapped(dot(facing, vSunWay)) + vThrough);
    #endif
    vec3 own = skin.rgb * skin.rgb * 1.6667;
    own = mix(own, vec3(dot(own, vec3(0.3, 0.6, 0.1))), uPale);
    gl_FragColor = vec4(own * vTone * light, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vAir.rgb, vAir.a);
  }`

export function createFaraway(
  renderer: WebGLRenderer,
  trees: BufferGeometry[],
  { green, most, heavy }: { green: Green; most: number; heavy: boolean },
) {
  const { colour, shape, pictures } = take(renderer, trees, heavy ? 2048 : 1024)
  const card = new PlaneGeometry(1, 1, 1, 3).translate(0, 0.5, 0)
  const count = pictures.length
  const uniforms = {
    ...UniformsUtils.clone(UniformsLib.lights),
    ...UniformsUtils.clone(UniformsLib.fog),
    ...air,
    uTime: green.time,
    uWind: wind,
    uTint: green.tint,
    uPale: green.pale,
    uFrom: { value: FLAT_FROM },
    uColour: { value: colour.texture },
    uShape: { value: shape.texture },
    uCells: { value: pictures.map(({ cell }) => cell) },
    uSizes: { value: pictures.flatMap(({ wide, tall, foot }) => [wide, tall, foot]) },
  }
  const group = new Group()
  /* One set of flat trees, gathered afresh whenever the lens has moved. */
  const crowd = (faint: boolean) => {
    const geometry = new InstancedBufferGeometry()
    geometry.index = card.index
    geometry.setAttribute('position', card.attributes.position)
    const stand = new InstancedBufferAttribute(new Float32Array(most * 4), 4),
      tone = new InstancedBufferAttribute(new Float32Array(most * 4), 4)
    for (const one of [stand, tone]) one.setUsage(DynamicDrawUsage)
    geometry.setAttribute('stand', stand)
    geometry.setAttribute('tone', tone)
    const material = new ShaderMaterial({
      ...(faint ? { transparent: true, depthWrite: false, side: DoubleSide } : COVERED),
      defines: faint ? { FAINT: '' } : {},
      lights: true,
      fog: true,
      uniforms,
      vertexShader: VERTEX.replaceAll('COUNT', String(count)),
      fragmentShader: FRAGMENT,
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    if (faint) mesh.renderOrder = -5
    group.add(mesh)
    return (list: Seen[]) => {
      list.forEach(({ from, at }, i) => {
        for (let k = 0; k < 4; k++) {
          stand.array[i * 4 + k] = from[at + k]
          tone.array[i * 4 + k] = from[at + 4 + k]
        }
      })
      geometry.instanceCount = list.length
      mesh.visible = list.length > 0
      for (const one of [stand, tone]) {
        one.clearUpdateRanges()
        one.addUpdateRange(0, list.length * 4)
        one.needsUpdate = true
      }
    }
  }
  /* The ones going into the mist are let through to whatever is behind them, so those are drawn
     last and furthest first; the rest are solid, and drawn nearest first. */
  const solid = crowd(false),
    faint = crowd(true)

  type Seen = { off: number; from: Float32Array; at: number; misty: boolean }
  const seen: Seen[] = []
  let n = 0
  return {
    group,
    clear() {
      n = 0
    },
    /* `misty` for one that is on its way into the mist. `from` holds eight numbers for the tree, starting at `at`: stand, then tone. */
    add(off: number, from: Float32Array, at: number, misty: boolean) {
      if (n >= most) return
      const one = (seen[n++] ??= { off: 0, from, at: 0, misty })
      one.off = off
      one.misty = misty
      one.from = from
      one.at = at
    },
    show() {
      const list = seen.slice(0, n).sort((a, b) => a.off - b.off)
      solid(list.filter(({ misty }) => !misty))
      faint(list.filter(({ misty }) => misty).reverse())
    },
    dispose() {
      colour.dispose()
      shape.dispose()
    },
  }
}

/* The land underfoot: earth, what has fallen on it, and rock wherever it is too steep for either
   to lie. All photographs, coloured by the palette and mixed by one small sheet of noise. */

import {
  BufferAttribute,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  RGFormat,
  Vector4,
} from 'three'
import { FIRE_GLSL, air } from './air'
import type { Palette } from './palette'
import { CASTLE, PATH_GLSL, X_START, groundY } from './path'
import { EVEN, detail, surfaces } from './surfaces'

const X0 = X_START,
  X1 = CASTLE.x + 84,
  DEPTH = 180
const WAYSIDE = 52 // metres to either side over which trees shade the ground

/* The shade of the trees, as a map of the land: how much of the sky their crowns take, and how
   dark it is right at the foot of each. Drawn once; the sun's own shadows reach only so far. */
function shadeMap(trees: { at: { x: number; z: number }; size: number }[]) {
  const wide = Math.round((X1 - X0) * 2),
    deep = WAYSIDE * 4
  const crowns = new Float32Array(wide * deep),
    feet = new Float32Array(wide * deep)
  const spot = (map: Float32Array, x: number, z: number, r: number, strength: number) => {
    const cx = (x - X0) * 2,
      cz = (z + WAYSIDE) * 2,
      cr = r * 2
    for (let j = Math.max(0, Math.floor(cz - cr)); j < Math.min(deep, cz + cr); j++)
      for (let i = Math.max(0, Math.floor(cx - cr)); i < Math.min(wide, cx + cr); i++) {
        const t = 1 - ((i - cx) ** 2 + (j - cz) ** 2) / (cr * cr)
        if (t > 0) map[j * wide + i] = 1 - (1 - map[j * wide + i]) * (1 - strength * t * t)
      }
  }
  for (const { at, size } of trees) {
    spot(crowns, at.x, at.z, 6.5 * size, 0.62)
    spot(feet, at.x, at.z, 2 * size, 0.7)
  }
  const data = new Uint8Array(wide * deep * 2)
  for (let i = 0; i < wide * deep; i++) {
    data[i * 2] = crowns[i] * 255
    data[i * 2 + 1] = feet[i] * 255
  }
  const texture = new DataTexture(data, wide, deep, RGFormat)
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

const PARS = `
  varying vec3 vLand;
  varying vec3 vSlope;
  uniform vec3 uTrail;
  uniform vec3 uCrag;
  uniform vec3 uMoss;
  uniform vec3 uFallen;
  uniform float uWet;
  uniform vec4 uPlot;
  uniform sampler2D uGrain, uFloor, uLitter, uPath, uRock, uFloorN, uPathN, uRockN, uShade;
  uniform vec3 uSunHigh;
  vec3 lie; // which way the surface leans, from its photograph
  float puddle;
  ${FIRE_GLSL}
  ${PATH_GLSL}`
/* What lies on the flat of it: gives `cover`, `earth`, `trodden` and `lie`. */
const LAYERS = `
  vec4 floorN = texture2D(uFloorN, at / 2.7);
  vec4 pathN = texture2D(uPathN, at / 2.3);
  // seen twice at different sizes, it does not show where it repeats
  vec3 soil = mix(texture2D(uFloor, at / 2.7).rgb, texture2D(uFloor, at.yx / 9.1 + 0.37).rgb, 0.4);
  vec3 cover = soil * mix(diffuseColor.rgb, uMoss, smoothstep(0.3, 0.72, patches));
  float leaves = smoothstep(0.42, 0.62, wide.g * 0.6 + near.g * 0.4 + (floorN.b - 0.5) * 0.3);
  cover = mix(cover, texture2D(uLitter, at.yx / 2.1).rgb * uFallen, leaves * 0.85);
  // earth gives way to growth first in the hollows, and last on what stands proud
  float trodden = 1.0 - smoothstep(0.5, 1.15, off + (floorN.b - pathN.b) * 0.5);
  vec3 earth = texture2D(uPath, at / 2.3).rgb * uTrail;
  lie = mix(floorN.xyz, pathN.xyz, trodden) * 2.0 - 1.0;`
/* The same from four pictures instead of six: the earth of the road leans as the ground beside it
   does, and the soil is seen at one size only, with the noise to hide where it repeats. */
const LAYERS_LIGHT = `
  vec4 floorN = texture2D(uFloorN, at / 2.7), pathN = floorN;
  vec3 soil = texture2D(uFloor, at / 2.7).rgb * (0.8 + 0.4 * wide.g);
  vec3 cover = soil * mix(diffuseColor.rgb, uMoss, smoothstep(0.3, 0.72, patches));
  float leaves = smoothstep(0.42, 0.62, wide.g * 0.6 + near.g * 0.4 + (floorN.b - 0.5) * 0.3);
  cover = mix(cover, texture2D(uLitter, at.yx / 2.1).rgb * uFallen, leaves * 0.85);
  float trodden = 1.0 - smoothstep(0.5, 1.15, off);
  vec3 earth = texture2D(uPath, at / 2.3).rgb * uTrail;
  lie = floorN.xyz * 2.0 - 1.0;`
/* Rock on the steep of it, pictured from the side: gives `rock`, `cut` and `turned`. */
const ROCK = `
    vec2 across = vec2(vLand.z, vLand.y) / 5.2, along = vec2(vLand.x, vLand.y) / 5.2;
    float turned = smoothstep(0.35, 0.65, abs(vSlope.x) / (abs(vSlope.x) + abs(vSlope.z) + 0.001));
    vec3 rock = mix(textureGrad(uRock, along, dFdx(along), dFdy(along)).rgb,
      textureGrad(uRock, across, dFdx(across), dFdy(across)).rgb, turned);
    vec2 cut = mix(textureGrad(uRockN, along, dFdx(along), dFdy(along)).xy,
      textureGrad(uRockN, across, dFdx(across), dFdy(across)).xy, turned) * 2.0 - 1.0;`
/* and from whichever one side it faces more */
const ROCK_LIGHT = `
    float turned = step(0.5, abs(vSlope.x) / (abs(vSlope.x) + abs(vSlope.z) + 0.001));
    vec2 side = vec2(turned > 0.5 ? vLand.z : vLand.x, vLand.y) / 5.2;
    vec2 sideX = vec2(turned > 0.5 ? landX.z : landX.x, landX.y) / 5.2,
      sideY = vec2(turned > 0.5 ? landY.z : landY.x, landY.y) / 5.2;
    vec3 rock = textureGrad(uRock, side, sideX, sideY).rgb;
    vec2 cut = textureGrad(uRockN, side, sideX, sideY).xy * 2.0 - 1.0;`
const colour = () => `
  vec4 wide = texture2D(uGrain, vLand.xz / 41.0);
  vec4 near = texture2D(uGrain, vLand.xz / 6.7);
  float rough = near.r * 0.5 + near.a * 0.25;
  float patches = wide.r * 0.65 + wide.a * 0.35;
  float off = abs(vLand.z - roadZ(vLand.x)) + (rough - 0.37) * 0.7;

  vec2 at = vLand.xz * vec2(1.0, -1.0);
  ${detail.full ? LAYERS : LAYERS_LIGHT}
  diffuseColor.rgb = mix(cover, earth, trodden);
  lie = vec3(lie.x, 0.0, -lie.y);

  // steep ground sheds its cover and shows rock, which is pictured from the side
  float bare = 1.0 - smoothstep(0.66, 0.84, vSlope.y + (wide.b - 0.5) * 0.18);
  vec3 landX = dFdx(vLand), landY = dFdy(vLand);
  if (bare > 0.0) {
    ${detail.full ? ROCK : ROCK_LIGHT}
    float grown = smoothstep(0.4, 0.75, patches * 0.7 + near.b * 0.3 + vSlope.y * 0.25);
    rock *= mix(uCrag, uMoss, grown * 0.7);
    diffuseColor.rgb = mix(diffuseColor.rgb, rock, bare);
    lie = mix(lie, vec3(cut.x * (1.0 - turned), cut.y, cut.x * turned) * 1.3, bare);
  }
  diffuseColor.rgb *= ${EVEN.toFixed(1)} * (0.86 + 0.28 * wide.b);

  // rain darkens it, and stands in the hollows of the road
  puddle = uWet * trodden * smoothstep(0.42, 0.24, pathN.b * 0.5 + near.r * 0.5);
  diffuseColor.rgb *= 1.0 - uWet * mix(0.22, 0.45, trodden);
  lie *= 1.0 - puddle;`
const SHADE = `
  {
    reflectedLight.directDiffuse += diffuseColor.rgb * firelight(vLand, normalize(vSlope + lie * 0.6));
    vec2 plot = (vLand.xz - uPlot.xy) * uPlot.zw;
    vec2 shade = texture2D(uShade, plot).rg;
    reflectedLight.indirectDiffuse *= (1.0 - 0.5 * shade.r) * (1.0 - 0.6 * shade.g);
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vec2 here = vDirectionalShadowCoord[0].xy;
      vec2 rim = smoothstep(0.0, 0.16, here) * smoothstep(0.0, 0.16, 1.0 - here);
      // past where the sun's shadows are really drawn, the crowns that would cast them stand in
      vec2 under = plot + uSunHigh.xz * uPlot.zw;
      float dim = smoothstep(0.1, 0.75, texture2D(uShade, under).r);
      reflectedLight.directDiffuse *= 1.0 - 0.8 * dim * (1.0 - rim.x * rim.y);
    #endif
  }`

export function createGround(
  heavy: boolean,
  trees: { at: { x: number; z: number }; size: number }[],
) {
  const detail = heavy ? 1.15 : 0.75
  const g = new PlaneGeometry(
    X1 - X0,
    DEPTH,
    Math.round((X1 - X0) * detail),
    Math.round(DEPTH * detail * 0.7),
  )
  g.rotateX(-Math.PI / 2)
  g.translate((X0 + X1) / 2, 0, 0)
  const p = g.attributes.position as BufferAttribute
  for (let i = 0; i < p.count; i++) {
    // pack rows toward the road, where the camera is close enough to see facets
    const u = p.getZ(i) / (DEPTH / 2)
    const x = p.getX(i),
      z = Math.sign(u) * Math.pow(Math.abs(u), 1.7) * (DEPTH / 2)
    p.setZ(i, z)
    p.setY(i, groundY(x, z))
  }
  g.computeVertexNormals()

  const trail = { value: new Color() },
    crag = { value: new Color() },
    moss = { value: new Color() },
    fallen = { value: new Color() },
    wet = { value: 0 },
    high = { value: { x: 0, y: 0, z: 0 } },
    shade = { value: shadeMap(trees) }
  const material = new MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTrail: trail,
      uCrag: crag,
      uMoss: moss,
      uFallen: fallen,
      uWet: wet,
      uSunHigh: high,
      uShade: shade,
      uPlot: { value: new Vector4(X0, -WAYSIDE, 1 / (X1 - X0), 1 / (WAYSIDE * 2)) },
      uGrain: surfaces.grain,
      uFloor: surfaces.floor,
      uLitter: surfaces.litter,
      uPath: surfaces.path,
      uRock: surfaces.rock,
      uFloorN: surfaces['floor-n'],
      uPathN: surfaces['path-n'],
      uRockN: surfaces['rock-n'],
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLand;\nvarying vec3 vSlope;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvLand = position;\nvSlope = normal;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', colour())
      .replace(
        '#include <normal_fragment_maps>',
        `float close = 1.0 - smoothstep(14.0, 46.0, vFogDepth);
        normal = normalize(normal + mat3(viewMatrix) * lie * 0.95 * close);`,
      )
      .replace('#include <aomap_fragment>', SHADE)
      .replace(
        '#include <opaque_fragment>',
        `if (puddle > 0.0) {
          float graze = pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 4.0);
          outgoingLight = mix(outgoingLight, fogColor * fogColor * 0.9, puddle * (0.12 + 0.75 * graze));
        }
        #include <opaque_fragment>`,
      )
  }
  const mesh = new Mesh(g, material)
  mesh.receiveShadow = true
  mesh.name = 'ground'
  mesh.renderOrder = 20 // after what grows and stands on it, which hides a good deal of it
  return {
    mesh,
    moss,
    /* Rain, 0..1; and where a crown must stand to shade a given place, by the sun as it is. */
    update(rain: number) {
      wet.value = rain
      const sun = air.uSunWay.value
      const reach = 11 / Math.max(sun.y, 0.25)
      high.value.x = sun.x * reach
      high.value.z = sun.z * reach
    },
    paint(p: Palette) {
      material.color.set(p.ground)
      trail.value.set(p.trail)
      crag.value.set(p.rock)
      moss.value.set(p.moss)
      fallen.value.set(p.fallen)
    },
    dispose: () => shade.value.dispose(),
  }
}

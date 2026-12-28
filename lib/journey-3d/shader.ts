/* Small additions to three's own materials. `patch` stacks them: each keeps whatever was there
   before, and names itself so that differently patched materials never share a program. */

import type { Material, WebGLProgramParametersWithUniforms } from 'three'
import { BRIDGE_HALF, X_BRIDGE, sag } from './path'

export function patch(
  material: Material,
  name: string,
  change: (shader: WebGLProgramParametersWithUniforms) => void,
) {
  const before = material.onBeforeCompile.bind(material),
    key = material.customProgramCacheKey.call(material)
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer)
    change(shader)
  }
  material.customProgramCacheKey = () => `${key}|${name}`
}

/* Value noise, as `<prefix>Grain(vec2)`; prefixed because patches share one scope. */
export const grainGLSL = (prefix: string) => `
  float ${prefix}Hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float ${prefix}Grain(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(${prefix}Hash(i), ${prefix}Hash(i + vec2(1, 0)), f.x),
      mix(${prefix}Hash(i + vec2(0, 1)), ${prefix}Hash(i + vec2(1, 1)), f.x), f.y);
  }`

/* Where a vertex really is, for plain and instanced meshes alike. */
export const WORLD = `
  vec4 placed = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    placed = instanceMatrix * placed;
  #endif
  placed = modelMatrix * placed;`

/* Moss on whatever faces the sky, creeping down the sides in patches. */
export function mossy(material: Material, moss: { value: unknown }) {
  patch(material, 'mossy', (shader) => {
    shader.uniforms.uMoss = moss
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMossAt;\nvarying float vSky;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { ${WORLD} vMossAt = placed.xyz; 
          vec3 facing = normal;
          #ifdef USE_INSTANCING
            facing = mat3(instanceMatrix) * facing;
          #endif
          vSky = normalize(mat3(modelMatrix) * facing).y; }`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMossAt;
        varying float vSky;
        uniform vec3 uMoss;
        ${grainGLSL('moss')}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 face = vec2(vMossAt.x + vMossAt.z, vMossAt.y);
        float pits = mossGrain(face * 7.0) * 0.6 + mossGrain(face * 19.0) * 0.4;
        diffuseColor.rgb *= 0.82 + 0.34 * pits;
        float creep = mossGrain(face * vec2(1.3, 0.55)) * 0.65 + mossGrain(face * 4.0) * 0.35;
        float grown = smoothstep(0.5, 0.78, creep + vSky * 0.55);
        diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.8 + 0.5 * pits), grown * 0.72);`,
      )
  })
}

/* The bridge gives under whoever is on it; walkY() in path.ts bends the footing to match. */
const load = { value: sag }
export function sagging(material: Material) {
  patch(material, 'sagging', (shader) => {
    shader.uniforms.uSag = load
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nstruct Sag { float x; float depth; };\nuniform Sag uSag;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { ${WORLD}
          float along = clamp((placed.x - ${X_BRIDGE.toFixed(3)}) / ${BRIDGE_HALF.toFixed(3)}, -1.0, 1.0);
          float from = (placed.x - uSag.x) / 3.2;
          transformed.y -= uSag.depth * exp(-from * from) * (1.0 - along * along); }`,
      )
  })
}

/* Falling water: streaks running down a ribbon whose `flow` is (across 0..1, metres along). */
export function flowing(material: Material, time: { value: number }, scale = 1) {
  patch(material, `flowing${scale}`, (shader) => {
    shader.uniforms.uTime = time
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 flow;\nvarying vec2 vFlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vFlow;
        uniform float uTime;
        ${grainGLSL('water')}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float down = vFlow.y / ${scale.toFixed(2)};
        float strands = waterGrain(vec2(vFlow.x * 7.0, down * 0.55 - uTime * 1.9)) * 0.6
          + waterGrain(vec2(vFlow.x * 19.0, down * 1.2 - uTime * 3.1)) * 0.4;
        float bank = smoothstep(0.0, 0.2, vFlow.x + (strands - 0.5) * 0.16)
          * smoothstep(0.0, 0.2, 1.0 - vFlow.x + (strands - 0.5) * 0.16);
        diffuseColor.rgb *= 0.74 + 0.36 * strands;
        diffuseColor.a *= bank * mix(0.5, 1.0, smoothstep(0.25, 0.62, strands));`,
      )
  })
}

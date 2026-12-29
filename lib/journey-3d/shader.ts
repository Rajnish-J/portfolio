/* Small additions to three's own materials. `patch` stacks them: each keeps whatever was there
   before, and names itself so that differently patched materials never share a program. */

import type { Material, WebGLProgramParametersWithUniforms } from 'three'
import { BRIDGE_HALF, X_BRIDGE, sag } from './path'
import { EVEN, detail, surfaces } from './surfaces'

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

/* Dresses a surface in a photograph laid on it from three sides, whichever each part of it faces,
   by where it stands in the world: no two blocks show the same piece, and nothing needs mapping.
   Expects `vAt` and `vFace`; gives `skin`, `bent` (which way it leans) and `deep` (0 in the
   hollows, 1 on what stands proud). */
const LAID = (size: number, lean: number) => `
  vec3 sides = pow(abs(normalize(vFace)), vec3(5.0));
  sides /= sides.x + sides.y + sides.z;
  vec3 spot = vAt / ${size.toFixed(2)};
  vec3 dx = dFdx(spot), dy = dFdy(spot);
  vec3 skin = vec3(0.0), bent = vec3(0.0);
  float deep = 0.0;
  if (sides.x > 0.02) {
    skin += sides.x * textureGrad(uSkin, spot.zy, dx.zy, dy.zy).rgb;
    vec3 n = textureGrad(uSkinN, spot.zy, dx.zy, dy.zy).xyz;
    bent += sides.x * vec3(0.0, n.y - 0.5, n.x - 0.5);
    deep += sides.x * n.z;
  }
  if (sides.y > 0.02) {
    skin += sides.y * textureGrad(uSkin, spot.xz, dx.xz, dy.xz).rgb;
    vec3 n = textureGrad(uSkinN, spot.xz, dx.xz, dy.xz).xyz;
    bent += sides.y * vec3(n.x - 0.5, 0.0, n.y - 0.5);
    deep += sides.y * n.z;
  }
  if (sides.z > 0.02) {
    skin += sides.z * textureGrad(uSkin, spot.xy, dx.xy, dy.xy).rgb;
    vec3 n = textureGrad(uSkinN, spot.xy, dx.xy, dy.xy).xyz;
    bent += sides.z * vec3(n.x - 0.5, n.y - 0.5, 0.0);
    deep += sides.z * n.z;
  }
  bent *= ${(lean * 2).toFixed(2)};`

/* The same from one side only, the one it faces most: a third as much to look up on anything round,
   and nothing lost on what is square. */
const LAID_ONCE = (size: number, lean: number) => `
  vec3 sides = abs(normalize(vFace));
  bool level = sides.y > max(sides.x, sides.z), along = sides.x > sides.z;
  vec3 spot = vAt / ${size.toFixed(2)};
  vec3 dx = dFdx(spot), dy = dFdy(spot);
  vec2 on = level ? spot.xz : along ? spot.zy : spot.xy;
  vec2 onX = level ? dx.xz : along ? dx.zy : dx.xy, onY = level ? dy.xz : along ? dy.zy : dy.xy;
  vec3 skin = textureGrad(uSkin, on, onX, onY).rgb;
  vec3 leaning = textureGrad(uSkinN, on, onX, onY).xyz;
  float deep = leaning.z;
  leaning.xy = (leaning.xy - 0.5) * ${(lean * 2).toFixed(2)};
  vec3 bent = level ? vec3(leaning.x, 0.0, leaning.y)
    : along ? vec3(0.0, leaning.y, leaning.x) : vec3(leaning.xy, 0.0);`

/* Old stone: a photograph of it, with moss on whatever faces the sky and creeping down the sides
   in patches, thickest in the hollows. */
export function mossy(
  material: Material,
  moss: { value: unknown },
  {
    of = 'stone',
    size = 2.4,
    lean = 1,
  }: { of?: 'stone' | 'wall' | 'rock'; size?: number; lean?: number } = {},
) {
  patch(material, `mossy${of}${size}${lean}`, (shader) => {
    shader.uniforms.uMoss = moss
    shader.uniforms.uGrain = surfaces.grain
    shader.uniforms.uSkin = surfaces[of]
    shader.uniforms.uSkinN = surfaces[`${of}-n`]
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFace;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { ${WORLD} vAt = placed.xyz;
          vec3 facing = normal;
          #ifdef USE_INSTANCING
            facing = mat3(instanceMatrix) * facing;
          #endif
          vFace = mat3(modelMatrix) * facing; }`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAt;
        varying vec3 vFace;
        uniform vec3 uMoss;
        uniform sampler2D uGrain, uSkin, uSkinN;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${(detail.full ? LAID : LAID_ONCE)(size, lean)}
        vec4 spread = texture2D(uGrain, vec2(vAt.x + vAt.z, vAt.y * 0.62) / 13.0);
        float grown = smoothstep(0.5, 0.74, spread.r * 0.5 + spread.a * 0.3 + (0.5 - deep) * 0.35
          + normalize(vFace).y * 0.42 + 0.06);
        // where rain has run down it for longest
        float stained = smoothstep(0.35, 0.75, texture2D(uGrain, vec2((vAt.x + vAt.z) / 5.0, vAt.y / 47.0)).g);
        diffuseColor.rgb *= skin * ${EVEN.toFixed(1)} * mix(1.08, 0.72, stained);
        diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.5 + skin.g * 2.6) * (0.75 + 0.5 * spread.b), grown * 0.86);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        'normal = normalize(normal + mat3(viewMatrix) * bent * (1.0 - 0.45 * grown));',
      )
  })
}

/* Wood, cloth and leather have a grain of their own: a photograph wrapped round each thing as it
   was made, so that it goes along with whatever moves. */
export function grained(
  material: Material,
  {
    of = 'bark',
    size = 1,
    strength = 1,
  }: { of?: 'bark' | 'wall'; size?: number; strength?: number } = {},
) {
  patch(material, `grained${of}${size}${strength}`, (shader) => {
    shader.uniforms.uSkin = surfaces[of]
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFace;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAt = position;
        vFace = normal;
        #ifdef USE_INSTANCING
          vAt = (instanceMatrix * vec4(position, 1.0)).xyz;
          vFace = mat3(instanceMatrix) * normal;
        #endif`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFace;\nuniform sampler2D uSkin;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { vec3 sides = abs(normalize(vFace));
          // the grain runs along the longest way of whatever it is on: up it, or down the road
          vec2 on = sides.y > max(sides.x, sides.z) ? vAt.zx : sides.x > sides.z ? vAt.zy : vAt.xy;
          vec3 skin = texture2D(uSkin, on / ${size.toFixed(2)}).rgb * ${EVEN.toFixed(1)};
          diffuseColor.rgb *= mix(vec3(1.0), skin, ${strength.toFixed(2)}); }`,
      )
  })
}

/* Old gold: what sky and land it still reflects, a spark of the sun, and tarnish over the rest. `sun` is the shader's
   word for how much of the sun reaches it; `goes` is for what moves about, and takes its tarnish
   along with it. */
export function gilded(
  material: Material,
  { size = 7, sun = '1.0', goes = false }: { size?: number; sun?: string; goes?: boolean } = {},
) {
  patch(material, `gilded${size}${sun}${goes}`, (shader) => {
    shader.uniforms.uGrain = surfaces.grain
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFace;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAt = ${goes ? 'position' : '(modelMatrix * vec4(transformed, 1.0)).xyz'};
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
        vec4 wear = texture2D(uGrain, vec2(vAt.x + vAt.z, vAt.y * 0.4) / ${size.toFixed(1)});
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
            + directionalLights[0].color * spark * 0.55 * ${sun}
          #endif
          ); }
        #include <opaque_fragment>`,
      )
  })
}

/* A change of colour, laid on as `grained` is, by where on the thing each point of it lies: `paint`
   is given `on`, that place in metres, and `diffuseColor` to change. */
function painted(material: Material, name: string, paint: string) {
  patch(material, name, (shader) => {
    shader.uniforms.uGrain = surfaces.grain
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFace;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvAt = position;\nvFace = normal;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFace;\nuniform sampler2D uGrain;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { vec3 sides = abs(normalize(vFace));
          vec2 on = sides.y > max(sides.x, sides.z) ? vAt.zx : sides.x > sides.z ? vAt.zy : vAt.xy;
          ${paint} }`,
      )
  })
}

/* Cloth and leather that have been out in all weathers: faded where they stand proud, and never
   one colour all over. */
export const worn = (material: Material, amount = 0.3) =>
  painted(
    material,
    `worn${amount}`,
    `vec4 old = texture2D(uGrain, on * 1.7);
     diffuseColor.rgb *= 1.0 + ${amount.toFixed(2)} * (old.a * 1.2 + old.g * 0.8 - 1.0);`,
  )

/* Iron and paint left out in the rain for years: `amount` of it gone to rust. */
export const rusted = (material: Material, amount = 0.5) =>
  painted(
    material,
    `rusted${amount}`,
    `vec4 old = texture2D(uGrain, on * 1.3), fine = texture2D(uGrain, on * 6.1);
     float gone = smoothstep(${(0.72 - amount * 0.5).toFixed(2)}, ${(0.86 - amount * 0.5).toFixed(2)},
       old.r * 0.5 + old.a * 0.3 + fine.g * 0.2);
     vec3 rust = mix(vec3(0.13, 0.036, 0.014), vec3(0.36, 0.12, 0.035), fine.a);
     diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.4 * old.b), rust, gone);`,
  )

/* Strips of palm leaf, `strip` metres wide, over one and under the next. */
export const woven = (material: Material, strip = 0.06) =>
  painted(
    material,
    `woven${strip}`,
    `vec2 cell = on / ${strip.toFixed(3)};
     vec2 id = floor(cell), f = fract(cell);
     bool across = mod(id.x + id.y, 2.0) > 0.5;
     float bow = sin(3.1416 * (across ? f.x : f.y)), edge = across ? f.y : f.x;
     float tone = mix(0.3, 1.0, smoothstep(0.0, 0.14, edge) * smoothstep(0.0, 0.14, 1.0 - edge))
       * mix(0.66, 1.14, bow) * (across ? 1.0 : 0.84);
     // each strip keeps its own colour the whole way along
     tone *= 0.82 + 0.36 * fract(sin((across ? id.y : id.x + 57.0) * 41.3) * 437.5);
     // too far off to make out one from the next, it is their average
     diffuseColor.rgb *= mix(tone, 0.72, smoothstep(0.35, 1.0, fwidth(cell.x) + fwidth(cell.y)));`,
  )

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

/* Fire: tongues of flame that turn to face whoever is looking, each with a soft bloom about it.
   The palace's torches and the campfires all burn here, so they burn alike. */

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  PointsMaterial,
  ShaderMaterial,
  type Vector3,
} from 'three'
import type { Palette } from './palette'
import { rnd } from './path'
import { patch } from './shader'
import { surfaces } from './surfaces'
import { softDisc } from './water'
import { wind } from './wind'

/* One flame: the foot of it, in the world, how tall it stands, and when it is lit. */
export type Flame = { at: Vector3; size: number; litAt: number }
type Value = { value: number }

/* What is lit comes on over a moment, and flares as it does. */
export const LIT = `
  float on = smoothstep(vLit, vLit + 0.3, uNow);
  float flare = on * (1.0 - smoothstep(vLit + 0.3, vLit + 1.1, uNow));`

/* `now` is the clock that `litAt` is read against, and a flame is full grown 0.4 after it; `thin`
   is how much of them all is lost to the mist. */
export function createFlames(
  flames: Flame[],
  { time, now, thin, bloom = 5 }: { time: Value; now: Value; thin: Value; bloom?: number },
) {
  const litAt = new Float32Array(flames.map((one) => one.litAt))
  const card = new PlaneGeometry(1, 1).translate(0, 0.5, 0)
  const tongues = new InstancedBufferGeometry()
  tongues.index = card.index
  tongues.setAttribute('position', card.attributes.position)
  tongues.setAttribute(
    'stand',
    new InstancedBufferAttribute(
      new Float32Array(flames.flatMap(({ at, size }) => [at.x, at.y, at.z, size])),
      4,
    ),
  )
  tongues.setAttribute('litAt', new InstancedBufferAttribute(litAt, 1))
  tongues.instanceCount = flames.length
  const flame = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: {
      uTime: time,
      uNow: now,
      uThin: thin,
      uHot: { value: new Color('#ff8a2b') },
      uGrain: surfaces.grain,
    },
    vertexShader: `
      attribute vec4 stand;
      attribute float litAt;
      uniform float uNow;
      varying vec2 vAt;
      varying float vSeed, vOn;
      void main() {
        vAt = position.xy;
        vSeed = fract(stand.z * 0.37 + stand.x * 0.11);
        vOn = smoothstep(litAt, litAt + 0.4, uNow);
        vec3 toward = normalize(vec3(cameraPosition.x - stand.x, 0.0, cameraPosition.z - stand.z));
        vec3 side = vec3(toward.z, 0.0, -toward.x);
        vec3 p = stand.xyz + side * position.x * stand.w * 0.8 * vOn
          + vec3(0.0, position.y * stand.w * 1.5 * vOn, 0.0) + toward * 0.2;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime, uThin;
      uniform vec3 uHot;
      uniform sampler2D uGrain;
      varying vec2 vAt;
      varying float vSeed, vOn;
      void main() {
        float lick = texture2D(uGrain, vec2(vAt.x * 0.05 + vSeed, vAt.y * 0.07 - uTime * 0.12)).a
          + 0.5 * texture2D(uGrain, vec2(vAt.x * 0.11 + vSeed * 3.0, vAt.y * 0.12 - uTime * 0.21)).b;
        float x = vAt.x + (lick - 0.75) * 0.34 * vAt.y;
        float body = 1.0 - abs(x) / (0.36 * sqrt(max(1.0 - vAt.y, 0.0)) * (0.4 + 1.6 * min(vAt.y * 3.0, 0.42)) + 0.001);
        float heat = clamp(body, 0.0, 1.0) * smoothstep(1.0, 0.35, vAt.y + (lick - 0.75) * 0.5);
        vec3 colour = mix(uHot, vec3(1.0, 0.93, 0.7), smoothstep(0.45, 1.0, heat));
        gl_FragColor = vec4(colour, smoothstep(0.05, 0.5, heat) * vOn * (1.0 - uThin));
      }`,
  })
  const burning = new Mesh(tongues, flame)
  burning.frustumCulled = false
  burning.renderOrder = 4

  const glowing = new BufferGeometry().setFromPoints(
    flames.map(({ at, size }) => at.clone().setY(at.y + size * 0.5)),
  )
  glowing.setAttribute('litAt', new BufferAttribute(litAt, 1))
  const glow = new PointsMaterial({
    size: bloom,
    map: softDisc(),
    transparent: true,
    depthWrite: false,
    opacity: 0.5,
  })
  patch(glow, 'litpoints', (shader) => {
    Object.assign(shader.uniforms, { uNow: now, uThin: thin })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float litAt;\nvarying float vLit;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = litAt;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vLit;\nuniform float uNow, uThin;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${LIT}
        diffuseColor.a *= on * (1.0 + 0.8 * flare);`,
      )
      .replace('#include <fog_fragment>', 'gl_FragColor.a *= 1.0 - uThin;')
  })
  const blooms = new Points(glowing, glow)
  blooms.renderOrder = 3

  return {
    parts: [burning, blooms],
    paint(p: Palette, dark: boolean) {
      glow.color.set(p.glow)
      glow.blending = dark ? AdditiveBlending : NormalBlending
      glow.opacity = dark ? 0.6 : 0.4
    },
  }
}

/* What goes up from a fire: sparks, or smoke. Each speck climbs, wanders off downwind and is gone,
   and then sets out again from the coals. */
export function createRising(
  from: Vector3,
  {
    time,
    now,
    thin,
    count,
    size,
    climb,
    swell = 1,
    seconds,
  }: {
    time: Value
    now: Value
    thin: Value
    count: number
    size: number
    climb: number // metres
    swell?: number // how many times larger it is by the time it is gone
    seconds: number
  },
) {
  const seeds = new Float32Array(count * 4).map((_, i) => rnd(i * 1.37 + count))
  const specks = new BufferGeometry().setFromPoints(Array.from({ length: count }, () => from))
  specks.setAttribute('speck', new BufferAttribute(seeds, 4))
  const material = new PointsMaterial({
    size,
    map: softDisc(),
    transparent: true,
    depthWrite: false,
  })
  patch(material, `rising${climb}|${swell}|${seconds}`, (shader) => {
    Object.assign(shader.uniforms, { uTime: time, uNow: now, uThin: thin, uWind: wind })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 speck;
        uniform float uTime, uNow, uWind;
        varying float vLeft;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float life = fract(speck.x + uTime / ${seconds.toFixed(2)} * (0.7 + 0.6 * speck.y));
        float up = life * (0.55 + 0.75 * speck.z);
        transformed.y += ${climb.toFixed(2)} * up;
        transformed.xz += (speck.yw - 0.5) * (0.16 + 0.5 * up)
          + 0.07 * sin(uTime * 2.3 + speck.xz * 40.0 + life * 7.0) * life
          + vec2(0.5, 0.16) * uWind * up * up * ${(climb * 0.4).toFixed(2)};
        vLeft = smoothstep(0.0, 0.12, life) * (1.0 - life) * smoothstep(0.1, 0.5, uNow);`,
      )
      .replace(
        'gl_PointSize = size;',
        `gl_PointSize = size * mix(1.0, ${swell.toFixed(2)}, life) * (0.6 + 0.8 * speck.w);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLeft;\nuniform float uThin;')
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a *= vLeft * (1.0 - uThin);',
      )
  })
  const rising = new Points(specks, material)
  rising.frustumCulled = false
  rising.renderOrder = 5
  return { rising, material }
}

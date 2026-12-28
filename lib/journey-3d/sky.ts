/* The sky: photographs of four, one giving way to the next as the day goes on, each turned so that
   its own sun stands where the scene's does. Low down it is the very mist that lies on the land,
   worked out with the same words (air.ts), so the two meet without a line between them.

   What each hour looks like is here as data; moods.ts has the light it gives. */

import {
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Vector4,
  type Texture,
  type Vector3,
} from 'three'
import { AIR_GLSL, air } from './air'
import { BANK_GLSL, createBanks } from './banks'
import { mix, smooth } from './path'
import { surfaces, type SkyName } from './surfaces'

/* Where the sun is in each photograph, as a share of the way round it. */
const SUN_IN: Record<SkyName, number> = {
  'sky-day': 0.6,
  'sky-storm': 0.47,
  'sky-gold': 0.664,
  'sky-dusk': 0.65,
}
type Hour = [
  T: number,
  picture: SkyName,
  tint: string, // what it is multiplied by, as seen
  veil: number, // 0..1, how much mist hangs before all of it
  glow: string, // what the sun adds to the mist round it
  turn: number, // degrees from straight ahead to the sun; negative is to the left
  high: number, // and up from the horizon
]
const DAY: Hour[] = [
  [0, 'sky-day', '#ffffff', 0.86, '#4a3a18', -31, 40],
  [6, 'sky-day', '#ffffff', 0.5, '#42361a', -31, 44],
  [11, 'sky-day', '#ffffff', 0.12, '#2c2614', -31, 47],
  [15.4, 'sky-day', '#f2f4f6', 0.2, '#241f12', -32, 48],
  [18.4, 'sky-storm', '#c9d2d4', 0.42, '#0a0c0c', -33, 48],
  [21.4, 'sky-storm', '#c9d2d4', 0.42, '#0a0c0c', -34, 48],
  [24.6, 'sky-day', '#ffffff', 0.12, '#2c2614', -35, 47],
  [28.4, 'sky-day', '#ffffff', 0.06, '#2c2614', -37, 45],
  // while he rests at the first summit the sun goes over to the other side
  [35.6, 'sky-gold', '#ffffff', 0.05, '#2c2412', -112, 36],
  [50, 'sky-gold', '#fffaf2', 0.08, '#332610', -116, 32],
  [64, 'sky-gold', '#fff0e0', 0.1, '#3a260e', -121, 27],
  [78, 'sky-dusk', '#fff4ee', 0.06, '#4a2a10', -127, 21],
]
const NIGHT: Hour[] = [
  [0, 'sky-day', '#1d2f3c', 0.8, '#1a3038', 26, 48],
  [6, 'sky-day', '#1d2f3c', 0.45, '#1a3038', 26, 48],
  [11, 'sky-day', '#1f3340', 0.1, '#16282f', 26, 48],
  [15.4, 'sky-day', '#1c2e3a', 0.2, '#12232a', 26, 48],
  [18.4, 'sky-storm', '#26363e', 0.42, '#081013', 26, 48],
  [21.4, 'sky-storm', '#26363e', 0.42, '#081013', 26, 48],
  [24.6, 'sky-day', '#1f3340', 0.15, '#16282f', 26, 48],
  [36, 'sky-gold', '#223746', 0.05, '#16282f', 26, 48],
  [66, 'sky-gold', '#233949', 0.06, '#16282f', 26, 48],
  [78, 'sky-dusk', '#4a5c70', 0.06, '#1b2c34', 26, 48],
]

export function createSky() {
  const banks = createBanks()
  const uniforms = {
    ...air,
    uBank: banks.uBank,
    fogColor: { value: new Color() },
    uSkyA: { value: null as Texture | null },
    uSkyB: { value: null as Texture | null },
    uTintA: { value: new Color() },
    uTintB: { value: new Color() },
    uTurn: { value: new Vector4() }, // of each photograph, then how far from one to the other
  }
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      #define SKYDOME
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = gl_Position.w; // behind everything
      }`,
    fragmentShader: `
      uniform sampler2D uSkyA, uSkyB;
      uniform vec3 uTintA, uTintB, fogColor;
      uniform vec4 uTurn;
      varying vec3 vWay;
      ${AIR_GLSL}
      ${BANK_GLSL}
      void main() {
        vec3 way = normalize(vWay);
        // the photographs run from three degrees below the horizon to straight overhead
        float up = (asin(way.y) * 57.2958 + 3.0) / 93.0, round = atan(way.z, way.x) * 0.1591549;
        vec3 seen = texture2D(uSkyA, vec2(round + uTurn.x, up)).rgb * uTintA;
        if (uTurn.z > 0.0)
          seen = mix(seen, texture2D(uSkyB, vec2(round + uTurn.y, up)).rgb * uTintB, uTurn.z);
        float low = 1.0 - smoothstep(-0.02, 0.3, way.y);
        gl_FragColor = vec4(mix(seen, airAt(fogColor, way), max(uTurn.w, max(low * low, bankAt(way)))), 1.0);
      }`,
  })
  const dome = new Mesh(new SphereGeometry(10, 32, 16), material)
  dome.frustumCulled = false
  dome.renderOrder = 50 // after all that is solid, so that only what shows of it is worked out

  const glowA = new Color(),
    seen = new Color()
  /* These colours are what is to be seen on the screen, not light: no conversion for them. */
  const shown = (hex: string, out: Color) => out.setStyle(hex, 'srgb-linear')
  return {
    dome,
    banks,
    /* Points `sun` the way it stands at `T`, and dresses the sky to match. Gives back how nearly
       mist hides the sky altogether, 0..1. */
    update(T: number, dark: boolean, mist: Color, sun: Vector3) {
      const hours = dark ? NIGHT : DAY
      let i = 1
      while (i < hours.length - 1 && T > hours[i][0]) i++
      const a = hours[i - 1],
        b = hours[i],
        t = smooth(a[0], b[0], T)
      const turn = (mix(a[5], b[5], t) * Math.PI) / 180,
        high = (mix(a[6], b[6], t) * Math.PI) / 180
      sun.set(Math.cos(turn) * Math.cos(high), Math.sin(high), Math.sin(turn) * Math.cos(high))
      uniforms.uSkyA.value = surfaces[a[1]].value
      uniforms.uSkyB.value = surfaces[b[1]].value
      // each turns with the sun for as long as it is the only one, or it would blur against itself
      const same = a[1] === b[1]
      const own = (hour: Hour) => SUN_IN[hour[1]] - (same ? turn / (Math.PI * 2) : hour[5] / 360)
      uniforms.uTurn.value.set(own(a), own(b), same ? 0 : t, mix(a[3], b[3], t))
      shown(a[2], uniforms.uTintA.value)
      shown(b[2], uniforms.uTintB.value)
      if (!uniforms.uTurn.value.z) uniforms.uTintA.value.lerp(uniforms.uTintB.value, t)
      shown(a[4], glowA)
      air.uGlow.value.copy(glowA).lerp(shown(b[4], seen), t)
      mist.getRGB(uniforms.fogColor.value, 'srgb')
      return smooth(0.3, 0.7, uniforms.uTurn.value.w)
    },
  }
}

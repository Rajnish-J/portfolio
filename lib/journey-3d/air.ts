/* Three changes to how three draws every material here, both so that nothing ever pops:

   - Mist is measured from the lens itself, not along the way it points, so turning the camera
     never thickens or clears it. It is brighter toward the sun, and the sky is drawn with the
     same words (`airAt`), so whatever the mist takes goes into exactly the sky behind it.
   - The palace is seen from the first step, a long way past where the mist closes. Everything on
     its hill, tree and tower alike, stands in thinner air than the road does (`palaceAir`).
   - The sun's shadows cover a square around the traveller. They fade toward its edges, where they
     would otherwise begin along a line.

   Imported for its effect, before any material is made. */

import {
  Color,
  ShaderChunk,
  Vector3,
  Vector4,
  type Material,
  type Mesh,
  type Object3D,
} from 'three'
import { CASTLE, GATE, HILL } from './path'
import { patch } from './shader'

const change = (chunk: 'fog_vertex' | 'shadowmap_pars_fragment', from: string, to: string) => {
  ShaderChunk[chunk] = ShaderChunk[chunk].split(from).join(to)
}

/* Which way the sun is, and what it adds to the mist around it, as it is seen on the screen. */
export const air = {
  uSunWay: { value: new Vector3(0, 1, 0) },
  uGlow: { value: new Color(0, 0, 0) },
  /* Over the palace's hill: how thick the mist is, and between which heights it pools. */
  uPalaceAir: { value: new Vector3(1, 0, 1) },
  /* The torches at the gate: where from the middle of the palace, and how big. They stand the same
     on either side of it, so there are only half as many to ask about. And what they all give. */
  uFires: { value: Array.from({ length: 4 }, () => new Vector4()) },
  uFire: { value: new Color(0, 0, 0) },
}
const REACH = CASTLE.x - GATE - 34
/* What their light does for a surface at `at` that faces `n`. */
export const FIRE_GLSL = `
  uniform vec4 uFires[4];
  uniform vec3 uFire;
  vec3 firelight(vec3 at, vec3 n) {
    if (at.x < ${REACH.toFixed(1)} || uFire.r <= 0.0) return vec3(0.0);
    vec3 here = at - vec3(${CASTLE.toArray()
      .map((v) => v.toFixed(2))
      .join(', ')});
    if (here.z < 0.0) { here.z = -here.z; n.z = -n.z; }
    float warmth = 0.0;
    for (int i = 0; i < 4; i++) {
      vec3 to = uFires[i].xyz - here;
      float far = dot(to, to);
      warmth += uFires[i].w * max(dot(n, to) * inversesqrt(far) * 0.75 + 0.25, 0.0)
        / (1.0 + far * 0.13 + far * far * 0.0009);
    }
    return uFire * warmth;
  }`
export const AIR_GLSL = `
  uniform vec3 uSunWay;
  uniform vec3 uGlow;
  uniform vec3 uPalaceAir;
  float palaceMist(vec3 at) {
    float pool = 1.0 - smoothstep(uPalaceAir.y, uPalaceAir.z, at.y);
    float out_ = smoothstep(66.0, 92.0, distance(at.xz, vec2(${CASTLE.x.toFixed(1)}, ${CASTLE.z.toFixed(1)})));
    return max(uPalaceAir.x, max(pool, out_));
  }
  float mistAt(vec3 at, float away, float near, float far) {
    float mist = smoothstep(near, far, away);
    float hill = smoothstep(${HILL[0].toFixed(1)}, ${HILL[1].toFixed(1)}, at.x);
    return hill > 0.0 ? mix(mist, palaceMist(at), hill) : mist;
  }
  vec3 airAt(vec3 base, vec3 way) {
    float near = max(dot(way, uSunWay), 0.0);
    near *= near;
    return base + uGlow * (0.3 * near + 0.7 * near * near * near);
  }`

change(
  'fog_vertex',
  'vFogDepth = - mvPosition.z;',
  'vFogDepth = length( mvPosition.xyz );\n\tvAirWay = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;',
)
ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG\n\tvarying float vFogDepth;\n\tvarying vec3 vAirWay;\n#endif`
ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vAirWay;
  uniform float fogNear;
  uniform float fogFar;
  ${AIR_GLSL}
#endif`
ShaderChunk.fog_fragment = `#ifdef USE_FOG
  float fogFactor = mistAt( cameraPosition + vAirWay, vFogDepth, fogNear, fogFar );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, airAt( fogColor, normalize( vAirWay ) ), fogFactor );
#endif`
change(
  'shadowmap_pars_fragment',
  'return mix( 1.0, shadow, shadowIntensity );',
  `vec2 rim = smoothstep( 0.0, 0.16, shadowCoord.xy ) * smoothstep( 0.0, 0.16, 1.0 - shadowCoord.xy );
   return mix( 1.0, shadow, shadowIntensity * rim.x * rim.y );`,
)

/* Lets everything under `root` know where the sun is; anything left out has plain mist. */
export function breathe(root: Object3D) {
  const done = new Set<Material>()
  root.traverse((o) => {
    const own = (o as Mesh).material as Material | Material[] | undefined
    for (const material of Array.isArray(own) ? own : own ? [own] : []) {
      if (done.has(material) || !(material as Material & { fog?: boolean }).fog) continue
      done.add(material)
      patch(material, 'air', (shader) => {
        Object.assign(shader.uniforms, air)
      })
    }
  })
}

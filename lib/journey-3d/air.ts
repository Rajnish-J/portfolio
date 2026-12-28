/* Two changes to how three draws every material here, both so that nothing ever pops:

   - Mist is measured from the lens itself, not along the way it points, so turning the camera
     never thickens or clears it. It is brighter toward the sun, and the sky is drawn with the
     same words (`airAt`), so whatever the mist takes goes into exactly the sky behind it.
   - The sun's shadows cover a square around the traveller. They fade toward its edges, where they
     would otherwise begin along a line.

   Imported for its effect, before any material is made. */

import { Color, ShaderChunk, Vector3, type Material, type Mesh, type Object3D } from 'three'
import { patch } from './shader'

const change = (chunk: 'fog_vertex' | 'shadowmap_pars_fragment', from: string, to: string) => {
  ShaderChunk[chunk] = ShaderChunk[chunk].split(from).join(to)
}

/* Which way the sun is, and what it adds to the mist around it, as it is seen on the screen. */
export const air = {
  uSunWay: { value: new Vector3(0, 1, 0) },
  uGlow: { value: new Color(0, 0, 0) },
}
export const AIR_GLSL = `
  uniform vec3 uSunWay;
  uniform vec3 uGlow;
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
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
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

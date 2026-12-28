/* One wind for the whole valley. Gusts are waves that cross the land, so a tree, the grass beneath
   it and the traveller's scarf each feel the same one as it reaches them. Worked out twice, in
   GLSL for whatever grows and here for whatever is moved by hand; the two must agree. */

import { smooth } from './path'

/* How hard it blows: 1 is a breeze, 2.6 the storm. Shared by every material. */
export const wind = { value: 1 }
/* Where it blows to: into the traveller's face, and a little across the road. */
export const DOWNWIND = { x: -0.94, z: 0.34 }

/* 0..1, how strong the gust is at a place and time. Crests are about 30 m apart. */
export function gustAt(x: number, z: number, time: number) {
  const along = x * DOWNWIND.x + z * DOWNWIND.z,
    across = z * DOWNWIND.x - x * DOWNWIND.z
  const swell = Math.sin(along * 0.21 - time * 1.25 + 1.3 * Math.sin(across * 0.13 + time * 0.21))
  const chop = Math.sin(along * 0.52 - time * 2.3 + across * 0.22 + 1.7)
  return smooth(-1.1, 1.4, swell + 0.45 * chop)
}

export const WIND_GLSL = `
  uniform float uTime;
  uniform float uWind;
  const vec3 DOWNWIND = vec3(${DOWNWIND.x}, 0.0, ${DOWNWIND.z});
  float gustAt(vec2 p) {
    float along = dot(p, DOWNWIND.xz), across = p.y * DOWNWIND.x - p.x * DOWNWIND.z;
    float swell = sin(along * 0.21 - uTime * 1.25 + 1.3 * sin(across * 0.13 + uTime * 0.21));
    float chop = sin(along * 0.52 - uTime * 2.3 + across * 0.22 + 1.7);
    return smoothstep(-1.1, 1.4, swell + 0.45 * chop);
  }`

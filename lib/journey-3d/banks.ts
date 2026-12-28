/* Land the mist has swallowed whole is the colour of the mist, and would be cut out in white against
   a blue sky. So the mist stands a little higher than the land does: this keeps the height of the
   furthest hills all the way round, as seen from the lens, and the sky is veiled up to that
   height and clears softly above it. A few bearings are looked along each frame. */

import type { Vector3 } from 'three'
import { air } from './air'
import { CASTLE, HILL, groundY, mix, smooth } from './path'

const BEARINGS = 72,
  EACH = 3, // looked along per frame
  VIEW = 13 // bearings to either side of the middle of the picture that could be in it
const TURN = (Math.PI * 2) / BEARINGS

export const BANK_GLSL = `
  uniform float uBank[${BEARINGS}];
  float bankAt(vec3 way) {
    float round = atan(way.z, way.x) * ${(1 / TURN).toFixed(5)} + ${BEARINGS}.0;
    int one = int(floor(round));
    float bank = mix(uBank[one % ${BEARINGS}], uBank[(one + 1) % ${BEARINGS}], fract(round));
    return 1.0 - smoothstep(bank + 0.012, bank + 0.2, way.y / max(length(way.xz), 0.001));
  }`

/* As the shaders have it (air.ts). */
function mistAt(x: number, y: number, z: number, away: number, near: number, far: number) {
  const mist = smooth(near, far, away),
    hill = smooth(HILL[0], HILL[1], x)
  if (!hill) return mist
  const { x: haze, y: low, z: high } = air.uPalaceAir.value
  const out = smooth(66, 92, Math.hypot(x - CASTLE.x, z - CASTLE.z))
  return mix(mist, Math.max(haze, 1 - smooth(low, high, y), out), hill)
}

export function createBanks() {
  const uBank = { value: new Float32Array(BEARINGS).fill(-1) }
  let turn = 0
  return {
    uBank,
    /* `facing` is the bearing of the middle of the picture: 0 along +x, and round toward +z. */
    look(eye: Vector3, facing: number, near: number, far: number) {
      const middle = Math.round(facing / TURN)
      for (let k = 0; k < EACH; k++) {
        turn = (turn + 1) % (VIEW * 2 + 1)
        const i = (((middle + turn - VIEW) % BEARINGS) + BEARINGS) % BEARINGS
        const cos = Math.cos(i * TURN),
          sin = Math.sin(i * TURN)
        let edge = -0.4
        for (let away = 40; away < 330; away *= 1.11) {
          const x = eye.x + cos * away,
            z = eye.z + sin * away
          if (Math.abs(z) > 90 || x > CASTLE.x + 80) break
          const y = groundY(x, z)
          if (mistAt(x, y, z, away, near, far) > 0.55) edge = Math.max(edge, (y - eye.y) / away)
        }
        uBank.value[i] = mix(uBank.value[i], edge, 0.4)
      }
    },
  }
}

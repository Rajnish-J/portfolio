/* The traveller's own time. Scrolling says how far to go; this says how fast, and it is never
   faster than somebody could walk it. Everything on stage reads this clock and not the
   scrollbar, so the camera, the weather and the words all keep company with the traveller. */

import { clamp01, damp, mix, roadAt, smooth } from './path'

const STROLL = 1.9, // metres a second, for a grown traveller
  HURRY = 2.7, // when the reader has got well ahead of them
  RESTING = 0.8 // seconds of story a second, where there is no road to cover
const EAGER = 1.5, // how hard they make for where the reader is
  WEIGHT = 6.5 // and how quickly they can change speed; well above four times EAGER, or they overshoot

export function createClock() {
  let T = -1,
    rate = 0
  return {
    get T() {
      return T
    },
    /* `size` is the traveller's height, `facing` how squarely (0..1) they face the way they go. */
    tick(goal: number, size: number, facing: number, dt: number) {
      if (T < 0) T = goal
      const left = goal - T
      const metres = (roadAt(T + 0.05) - roadAt(T - 0.05)) / 0.1
      const top = mix(STROLL, HURRY, smooth(1.4, 4, Math.abs(left))) * size
      const limit = Math.min(top / Math.max(metres, 0.01), mix(RESTING, 1.3, clamp01(metres)))
      const wanted = Math.max(-limit, Math.min(limit, left * EAGER)) * mix(0.1, 1, facing)
      rate = damp(rate, wanted, WEIGHT, dt)
      T += rate * dt
      return T
    },
    /* Be somewhere, at a standstill. */
    set(to: number) {
      T = to
      rate = 0
    },
  }
}

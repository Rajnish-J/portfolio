/* The things that stand beside the road: where each one is, how much ground it needs, and when the
   lens is on it. The jungle is planted round them (landscape.ts), and the traveller turns to look
   as he comes up (world.ts), so a thing added here is seen without anything else being told. */

import { Vector3 } from 'three'
import { headingAt, roadAt, roadPoint } from './path'

type Place = {
  T: number // the moment in the story at which the traveller draws level with it
  side: number // metres from the middle of the road; positive is toward the opening camera
  clear: number // radius kept free of plants
  look: number // height of the part worth looking at
  seen: [number, number] // from when until when nothing may be planted between it and the lens
}

/* Ground kept clear for things that are not worth a look of their own. */
const YARDS = [{ T: 61.7, along: 1.3, side: -2.6, clear: 1.7 }] // the second camp's shelter

const PLACES = {
  // growing up
  bicycle: { T: 3.7, side: -1.75, clear: 1.5, look: 0.6, seen: [0.8, 3.6] },
  cricket: { T: 5.6, side: 1.75, clear: 1.2, look: 0.4, seen: [4.2, 7.4] },
  computer: { T: 7.9, side: 2.7, clear: 1.2, look: 0.9, seen: [5, 8.6] },
  // the camp where college ends: a step short of where he rests, so that he looks at the fire on
  // the way up to it, and then past it to the castle
  summit: { T: 28.9, side: 3, clear: 2.9, look: 0.5, seen: [25, 37.5] },
  // working
  desk: { T: 41.3, side: 1.9, clear: 1.5, look: 0.9, seen: [38.4, 41.4] },
  star: { T: 55.7, side: 1.9, clear: 1.3, look: 1.5, seen: [52.8, 55.9] },
  // the helpers, in a ring about the second camp's fire
  helpers: { T: 61.7, side: 2.1, clear: 2.8, look: 0.6, seen: [57.2, 61.8] },
  tent: { T: 72.4, side: -3.5, clear: 3, look: 1.4, seen: [67.6, 71.6] },
} satisfies Record<string, Place>
export type StopName = keyof typeof PLACES

export type Stop = Place & { s: number; at: Vector3; heading: number; focus: Vector3 }

export const STOPS = Object.fromEntries(
  Object.entries(PLACES).map(([name, place]) => {
    const s = roadAt(place.T)
    const at = roadPoint(s, place.side)
    const focus = at.clone()
    focus.y += place.look
    return [name, { ...place, s, at, focus, heading: headingAt(s) }]
  }),
) as Record<StopName, Stop>

const all = Object.values(STOPS)
const cleared = [
  ...all,
  ...YARDS.map(({ T, along, side, clear }) => ({ at: roadPoint(roadAt(T) + along, side), clear })),
]

/* Whether something `radius` across would be standing in one of them. */
export const taken = (x: number, z: number, radius = 0) =>
  cleared.some(({ at, clear }) => Math.hypot(x - at.x, z - at.z) < clear + radius)

/* What there is to look at from `s` metres along the road, and how much it draws the eye: from a
   few steps before it until just past it. */
export function sightAt(s: number) {
  for (const stop of all) {
    const ahead = stop.s - s
    if (ahead > -0.6 && ahead < 5.5)
      return { focus: stop.focus, pull: Math.min(1, (ahead + 0.6) / 0.9, (5.5 - ahead) / 1.6) }
  }
  return null
}

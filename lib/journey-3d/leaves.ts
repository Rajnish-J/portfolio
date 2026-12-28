/* Where each leaf is on the sheet that every plant is cut from (public/journey/tex/leaves.webp).
   The sheet is photographs in greys: each plant brings its own green, and `BRIGHT` puts back the
   light that taking the green out takes away. Colour runs on past every edge, so no outline goes
   dark. */

import { mix } from './path'

export const BRIGHT = 2.15

/* As left, top, right, bottom in 0..1. */
type Cell = readonly [number, number, number, number]
const CELLS = {
  broad: [0, 0, 0.5, 0.5],
  fine: [0.5, 0, 1, 0.5],
  palm: [0, 0.5, 0.25, 1],
  fern: [0.25, 0.5, 0.5, 1],
  blade: [0.5, 0.5, 0.75, 1],
  grass: [0.75, 0.5, 1, 0.875],
  plain: [0.8, 0.9, 0.96, 0.98],
} satisfies Record<string, Cell>
export type Leaf = keyof typeof CELLS

const EDGE = 0.008 // clear space kept round each photograph
/* A point in one: `u` across it, `v` up from its foot. */
export function on(leaf: Leaf, u: number, v: number): [number, number] {
  const [l, t, r, b] = CELLS[leaf]
  return [mix(l + EDGE, r - EDGE, u), mix(b - EDGE, t + EDGE, v)]
}

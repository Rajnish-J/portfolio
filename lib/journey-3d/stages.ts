/* Growing up along the road. The scarf is the one thing that never changes; everything else is
   read off story time here, so scrolling back makes them younger again. */

import { mix, smooth } from './path'

/* Height by story time, 1 being fully grown. */
const GROWTH: [number, number][] = [
  [4.6, 0.74],
  [7, 0.85],
  [10.6, 0.95],
  [14, 0.96],
  [23.5, 1],
]

export type Stage = ReturnType<typeof stageAt>

export function stageAt(T: number) {
  let size = GROWTH[0][1]
  for (let i = 1; i < GROWTH.length; i++)
    size = mix(size, GROWTH[i][1], smooth(GROWTH[i - 1][0], GROWTH[i][0], T))
  const young = 1 - smooth(4.6, 10.4, T)
  return {
    size,
    young, // 1 as a schoolchild: larger head, shorter legs, a bounce in the walk
    trousers: smooth(4.7, 6, T), // shorts until higher secondary
    student: smooth(7.6, 10, T), // out of the school shirt
    grown: smooth(22.6, 24.4, T), // and into a field jacket
    hat: smooth(8.4, 9.9, T), // put on passing through the gateway
    bedroll: smooth(9, 10.4, T),
    lantern: smooth(23, 24.4, T), // carried from graduation: a piece of the castle's own light
    stick: smooth(35.6, 36.8, T), // cut while resting at the summit, for the climb
  }
}

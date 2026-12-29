/* The palace itself: three terraces of galleries, four towers at their corners, and the great one
   in the middle. Built round (0, 0, 0), the middle of its courtyard; the road comes from -x. */

import { Carving, archway } from './carving'

/* What each part is called, so that it can be lit when its time comes (palace.ts). */
export type Wing =
  'always' | 'intern' | 'onJob' | 'trainee' | 'award' | 'associate' | 'courses' | 'azure' | 'future'

export const TOP = 53.5 // of the last finial
const FRONT = -22

export async function palaceStone(breathe: () => Promise<unknown> | void) {
  const c = new Carving()

  /* ---------- side courts, a step down on either hand ---------- */
  for (const side of [-1, 1]) {
    const z = side * 37
    c.mass([FRONT + 6, 12], 6, [-9, 2.4], { z })
    c.relief(11, 5.4, [FRONT + 6, -4.6, z])
    c.pavilion([FRONT + 9.5, 2.4, z + side * 2.4], 2.1, 3, side < 0, 'courses')
  }

  /* ---------- the first terrace ---------- */
  await breathe()
  c.mass([FRONT, 24], 31.5, [-6, 6.4])
  c.relief(24, 4.6, [FRONT, 0.4, -18.6])
  c.relief(24, 4.6, [FRONT, 0.4, 18.6])
  c.flight([FRONT - 7, FRONT + 0.4], [0, 6.4], 4.2, { count: 16 })
  c.gallery(21.5, [FRONT + 3.2, 6.4, -16.6], 'intern')
  c.gallery(21.5, [FRONT + 3.2, 6.4, 16.6], 'onJob')
  // the way through, in the middle of them
  for (const side of [-1, 1]) c.box([4.2, 6.4, 1.4], [FRONT + 3.2, 6.4, side * 4.9], 1.04)
  c.box([4.8, 0.9, 11.6], [FRONT + 3.2, 12.8, 0], 1.1)
  c.box([4.2, 1.1, 9], [FRONT + 3.2, 13.7, 0], 1)
  c.dome([FRONT + 3.2, 14.6, 0], 2.5, true)
  for (const side of [-1, 1]) {
    c.pavilion([FRONT + 3.4, 6.4, side * 29.2], 2.6, 4.2, side > 0, side < 0 ? 'intern' : 'onJob')
    c.gallery(26, [6, 6.4, side * 29], side < 0 ? 'intern' : 'onJob', {
      turn: (side * Math.PI) / 2,
      tall: 3.9,
    })
  }

  /* ---------- the second ---------- */
  await breathe()
  c.mass([-13.5, 20], 21, [6.4, 14.4])
  c.relief(15.5, 5.2, [-13.5, 7.8, -12.9])
  c.relief(15.5, 5.2, [-13.5, 7.8, 12.9])
  c.flight([-18, -13], [6.4, 14.4], 3.2, { count: 16 })
  c.gallery(12, [-10.6, 14.4, -9.6], 'trainee', { tall: 4 })
  c.gallery(12, [-10.6, 14.4, 9.6], 'trainee', { tall: 4 })
  const towers: [number, number, number, number, Wing][] = [
    // x, z, radius, height, when
    [-8.6, -18.4, 3.5, 17.5, 'award'],
    [-8.6, 18.4, 3.5, 15.5, 'trainee'],
    [14, -17.4, 3.7, 20.5, 'azure'],
    [14, 17.4, 3.7, 18.5, 'azure'],
  ]
  for (const [x, z, r, h, wing] of towers) {
    await breathe()
    c.mass([x - r - 0.7, x + r + 0.7], r + 0.7, [6.4, 16], { z })
    c.spire([x, 16, z], r, h, 6, { wing })
  }

  /* ---------- the third, and the great tower ---------- */
  await breathe()
  c.mass([-6.5, 16], 12.4, [14.4, 21.6])
  c.relief(7.6, 4.6, [-6.5, 15.8, -8])
  c.relief(7.6, 4.6, [-6.5, 15.8, 8])
  c.flight([-10.6, -6], [14.4, 21.6], 2.5, { count: 14 })
  for (const side of [-1, 1]) c.pavilion([-4.2, 21.6, side * 9.6], 1.9, 3.1, side < 0, 'courses')
  c.mass([-2.4, 13.4], 7.7, [21.6, 27.4])
  // porches on the four sides of it
  for (const [x, z, turn] of [
    [-3.4, 0, 0],
    [5.5, -8.6, -Math.PI / 2],
    [5.5, 8.6, Math.PI / 2],
  ] as const) {
    c.put(archway(4.4, 6.2, 3, 4.6), [x, 21.6, z], { turn: -Math.PI / 2 + turn, shade: 1.08 })
    c.pane(2.7, 4.3, [x + 0.1 * Math.cos(turn), 21.7, z - 0.1 * Math.sin(turn)], 'associate', turn)
  }
  for (const z of [-5.4, 5.4]) c.pane(1.3, 3, [-2.5, 23.2, z], 'associate')
  // the light that was always on
  c.pane(1.5, 2.6, [-1.15, 28.9, 0], 'always')
  await breathe()
  c.spire([5.5, 27.4, 0], 6.5, 17.4, 8, { wing: 'associate', gold: true })
  // and the lantern room under the last of its roofs
  for (let i = 0; i < 5; i++) {
    const a = ((i - 2) / 5) * Math.PI
    c.pane(0.75, 1.7, [5.5 - Math.cos(a) * 2.5, 44.2, Math.sin(a) * 2.5], 'future', a)
  }
  return c
}

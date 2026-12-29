/* Keeps the scene moving on whatever it is running on. When frames come slowly it gives things up
   in the order they are missed least: first how often shadows are redrawn and how far off small
   plants are drawn, and only then pixels, and never more than a quarter of those: a soft picture is
   the first thing anyone sees. The walk opens on its heaviest view, so once frames have come easily
   for a while it takes a step back up, but only a few times, and not again after one that proved
   too much: the picture must not swim between two settings. If giving things up turns out not to
   be the cure, as on a screen that is itself held to 30 frames a second, it takes them back.

   A phone starts from the middle instead, so that the first thing it does is not to stutter; and
   it may go one step further down, since on so small a screen a slow walk is worse than a soft one. */

export type Effort = {
  sharpness: number // share of the screen's own pixels, each way
  shadows: number // redrawn once in this many frames
  reach: number // share of the usual distance at which small plants are still drawn
}
const EFFORTS: Effort[] = [
  { sharpness: 1, shadows: 1, reach: 1 },
  { sharpness: 1, shadows: 3, reach: 0.72 },
  { sharpness: 0.87, shadows: 3, reach: 0.72 },
  { sharpness: 0.75, shadows: 3, reach: 0.6 },
]
const PHONE: Effort[] = [...EFFORTS, { sharpness: 0.62, shadows: 4, reach: 0.5 }]
const SLOW = 24 // milliseconds; anything quicker will do, and
const EASY = 17.5 // anything quicker than this has room to spare: 60 frames a second
const CALM = 3 // how many easy windows in a row before a step back up, and
const CLIMBS = 4 // how many such steps there may be
const WINDOW = 1500 // how long to watch before judging, and
const ENOUGH = 14 // how many frames at the least

export function createGovernor(heavy: boolean, apply: (effort: Effort) => void) {
  const efforts = heavy ? EFFORTS : PHONE
  let level = heavy ? 0 : 2,
    done = false,
    warm = 0,
    spent = 0,
    calm = 0,
    climbs = CLIMBS,
    climbed = false, // just now, and not yet judged
    frames: number[] = [],
    typical: number[] = [] // the usual frame at each step, while looking for one that will do
  const set = (to: number) => {
    if (to !== level) apply(efforts[(level = to)])
  }
  if (level) apply(efforts[level])
  return {
    /* Told the time between each frame and the next. */
    frame(ms: number) {
      if (done || ms > 1000) return // that was a hidden tab, not a slow frame
      // the first moments are spent loading, and say nothing of what follows
      if ((warm += ms) < 1500) return
      frames.push(ms)
      if ((spent += ms) < WINDOW || frames.length < ENOUGH) return
      const usual = frames.sort((a, b) => a - b)[frames.length >> 1]
      frames = []
      spent = 0
      if (usual < SLOW) {
        typical = []
        calm = usual < EASY ? calm + 1 : 0
        if (level > 0 && climbs > 0 && calm >= CALM) {
          calm = 0
          climbs--
          climbed = true
          set(level - 1)
        } else climbed = false
        return
      }
      calm = 0
      if (climbed) climbs = 0
      climbed = false
      typical[level] = usual
      if (level < efforts.length - 1) return set(level + 1)
      // none was enough: keep the best looking that did about as well as any
      const best = Math.min(...typical.filter(Boolean))
      done = true
      set(typical.findIndex((one) => one <= best * 1.1))
    },
  }
}

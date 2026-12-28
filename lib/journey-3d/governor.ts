/* Keeps the scene moving on whatever it is running on. When frames come slowly it gives things up
   in the order they are missed least: first how often shadows are redrawn and how far off small
   plants are drawn, and only then pixels, and never more than a quarter of those: a soft picture is
   the first thing anyone sees. It only ever steps down, so the picture never swims between two
   settings, and goes back only if giving things up turns out not to be the cure, as on a screen
   that is itself held to 30 frames a second. */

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
const SLOW = 24 // milliseconds; anything quicker is left alone
const WINDOW = 1500 // how long to watch before judging, and
const ENOUGH = 14 // how many frames at the least

export function createGovernor(apply: (effort: Effort) => void) {
  let level = 0,
    done = false,
    warm = 0,
    spent = 0,
    frames: number[] = [],
    typical: number[] = [] // the usual frame at each step, while looking for one that will do
  const set = (to: number) => {
    if (to !== level) apply(EFFORTS[(level = to)])
  }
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
        return
      }
      typical[level] = usual
      if (level < EFFORTS.length - 1) return set(level + 1)
      // none was enough: keep the best looking that did about as well as any
      const best = Math.min(...typical.filter(Boolean))
      done = true
      set(typical.findIndex((one) => one <= best * 1.1))
    },
  }
}

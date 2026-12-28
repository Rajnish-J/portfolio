/* Keeps the scene moving on whatever it is running on. When frames come slowly the picture is
   drawn with fewer pixels, which costs far less to look at than a stutter does: the boards are
   ordinary HTML over it and stay sharp. It only ever steps down, so the picture never swims
   between two settings, and goes back only if fewer pixels turn out not to be the cure, as on a
   screen that is itself held to 30 frames a second. */

export const SHARPNESS = [1, 0.72, 0.52]
const SLOW = 24 // milliseconds; anything quicker is left alone
const WINDOW = 1500 // how long to watch before judging, and
const ENOUGH = 14 // how many frames at the least

export function createGovernor(apply: (sharpness: number, level: number) => void) {
  let level = 0,
    done = false,
    warm = 0,
    spent = 0,
    frames: number[] = [],
    typical: number[] = [] // the usual frame at each step, while looking for one that will do
  const set = (to: number) => {
    if (to !== level) apply(SHARPNESS[(level = to)], to)
  }
  return {
    /* Told the time between each frame and the next. */
    frame(ms: number) {
      if (done || ms > 1000) return // that was a hidden tab, not a slow frame
      // the first moments are spent loading, and say nothing of what follows
      if ((warm += ms) < 1000) return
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
      if (level < SHARPNESS.length - 1) return set(level + 1)
      // none was enough: keep the sharpest that did about as well as any
      const best = Math.min(...typical.filter(Boolean))
      done = true
      set(typical.findIndex((one) => one <= best * 1.1))
    },
  }
}

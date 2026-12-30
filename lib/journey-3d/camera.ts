/* The camera route: one shot list for the whole story, keyed to authored time so each framing
   arrives with its words. Offsets are from the traveller, in a frame that faces along the road
   or, as `seek` goes to 1, toward the castle. Angles are degrees; negative pan looks left. */

import { type PerspectiveCamera, Vector3 } from 'three'
import { TOTAL } from '@/lib/journey-motion'
import { CASTLE, GATE, groundY, headingAt, mix, roadAt, roadPoint, smooth } from './path'
import { STOPS } from './stops'

const FIELDS = ['back', 'side', 'up', 'pan', 'tilt', 'fov', 'seek', 'near', 'far'] as const
type Shot = Record<(typeof FIELDS)[number], number>

//  T,    back, side, up,  pan, tilt, fov, seek, mist from, mist to
const ROUTE = [
  // the first step — beside them, low, the forest close
  [0, 1.2, 9.6, 1.5, -72, 4.8, 32, 0, 9, 46],
  [3.2, 4.2, 8.6, 1.7, -48, 4, 33, 0, 10, 57],
  // finding my way — swing behind, and there it is
  [6.6, 9.5, 3, 1.9, -6, 5.5, 40, 1, 12, 74],
  [8.4, 7.6, 2.4, 1.8, -5, 5, 41, 1, 13, 80],
  // a new world opens — through the gateway; the words are on the right here
  [10.3, 6, 2, 1.7, 8, 2.8, 42, 1, 15, 98],
  [13.2, 7.6, 2.4, 1.9, 8, 4.5, 43, 1, 17, 115],
  // the adventure begins — side on across the open valley
  [15.6, 2.6, 9.4, 1.6, -62, 5, 36, 0, 18, 120],
  [17.6, 2, 10.5, 1.8, -66, 4.5, 37, 0, 15, 95],
  // obstacles — wide of the bridge, over the drop
  [19.7, 1.5, 14, 2, -75, 1, 41, 0, 11, 58],
  [21.4, 1.5, 13, 1.6, -73, 2, 41, 0, 11, 60],
  // direction — climbing after them
  [23.8, 9, 5, 1.2, -10, 10, 42, 1, 13, 84],
  [26.4, 11, 4.4, 1, -8, 11, 43, 1, 16, 110],
  // the summit — low behind, traveller and castle on one line under the words
  [28, 14, 1.3, 1, 0, 12.5, 43, 1, 20, 135],
  [31.4, 13.5, 2, 1.3, -2, 12, 43, 1, 20, 140],
  // the journey continues — drift round while they rest
  [33.4, 15, 6.4, 3, -11, 2.5, 44, 1, 20, 140],
  [35.8, 13.5, 6.2, 3.2, -11, 1.5, 44, 1, 20, 140],
  // the path did not end — down off the summit
  [38.6, 8.4, 6, 3, -14, -1, 44, 1, 19.5, 140],
  [39.9, 6, 10, 5.4, -33, -8, 43, 1, 19.5, 140],
  // higher ground — out over the falling side, looking up. From here to the end every shot holds
  // the traveller at one side of the palace, and its gate is larger in each than in the one before
  [41.7, 6.2, 9.7, 3.2, -31, 1.6, 52, 1, 19.5, 140],
  [43.4, 7.9, 8.2, 1.8, -24.4, 6, 46, 1, 19.5, 140],
  [45, 8.8, 7.2, 1.3, -20.2, 8, 40.6, 1, 19.5, 140],
  // the castle is real now
  [47.6, 10.2, 6.1, 1.3, -14.6, 8.9, 38.4, 1, 19.5, 140],
  [51.2, 9.6, 5.7, 1.3, -14, 9, 38, 1, 19.5, 141],
  // the star — alongside, with the stone ahead of them
  [53.6, 8.8, 6.5, 1.4, -17.9, 8.2, 41, 1, 19.5, 143],
  [55.4, 8.7, 6.7, 1.5, -19.2, 8.3, 42, 1, 19.5, 144],
  // current quest — the helpers at work beside the road
  [58.2, 8.4, 6.8, 1.4, -20.2, 9.2, 42, 1, 20, 146],
  [61.4, 8.2, 7.1, 1.5, -21.4, 10.1, 43.5, 1, 20, 148],
  // new skills — behind again, and the towers standing over the board's shoulder
  [64, 9.2, 7.1, 1.4, -18.4, 11, 43.2, 1, 20, 150],
  [66.2, 8.7, 7.4, 1.5, -20, 11.2, 45, 1, 20, 151],
  // the summit gathering — wide enough for the tent
  [68.8, 6.4, 10.4, 1.8, -34, 11.5, 52.6, 1, 20, 153],
  [70.8, 5.7, 10.8, 1.9, -36.4, 12.2, 55, 1, 20, 154],
  // the badge
  [73.2, 7.6, 9.3, 1.5, -28.1, 13.7, 51.4, 1, 21, 158],
  [75.2, 8, 9.2, 1.7, -27, 14, 52.4, 1, 22, 162],
  // so he keeps climbing — round behind them, before the gate
  [78, 10.3, 3.9, 1.7, -12.4, 14.1, 52.6, 1, 24, 175],
]

/* Arrivals: just before a great milestone's board comes down, the lens swings out round the
   traveller and home again. Written in story time, so it runs backwards as well as it runs on. */
const SWEEPS = [
  { T: 23.1, reach: 1.7, turn: 0.42 }, // graduation
  { T: 52.2, reach: 1.5, turn: 0.4 }, // the star
  { T: 56.7, reach: 1.5, turn: 0.4 }, // the job he has now
  { T: 71.9, reach: 1.5, turn: 0.36 }, // the badge
]
const sweepAt = (T: number) =>
  SWEEPS.reduce((sum, one) => {
    const u = 1 - Math.min(1, Math.abs(T - one.T) / one.reach)
    return sum + one.turn * u * u * (3 - 2 * u)
  }, 0)

/* Monotone cubic through the keys: no stop at every key, and no overshoot between them. */
export function track(keys: number[][], column: number, T: number) {
  const n = keys.length - 1
  if (T <= keys[0][0]) return keys[0][column]
  if (T >= keys[n][0]) return keys[n][column]
  let i = 0
  while (T > keys[i + 1][0]) i++
  const slope = (k: number) =>
    (keys[k + 1][column] - keys[k][column]) / (keys[k + 1][0] - keys[k][0])
  const tangent = (k: number) => {
    if (k === 0 || k === n) return 0
    const a = slope(k - 1),
      b = slope(k)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const h = keys[i + 1][0] - keys[i][0],
    t = (T - keys[i][0]) / h
  const t2 = t * t,
    t3 = t2 * t
  return (
    (2 * t3 - 3 * t2 + 1) * keys[i][column] +
    (t3 - 2 * t2 + t) * h * tangent(i) +
    (3 * t2 - 2 * t3) * keys[i + 1][column] +
    (t3 - t2) * h * tangent(i + 1)
  )
}

const shot = {} as Shot
const base = new Vector3()
const RAD = Math.PI / 180

/* Where the lens is, and which way it points, for a traveller at `s` in moment `T`.
   `narrow` (0..1) reframes for portrait screens: words, then castle, then road, stacked. */
export function frameAt(T: number, s: number, narrow: number, eye: Vector3) {
  FIELDS.forEach((f, i) => (shot[f] = track(ROUTE, i + 1, T)))
  roadPoint(s, 0, base)
  const road = headingAt(s, 7)
  const castle = Math.atan2(-(CASTLE.z - base.z), CASTLE.x - base.x)
  const face = mix(road, castle, shot.seek) + sweepAt(T)
  const fx = Math.cos(face),
    fz = -Math.sin(face)

  // the tallest boards — the three paths, and the jobs with results — cover the most of a tall
  // screen: stand further off and look higher, so the castle comes out from under them
  const jobs = smooth(41, 43.2, T) * (1 - smooth(75.6, 77.4, T)),
    paths = smooth(31.4, 33, T) * (1 - smooth(35.4, 37.4, T))
  const wordy = narrow * Math.max(jobs, paths)
  const back = shot.back * (1 + narrow * 0.2 + wordy * 0.5)
  const side = shot.side * (1 - narrow * mix(0.1, 0.5, shot.seek))
  eye.set(base.x - fx * back - fz * side, base.y + shot.up, base.z - fz * back + fx * side)
  eye.y = Math.max(eye.y, groundY(eye.x, eye.z) + 0.7)

  // the bearing back to the traveller decides how a tall frame is centred
  const bearing = Math.atan2(-side, back) / RAD
  const centred = Math.min(mix(bearing + 5, bearing * 0.45, shot.seek), bearing + 9)
  const pan = mix(shot.pan, centred, narrow)
  const tilt =
    shot.tilt +
    narrow * mix(0.5, 7, shot.seek) * smooth(-7, 3, shot.tilt) +
    narrow * (paths * 8.5 + jobs * 3.2)
  return {
    yaw: face - pan * RAD,
    pitch: tilt * RAD,
    fov: shot.fov + narrow * 13,
    near: shot.near,
    far: shot.far,
  }
}

export function applyFrame(camera: PerspectiveCamera, eye: Vector3, f: ReturnType<typeof frameAt>) {
  camera.position.copy(eye)
  camera.rotation.set(f.pitch, f.yaw - Math.PI / 2, 0, 'YXZ')
  camera.fov = f.fov
  camera.updateProjectionMatrix()
}

/* Every line of sight that matters — lens to traveller, and lens to castle wherever a shot is
   built around it — so nothing gets planted across one. `thin` is how close a trunk may stand. */
export function sightLines(narrow: number) {
  const lines: { from: Vector3; to: Vector3; thin: number }[] = []
  for (let T = 0; T <= TOTAL; T += 0.25) {
    const from = new Vector3()
    frameAt(T, roadAt(T), narrow, from)
    const walker = roadPoint(roadAt(T))
    walker.y += 1
    lines.push({ from, to: walker, thin: 1 })
    if (T % 0.5 || T < 4.5 || shot.seek < 0.95) continue
    const keep = CASTLE.clone()
    keep.y += 32
    lines.push({ from, to: from.clone().lerp(keep, 0.4), thin: 3 })
    if (T < 60) continue
    const gate = new Vector3(CASTLE.x - GATE, CASTLE.y + 5, CASTLE.z)
    lines.push({ from, to: from.clone().lerp(gate, 0.92), thin: 4 })
  }
  // and to whatever stands beside the road, for as long as it is what there is to see
  for (const { focus, seen } of Object.values(STOPS))
    for (let T = seen[0]; T <= seen[1]; T += 0.25) {
      const from = new Vector3()
      frameAt(T, roadAt(T), narrow, from)
      lines.push({ from, to: focus, thin: 0.8 })
    }
  return lines
}

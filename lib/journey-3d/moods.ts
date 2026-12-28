/* The light along the road, by story time. By day the journey runs from morning mist to evening,
   with the storm where the 2D scene had it, over the bridge; by night it is one long moonlit walk.
   The page's own background follows `sky`, so the words always sit in the same air as the scene. */

import { Color } from 'three'
import { mix, smooth } from './path'

export type Mood = {
  sky: Color
  sun: Color
  sunPower: number // these two multiply the palette's own
  fillPower: number
  rain: number
  wind: number // 1 is the usual breeze
  shafts: number // sunbeams through the canopy
  haze: number // mist lying along the ground
}
type Key = [
  T: number,
  sky: string,
  sun: string,
  sunPower: number,
  fillPower: number,
  rain: number,
  wind: number,
  shafts: number,
  haze: number,
]

const DAY: Key[] = [
  // the first step: early, and the mist not yet up
  [0, '#dde3d3', '#ffe2b0', 0.96, 1, 0, 0.7, 1, 1],
  [6, '#d6dfd2', '#ffe8bf', 1, 1, 0, 0.9, 0.8, 0.5],
  // the valley, wide open
  [11, '#cbdade', '#fff0d4', 1.08, 1, 0, 1, 0.2, 0.1],
  [15.4, '#c4d2d3', '#ffedd0', 1, 1, 0, 1.3, 0, 0.1],
  // obstacles
  [18.4, '#98a4a5', '#cfdadb', 0.2, 1.15, 1, 2.6, 0, 0.7],
  [21.4, '#98a4a5', '#cfdadb', 0.2, 1.15, 1, 2.6, 0, 0.7],
  // and out the other side
  [24.4, '#cfdcdc', '#ffecc8', 1.06, 1, 0, 1.2, 0, 0.6],
  [28, '#cbdbe1', '#ffe9c2', 1.12, 1, 0, 1, 0, 0.3],
  [36, '#cfdbda', '#ffe0ac', 1.1, 1, 0, 1, 0, 0.3],
  [43, '#d3dcd6', '#ffdca4', 1.08, 1, 0, 1.2, 0, 0.2],
  // evening comes on toward the palace
  [50, '#dadccd', '#ffd596', 1.08, 0.97, 0, 1, 0, 0.3],
  [58, '#e4d7bd', '#ffc981', 1.08, 0.94, 0, 0.9, 0, 0.4],
  [67, '#e8caa6', '#ffb767', 1.06, 0.92, 0, 1.1, 0, 0.35],
  // and the last of it as the road runs out
  [78, '#e2b691', '#ffb068', 1.04, 0.95, 0, 0.9, 0, 0.5],
]
const NIGHT: Key[] = [
  [0, '#13262a', '#bcd8ea', 1, 1, 0, 0.7, 0.55, 1],
  [6, '#13272a', '#c3dcec', 1.06, 1, 0, 0.9, 0.5, 0.5],
  [11, '#152b30', '#cbe2f0', 1.16, 1.04, 0, 1, 0.1, 0.2],
  [15.4, '#142a2e', '#c6deed', 1.1, 1, 0, 1.3, 0, 0.2],
  [18.4, '#12262a', '#a9c4ce', 0.85, 1.22, 1, 2.6, 0, 0.6],
  [21.4, '#12262a', '#a9c4ce', 0.85, 1.22, 1, 2.6, 0, 0.6],
  [24.4, '#142a30', '#c8e0ef', 1.1, 1, 0, 1.2, 0, 0.6],
  [28, '#173038', '#d2e6f3', 1.2, 1.05, 0, 1, 0, 0.3],
  [43, '#152c33', '#cbe2f0', 1.14, 1, 0, 1.2, 0, 0.3],
  [52, '#1a343c', '#d4e7f1', 1.18, 1.06, 0, 1.05, 0, 0.36],
  [67, '#1a353f', '#d6e8f2', 1.18, 1.08, 0, 1.1, 0, 0.36],
  // the first grey before dawn
  [78, '#27434d', '#e2eef4', 1.24, 1.14, 0, 0.9, 0, 0.45],
]

const mood: Mood = {
  sky: new Color(),
  sun: new Color(),
  sunPower: 1,
  fillPower: 1,
  rain: 0,
  wind: 1,
  shafts: 0,
  haze: 0,
}
const next = new Color()

export function moodAt(T: number, dark: boolean) {
  const keys = dark ? NIGHT : DAY
  let i = 1
  while (i < keys.length - 1 && T > keys[i][0]) i++
  const a = keys[i - 1],
    b = keys[i],
    t = smooth(a[0], b[0], T)
  mood.sky.set(a[1]).lerp(next.set(b[1]), t)
  mood.sun.set(a[2]).lerp(next.set(b[2]), t)
  mood.sunPower = mix(a[3], b[3], t)
  mood.fillPower = mix(a[4], b[4], t)
  mood.rain = mix(a[5], b[5], t)
  mood.wind = mix(a[6], b[6], t)
  mood.shafts = mix(a[7], b[7], t)
  mood.haze = mix(a[8], b[8], t)
  return mood
}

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
  [0, '#dde7d2', '#ffe9bd', 0.94, 1, 0, 0.7, 1, 1],
  [6, '#dce6cc', '#ffedc4', 1, 1, 0, 0.9, 0.8, 0.5],
  // the valley, wide open
  [11, '#dce9d3', '#fff3d6', 1.1, 1.02, 0, 1, 0.2, 0.1],
  [15.4, '#d6e2cf', '#fff0d2', 1, 1, 0, 1.3, 0, 0.1],
  // obstacles
  [18.4, '#b7c4b8', '#cfdccf', 0.34, 1.02, 1, 2.6, 0, 0.7],
  [21.4, '#b7c4b8', '#cfdccf', 0.34, 1.02, 1, 2.6, 0, 0.7],
  // and out the other side
  [24.4, '#dbe5cc', '#ffe9b8', 1.05, 1, 0, 1.2, 0, 0.6],
  [28, '#ebe8cb', '#ffe2a6', 1.14, 0.98, 0, 1, 0, 0.3],
  [36, '#e9e7cb', '#ffe4ac', 1.1, 1, 0, 1, 0, 0.3],
  [43, '#e0e7cc', '#ffeac0', 1.05, 1, 0, 1.2, 0, 0.2],
  // evening comes on toward the castle
  [50, '#ebe5c6', '#ffdc9c', 1.08, 0.96, 0, 1, 0, 0.3],
  [58, '#f3dfb9', '#ffc87c', 1.14, 0.9, 0, 0.9, 0, 0.4],
  [67, '#f2d3aa', '#ffb469', 1.12, 0.88, 0, 1.1, 0, 0.35],
  // and the last of it as the road runs out
  [78, '#e9bf9d', '#ff9c5c', 1.04, 0.9, 0, 0.9, 0, 0.5],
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

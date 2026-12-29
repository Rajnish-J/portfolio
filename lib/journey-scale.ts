/* The wooden scale over the 3D journey: which milestones are cut in it and their dates, which level of the adventure each belongs to, and how far along it a moment of the story is.

   No career facts here: every mark is a beat of lib/journey-beats.ts that speaks for a milestone, and
   takes its date and name from lib/journey-story.ts, with the month wherever the date there has one. A milestone added there gets a mark by itself. */

import { beats } from '@/lib/journey-beats'
import { clamp } from '@/lib/journey-motion'
import { journeyStory } from '@/lib/journey-story'

/* The levels, each from the milestone that opens it until the next one does. */
const LEVELS: { from: string; name: string }[] = [
  { from: 'beginning', name: 'Early years' },
  { from: 'engineering', name: 'College' },
  { from: 'intern', name: 'First job' },
  { from: 'associate', name: 'Today' },
  { from: 'future', name: 'The road ahead' },
]

export type Mark = {
  at: number // when the traveller gets there, in authored seconds
  out: number // and when he leaves
  level: number // counted from 1
  levelName: string
  opens: boolean // whether it is the first of its level
  when: string
  name: string
  month?: string // 'Aug', or 'Mid' where that is all there is to say
  year: string // or 'Future'
}

let level = 0
export const marks: Mark[] = beats.flatMap(({ at, out, ids }) => {
  const step = journeyStory.find(({ id }) => id === ids?.[0])
  if (!step) return [] // a line of the story, and not a place in it
  const opens = LEVELS[level]?.from === step.id
  if (opens) level++
  // 'August 2024 — January 2025' is when he got there, and only that: Aug 2024
  const when = step.date.split(' — ')[0].replace(/^([A-Z][a-z]{2})[a-z]+ (?=\d)/, '$1 ')
  const [, month, year] = when.match(/^(?:(\S+) )?(\S+)$/) ?? [, , when]
  return {
    at,
    out,
    level,
    levelName: LEVELS[level - 1].name,
    opens,
    when,
    name: step.short ?? step.role,
    month,
    year,
  }
})

/* The last mark reached by `T`. The first counts as reached from the start. */
export function markAt(T: number) {
  let i = 0
  while (i < marks.length - 1 && T >= marks[i + 1].at) i++
  return i
}

const LINGER = 0.22 // how much of the way to the next mark goes by while a board is still being read

/* How far along the scale `T` is, 0..1, with the marks evenly spaced on it. */
export function alongScale(T: number) {
  const i = markAt(T),
    here = marks[i],
    next = marks[i + 1]
  if (!next) return 1
  const reading = clamp((T - here.at) / (here.out - here.at), 0, 1),
    walking = clamp((T - here.out) / (next.at - here.out), 0, 1)
  return (i + LINGER * reading + (1 - LINGER) * walking) / (marks.length - 1)
}

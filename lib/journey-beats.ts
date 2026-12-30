/* The merged journey script: the design composition's authored beat timings carrying
   the real career facts from lib/journey-story.ts.

   Timings are hand-tuned to world landmarks (gateway at SPEED*11.4, bridge at SPEED*20.4,
   summit at SPEED*27.4) — retiming a beat desynchronises its copy from the scenery. */

import { journeyStory, type JourneyStep, type Result } from '@/lib/journey-story'

/* journeyStory splices in `journey` from portfolio-data, which is reverse-chronological.
   Look milestones up by id so the forward-walking scene stays in true order. */
const byId = new Map(journeyStory.map((s) => [s.id, s]))
const step = (id: string): JourneyStep => {
  const found = byId.get(id)
  if (!found) throw new Error(`journey-beats: unknown milestone "${id}"`)
  return found
}

export type Emblem = 'star' | 'book' | 'banner' | 'badge'

export type Beat = {
  at: number
  out: number
  sign: string // what the 3D scene's board announces it as
  eyebrow?: string
  title: string[]
  body?: string
  role?: string // the job title, for the beats that are jobs
  results?: Result[]
  ai?: string[] // for a job: the AI concepts and tools of it
  emblem?: Emblem // for a milestone: what is mounted over its name
  side?: 'left' | 'right'
  align?: 'center'
  italic?: boolean
  fade?: boolean
  size?: number
  here?: boolean
  /* milestone ids this beat speaks for — drives the accessible transcript */
  ids?: string[]
}

const facts = (id: string) => {
  const s = step(id)
  return { eyebrow: `${s.date} · ${s.company}`, body: s.summary, ids: [id] }
}
/* The same, for a job: with the title held and what came of it. */
const job = (id: string) => {
  const { role, results, ai } = step(id)
  return { ...facts(id), role, results, ai }
}
/* And for a milestone, which goes by its own name. */
const milestone = (id: string, emblem: Emblem) => {
  const { role, results } = step(id)
  return { ...facts(id), title: [role], results, emblem }
}

const beginning = step('beginning')
const foundation = step('foundation')

export const beats: Beat[] = [
  {
    at: 0.7,
    out: 4.5,
    sign: 'The quest begins',
    eyebrow: `${beginning.date} — ${foundation.date} · ${beginning.company}`,
    title: ['The first step', 'into the jungle.'],
    body: `${beginning.summary} ${foundation.summary}`,
    ids: ['beginning', 'foundation'],
  },

  {
    at: 5.4,
    out: 8.5,
    sign: 'First rune learned',
    ...facts('higher-secondary'),
    title: ['Learning to read', 'the jungle trails.'],
  },

  {
    at: 9.7,
    out: 13.4,
    sign: 'Lost land discovered',
    ...facts('engineering'),
    side: 'right',
    title: ['The great gateway', 'opens.'],
  },

  {
    at: 14.5,
    out: 17.6,
    sign: 'First relic forged',
    ...facts('innovation'),
    title: ['The true expedition', 'begins.'],
  },

  {
    at: 18.7,
    out: 22.5,
    sign: 'Trial of the rope bridge',
    ...facts('skills'),
    fade: true,
    title: ['Every trap in the path', 'taught another lesson.'],
  },

  {
    at: 23.5,
    out: 26.6,
    sign: 'Trial passed',
    ...facts('graduate'),
    title: ['The compass', 'found its north.'],
  },

  /* Chapter-one coda — poetry only. The camera holds from T=27.4 to 36 (cameraX drifts just
     300px), so these two carry no landmark coupling and their gap can be widened freely. */
  {
    at: 27.9,
    out: 29.7,
    sign: 'Summit sighted',
    title: ['The temple draws near.', 'Its gate is still ahead.'],
    align: 'center',
    fade: true,
    size: 100,
  },
  {
    at: 30.7,
    out: 31.9,
    sign: 'Hidden inscription',
    title: ['The journey is the treasure.'],
    align: 'center',
    italic: true,
    size: 76,
  },

  /* — the white "journey continues" card holds from T 32 to 36 — */

  {
    at: 36.9,
    out: 40.1,
    sign: 'A new quest accepted',
    ...job('intern'),
    title: ['Beyond the ridge,', 'the trail goes on.'],
  },

  {
    at: 40.9,
    out: 45.6,
    sign: 'Level up',
    ...job('on-job'),
    title: ['Higher ground,', 'the same restless soul.'],
  },

  {
    at: 46.6,
    out: 51.4,
    sign: 'Quest complete',
    ...job('trainee'),
    fade: true,
    title: ['The lost palace is real —', 'and still a long climb.'],
  },

  {
    at: 52.7,
    out: 55.9,
    sign: 'Sacred star claimed',
    ...milestone('award', 'star'),
  },

  {
    at: 57.1,
    out: 61.9,
    sign: 'The quest of today',
    ...job('associate'),
    here: true,
    size: 88,
    title: ['Every ridge he crosses', 'reveals one more.'],
  },

  {
    at: 63.1,
    out: 66.5,
    sign: 'Ancient scrolls mastered',
    ...milestone('courses', 'book'),
  },

  {
    at: 67.7,
    out: 71.1,
    sign: 'Allies of the summit',
    ...milestone('summit', 'banner'),
  },

  {
    at: 72.3,
    out: 75.2,
    sign: 'Legendary seal earned',
    ...milestone('azure', 'badge'),
    size: 80,
  },

  {
    at: 76.4,
    out: 78,
    sign: 'The unmapped realm',
    ...facts('future'),
    italic: true,
    size: 78,
    title: ['So the explorer', 'keeps climbing.'],
  },
]

/* The white card between the two chapters — kept verbatim from the design. */
export const continuesCard = {
  sign: 'Three paths at the shrine',
  title: 'The expedition continues.',
  lede: 'I am still building, still learning, and still walking toward the life I imagine.',
  items: [
    ['Build', 'Forge meaningful software and products.'],
    ['Learn', 'Study the deeper lore of engineering, AI and systems.'],
    ['Become', 'Win independence, stability and a life I\u2019m proud of.'],
  ] as [string, string][],
}

/* Marks the job he is in now. Later milestones follow it, so it cannot say "you are here". */
export const hereLabel = 'Current role'
export const invitation = 'Scroll to walk the jungle trail'
export const chapterOneLabel = 'Chapter one · the first expedition'
export const chapterTwoLabel = 'Chapter two · the lost palace'

/* What the papers at the two campfires say. Nothing about the career is written here: each paper is
   put together from the entries of lib/journey-story.ts, so changing a fact there changes it here.

   To add a camp: a paper below, its place in PLACES (journey-3d/stops.ts), and a row in CAMPS
   (journey-3d/camps.ts). */

import { journeyStory, type JourneyStep } from '@/lib/journey-story'

const at = (id: string) => {
  const i = journeyStory.findIndex((one) => one.id === id)
  if (i < 0) throw new Error(`journey-checkpoints: unknown milestone "${id}"`)
  return i
}

/* `of` is the milestone the camp stands for, and `from` those on the way to it, the oldest first. */
const paper = (sign: string, title: string, of: string, from: string[] = []) => ({
  sign,
  title,
  about: journeyStory[at(of)],
  trail: from.map((id) => journeyStory[at(id)]),
  next: journeyStory[at(of) + 1] as JourneyStep | undefined,
})

export const checkpoints = {
  college: paper('Checkpoint one', 'College completed', 'graduate', [
    'engineering',
    'innovation',
    'skills',
  ]),
  associate: paper('Checkpoint two', 'Associate Software Engineer', 'associate'),
}
export type CampName = keyof typeof checkpoints
export type Checkpoint = ReturnType<typeof paper>

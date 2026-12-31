'use client'

import { useRef, type CSSProperties } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import type { Point } from '@/lib/projects'

function Card({
  item,
  index,
  count,
  progress,
}: {
  item: Point
  index: number
  count: number
  progress: MotionValue<number>
}) {
  const still = useReducedMotion()
  // a card steps back a little for each one that lands on it
  const back = 1 - (count - 1 - index) * 0.018
  const scale = useTransform(progress, [index / count, 1], [1, back])
  return (
    <li style={{ '--i': index } as CSSProperties}>
      <motion.div style={still ? undefined : { scale }}>
        <span className="stacking-number" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
        <h3>{item.title}</h3>
        <p>{item.text}</p>
      </motion.div>
    </li>
  )
}

/* Each card slides up and settles on the last one, whose top edge stays in sight. They must be of
   one height, or a taller card would show under a shorter one: see `.stacking li > div`. */
export function StackingCards({ items }: { items: Point[] }) {
  const ref = useRef<HTMLUListElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return (
    <ul className="stacking" ref={ref}>
      {items.map((item, index) => (
        <Card
          key={item.title ?? item.text}
          item={item}
          index={index}
          count={items.length}
          progress={scrollYProgress}
        />
      ))}
    </ul>
  )
}

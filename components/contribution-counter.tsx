'use client'

import { useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { PopIn } from '@/components/pop-in'
import type { Point } from '@/lib/projects'

const roll = {
  from: (down: boolean) => ({ y: down ? '100%' : '-100%', opacity: 0 }),
  rest: { y: '0%', opacity: 1 },
  to: (down: boolean) => ({ y: down ? '-100%' : '100%', opacity: 0 }),
}

/* Contributions scroll past a large number that stays where it is and counts them. An item is the
   current one while it crosses a line a little above the middle of the screen; they touch each
   other, so there is always exactly one on it. */
export function ContributionCounter({ items }: { items: Point[] }) {
  const [{ current, down }, setState] = useState({ current: 0, down: true })
  const read = (index: number) =>
    setState((state) =>
      state.current === index ? state : { current: index, down: index > state.current },
    )

  return (
    <MotionConfig reducedMotion="user">
      <div className="counted">
        <div className="counted-number" aria-hidden="true">
          <span>
            <AnimatePresence initial={false} custom={down}>
              <motion.b
                key={current}
                custom={down}
                variants={roll}
                initial="from"
                animate="rest"
                exit="to"
                transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
              >
                {current + 1}
              </motion.b>
            </AnimatePresence>
          </span>
          of {items.length}
        </div>
        <ol>
          {items.map((item, index) => (
            <motion.li
              key={item.title ?? item.text}
              className={index === current ? 'current' : ''}
              onViewportEnter={() => read(index)}
              viewport={{ margin: '-45% 0px -55% 0px' }}
            >
              <PopIn>
                {item.title && <h3>{item.title}</h3>}
                <p>{item.text}</p>
              </PopIn>
            </motion.li>
          ))}
        </ol>
      </div>
    </MotionConfig>
  )
}

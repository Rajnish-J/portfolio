'use client'

import type { ReactNode } from 'react'
import { MotionConfig, motion } from 'motion/react'

/* Pops its children in the first time they are scrolled into view. With reduced motion
   MotionConfig drops the movement and leaves only the fade. `as` is the element it draws, for
   lists and headings whose markup has no room for a div. */
export function PopIn({
  children,
  delay = 0,
  as = 'div',
}: {
  children: ReactNode
  delay?: number
  as?: 'div' | 'li' | 'p' | 'h2' | 'blockquote'
}) {
  const Element = motion[as] as typeof motion.div
  return (
    <MotionConfig reducedMotion="user">
      <Element
        initial={{ opacity: 0, scale: 0.92, y: 28 }}
        whileInView={{ opacity: 1, scale: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ type: 'spring', stiffness: 260, damping: 22, delay }}
      >
        {children}
      </Element>
    </MotionConfig>
  )
}

'use client'

import { useId, useState } from 'react'
import { PopIn } from '@/components/pop-in'
import type { Point } from '@/lib/projects'

/* Large titles of which one at a time is open, the first to begin with. */
export function FocusList({ items }: { items: Point[] }) {
  const [open, setOpen] = useState(0)
  const id = useId()
  return (
    <ul className="focus-list">
      {items.map((item, index) => (
        <PopIn as="li" key={item.title ?? item.text}>
          <h3>
            <button
              type="button"
              aria-expanded={open === index}
              aria-controls={`${id}${index}`}
              onClick={() => setOpen(open === index ? -1 : index)}
            >
              {item.title}
              <i aria-hidden="true" />
            </button>
          </h3>
          <div className="focus-text" id={`${id}${index}`}>
            <p>{item.text}</p>
          </div>
        </PopIn>
      ))}
    </ul>
  )
}

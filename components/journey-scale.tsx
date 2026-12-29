'use client'

/* Where on the road the traveller is: a wooden scale with the years cut in it, a hat that moves along
   it with him, and a sign that turns over at every milestone. It stands at the right of the screen,
   and lies along the foot of it on phones.

   The scene calls `move` with its own clock on every frame. Only a new milestone is rendered; the
   rest is one custom property. Everything on it is on the boards too, so it is hidden from screen
   readers. */

import { useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from 'react'
import { alongScale, markAt, marks } from '@/lib/journey-scale'

export type ScaleHandle = { move: (T: number) => void }

const HAT = 'M7.500 13.500C8 7 9.500 4.500 12 5.300c2.500-.8 4 1.700 4.500 8.200z'
const BAND = 'M7.400 14.200l.3-2.600c2.800 1 5.800 1 8.600 0l.3 2.600z'
const BRIM =
  'M1.500 13.800c3 1.500 18 1.500 21 0 .3 2.700-4.500 4.700-10.500 4.700S1.200 16.500 1.500 13.800z'

export function JourneyScale({ ref }: { ref: Ref<ScaleHandle> }) {
  const scaleRef = useRef<HTMLDivElement>(null)
  const shown = useRef('')
  const [reached, setReached] = useState(0)

  useImperativeHandle(
    ref,
    () => ({
      move(T) {
        const along = alongScale(T).toFixed(4)
        if (along === shown.current) return
        shown.current = along
        scaleRef.current?.style.setProperty('--along', along)
        setReached(markAt(T))
      },
    }),
    [],
  )

  const here = marks[reached]
  return (
    <div ref={scaleRef} className="j3d-scale" aria-hidden="true">
      <div className="j3d-scale-track">
        <span className="j3d-scale-inlay" />
        {marks.map(({ at, carved, opens }, i) => (
          <span
            key={at}
            className="j3d-scale-mark"
            data-reached={i <= reached}
            data-here={i === reached}
            data-opens={opens}
            style={{ '--mark': i / (marks.length - 1) } as CSSProperties}
          >
            {carved && <b>{carved}</b>}
          </span>
        ))}
        <span className="j3d-scale-hat">
          <svg viewBox="0 0 24 24">
            <path d={HAT} />
            <path d={BAND} />
            <path d={BRIM} />
          </svg>
        </span>
        <div className="j3d-scale-pointer">
          {/* a new sign for each mark, so that each one turns over as it comes */}
          <p key={reached} className="j3d-scale-sign" data-opens={here.opens}>
            <span>
              Level {here.level} · {here.levelName}
            </span>{' '}
            <b>{here.when}</b> <em>{here.name}</em>
          </p>
        </div>
      </div>
    </div>
  )
}

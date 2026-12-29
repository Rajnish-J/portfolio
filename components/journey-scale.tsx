'use client'

/* Where on the road the traveller is: a wooden plank let down on two ropes across the top of the
   screen, with the date of every milestone cut in it. A hat moves along it with him, and the sign
   under it turns over at each one. On phones there is no room for the dates or a sign, and what the
   sign says is written on the plank.

   The scene calls `move` with its own clock on every frame. Only a new milestone is rendered; the
   rest is one custom property. Everything on it is on the boards too, so it is hidden from screen
   readers. */

import { useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from 'react'
import { alongScale, markAt, marks } from '@/lib/journey-scale'

/* `T` is where the traveller is. */
export type ScaleHandle = { move: (T: number) => void }
/* How far the page is scrolled, in pixels, when the site's header is off the screen. The scale stays
   up out of its way until then. */
const HEADER = 90

const HAT = 'M7.500 13.500C8 7 9.500 4.500 12 5.300c2.500-.8 4 1.700 4.500 8.200z'
const BAND = 'M7.400 14.200l.3-2.600c2.800 1 5.800 1 8.600 0l.3 2.600z'
const BRIM =
  'M1.500 13.800c3 1.500 18 1.500 21 0 .3 2.700-4.500 4.700-10.500 4.700S1.200 16.500 1.500 13.800z'

export function JourneyScale({ ref }: { ref: Ref<ScaleHandle> }) {
  const scaleRef = useRef<HTMLDivElement>(null)
  const shown = useRef('')
  const [reached, setReached] = useState(0)
  const [hung, setHung] = useState<boolean>()

  useImperativeHandle(
    ref,
    () => ({
      move(T) {
        // undefined until the first time, so that it is not seen being hauled up as the page opens
        setHung((was) => (window.scrollY > HEADER ? true : was && false))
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
    <div ref={scaleRef} className="j3d-scale" data-hung={hung} aria-hidden="true">
      <div className="j3d-scale-plank">
        <span className="j3d-scale-rope" />
        <span className="j3d-scale-rope" />
        <div className="j3d-scale-track">
          <span className="j3d-scale-inlay" />
          {marks.map(({ at, month, year, opens }, i) => (
            <span
              key={at}
              className="j3d-scale-mark"
              data-reached={i <= reached}
              data-here={i === reached}
              data-opens={opens}
              style={{ '--mark': i / (marks.length - 1) } as CSSProperties}
            >
              {month && <i>{month}</i>}
              <b>{year}</b>
            </span>
          ))}
          <span className="j3d-scale-hat">
            <svg viewBox="0 0 24 24">
              <path d={HAT} />
              <path d={BAND} />
              <path d={BRIM} />
            </svg>
          </span>
        </div>
        {/* a new sign for each mark, so that each one turns over as it comes */}
        <p key={reached} className="j3d-scale-sign" data-opens={here.opens}>
          <span>
            Level {here.level}
            <i> · {here.levelName}</i>
          </span>{' '}
          <b>{here.when}</b> <em>{here.name}</em>
        </p>
      </div>
    </div>
  )
}

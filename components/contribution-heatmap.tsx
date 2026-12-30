'use client'

import { useMemo, useRef, useState } from 'react'
import type { ContributionDay, ContributionWeek } from '@/lib/github'

/* row 1 is the months, row 2 is Sunday */
const WEEKDAYS = [
  { row: 3, label: 'Mon' },
  { row: 5, label: 'Wed' },
  { row: 7, label: 'Fri' },
]
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')

/* `YYYY-MM-DD` → 0–11, read from the text so no time zone can shift it. */
const monthOf = (week: ContributionWeek) => Number(week.days[0].date.slice(5, 7)) - 1

/* A label sits on the first week of its month. A month with too few weeks left before the next
   label would print over it, so it goes without one. */
function monthLabels(weeks: ContributionWeek[]) {
  const starts = weeks.flatMap((week, index) =>
    index === 0 || monthOf(week) !== monthOf(weeks[index - 1])
      ? [{ index, label: MONTHS[monthOf(week)] }]
      : [],
  )
  return starts.filter(({ index }, i) => (starts[i + 1]?.index ?? weeks.length) - index >= 3)
}

const plural = (count: number) =>
  `${count.toLocaleString('en-US')} contribution${count === 1 ? '' : 's'}`

const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })

/* What there is to say of each day beyond its count: its place in a run of active days, and
   whether it is the busiest of all. */
function notes(days: ContributionDay[]) {
  const most = Math.max(0, ...days.map((day) => day.count))
  const found = new Map<string, string>()
  for (let start = 0; start < days.length; start++) {
    if (!days[start].count) continue
    let end = start
    while (days[end + 1]?.count) end++
    const length = end - start + 1
    for (let i = start; i <= end; i++) {
      const parts = []
      if (days[i].count === most) parts.push('Busiest day of the year')
      if (length > 1) parts.push(`Day ${i - start + 1} of a ${length}-day streak`)
      found.set(days[i].date, parts.join(' · '))
    }
    start = end
  }
  return found
}

type Shown = { day: ContributionDay; x: number; y: number }

export function ContributionHeatmap({ weeks }: { weeks: ContributionWeek[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const byKeys = useRef(false) // whether the arrow keys chose the day, and not a pointer
  const [shown, setShown] = useState<Shown | null>(null)
  const days = useMemo(() => weeks.flatMap((week) => week.days), [weeks])
  const noteOf = useMemo(() => notes(days), [days])

  function show(index: number) {
    const day = days[index]
    const cell = ref.current?.querySelector(`[data-day='${index}']`)
    if (!day || !cell || !ref.current) return
    const box = ref.current.getBoundingClientRect()
    const at = cell.getBoundingClientRect()
    // the card is centred over the day, but never past the edges
    const half = Math.min(120, box.width / 2)
    const x = at.left + at.width / 2 - box.left
    setShown({ day, x: Math.min(box.width - half, Math.max(half, x)), y: at.top - box.top })
  }

  function onPointer(event: React.PointerEvent) {
    const index = (event.target as HTMLElement).dataset.day
    if (index === undefined) return
    byKeys.current = false
    show(Number(index))
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') return setShown(null)
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    byKeys.current = true
    const from = shown ? days.indexOf(shown.day) : days.length - 1
    const to = shown ? Math.min(days.length - 1, Math.max(0, from + step)) : from
    ref.current
      ?.querySelector(`[data-day='${to}']`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    show(to)
  }

  return (
    <>
      <div
        className="contribution-heatmap"
        ref={ref}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setShown(null)}
      >
        <div className="heatmap-labels" aria-hidden="true">
          {WEEKDAYS.map(({ row, label }) => (
            <span key={label} style={{ gridRow: row }}>
              {label}
            </span>
          ))}
        </div>
        <div
          className="heatmap-scroll"
          tabIndex={0}
          role="group"
          aria-label="Contributions by day. Use the arrow keys to read each day."
          onPointerOver={onPointer}
          onPointerDown={onPointer}
          onKeyDown={onKeyDown}
          onBlur={() => setShown(null)}
          onScroll={() => {
            // a swipe moves the days from under the card; the keys place it after scrolling
            if (!byKeys.current) setShown(null)
          }}
        >
          <div
            className="heatmap-body"
            style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(11px, 1fr))` }}
          >
            {monthLabels(weeks).map(({ index, label }) => (
              <span className="heatmap-month" key={index} style={{ gridColumn: index + 1 }}>
                {label}
              </span>
            ))}
            {weeks.map((week, weekIndex) => {
              const before = weeks
                .slice(0, weekIndex)
                .reduce((sum, { days }) => sum + days.length, 0)
              return week.days.map((day, dayIndex) => (
                <span
                  className={shown?.day === day ? 'heatmap-cell is-shown' : 'heatmap-cell'}
                  key={day.date}
                  data-level={day.level}
                  data-day={before + dayIndex}
                  style={{ gridColumn: weekIndex + 1, gridRow: day.weekday + 2 }}
                />
              ))
            })}
          </div>
        </div>
        <div
          className="heatmap-card"
          role="status"
          hidden={!shown}
          style={shown ? { left: shown.x, top: shown.y } : undefined}
        >
          {shown && (
            <>
              <strong>{shown.day.count ? plural(shown.day.count) : 'No contributions'}</strong>
              <span>{longDate(shown.day.date)}</span>
              {noteOf.get(shown.day.date) && <em>{noteOf.get(shown.day.date)}</em>}
            </>
          )}
        </div>
      </div>
      <div className="heatmap-legend">
        <span>Hover or tap a day for its details</span>
        <span className="heatmap-scale" aria-hidden="true">
          Less
          {[0, 1, 2, 3, 4].map((level) => (
            <i className="heatmap-cell" data-level={level} key={level} />
          ))}
          More
        </span>
      </div>
    </>
  )
}

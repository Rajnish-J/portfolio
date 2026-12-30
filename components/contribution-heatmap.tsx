import type { ContributionWeek } from '@/lib/github'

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

export function ContributionHeatmap({ weeks }: { weeks: ContributionWeek[] }) {
  return (
    <div className="contribution-heatmap">
      <div className="heatmap-labels" aria-hidden="true">
        {WEEKDAYS.map(({ row, label }) => (
          <span key={label} style={{ gridRow: row }}>
            {label}
          </span>
        ))}
      </div>
      <div className="heatmap-scroll" tabIndex={0} role="group" aria-label="Contributions by day">
        <div
          className="heatmap-body"
          style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(11px, 1fr))` }}
        >
          {monthLabels(weeks).map(({ index, label }) => (
            <span className="heatmap-month" key={index} style={{ gridColumn: index + 1 }}>
              {label}
            </span>
          ))}
          {weeks.flatMap((week, weekIndex) =>
            week.days.map((day) => (
              <span
                className="heatmap-cell"
                key={day.date}
                data-level={day.level}
                style={{ gridColumn: weekIndex + 1, gridRow: day.weekday + 2 }}
                title={`${day.count} contribution${day.count === 1 ? '' : 's'} on ${day.date}`}
              />
            )),
          )}
        </div>
      </div>
    </div>
  )
}

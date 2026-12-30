import type { ContributionWeek } from '@/lib/github'

const read = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })

/* The key with the largest total, and that total. */
function largest(totals: Map<string, number>) {
  return [...totals].reduce((best, entry) => (entry[1] > best[1] ? entry : best))
}

/* What the calendar adds up to. It stands by itself: take it off the page and nothing else
   changes. */
export function ContributionInsights({ weeks }: { weeks: ContributionWeek[] }) {
  const days = weeks.flatMap((week) => week.days)
  const active = days.filter((day) => day.count > 0)
  if (!active.length) return null

  const months = new Map<string, number>()
  const weekdays = new Map<string, number>()
  for (const { date, count } of active) {
    const month = read(date, { month: 'long', year: 'numeric' })
    const weekday = read(date, { weekday: 'long' })
    months.set(month, (months.get(month) ?? 0) + count)
    weekdays.set(weekday, (weekdays.get(weekday) ?? 0) + count)
  }
  const total = active.reduce((sum, day) => sum + day.count, 0)
  const busiest = active.reduce((best, day) => (day.count > best.count ? day : best))
  const [month, monthTotal] = largest(months)
  const [weekday, weekdayTotal] = largest(weekdays)
  const number = (value: number) => value.toLocaleString('en-US')

  const facts = [
    [
      'Busiest day',
      read(busiest.date, { month: 'short', day: 'numeric' }),
      `${number(busiest.count)} contributions`,
    ],
    ['Busiest month', month.split(' ')[0], `${number(monthTotal)} contributions`],
    ['Busiest weekday', weekday, `${Math.round((weekdayTotal / total) * 100)}% of the total`],
    ['Active days', number(active.length), `of ${number(days.length)}`],
    ['Daily average', number(Math.round(total / active.length)), 'on active days'],
  ]

  return (
    <dl className="gh-activity gh-insights">
      {facts.map(([label, value, note]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value} <small>{note}</small>
          </dd>
        </div>
      ))}
    </dl>
  )
}

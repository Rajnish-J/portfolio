'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'

type Props = {
  options: { name: string; label: string }[]
  value: string
  onPick: (name: string) => void
}

/* For trying the backgrounds out; never on the live site (app/layout.tsx). Temporary. */
export function BackgroundPicker({ options, value, onPick }: Props) {
  const at = options.findIndex((o) => o.name === value)
  const step = (by: number) => onPick(options[(at + by + options.length) % options.length].name)
  return (
    <div className="bg-picker" role="group" aria-label="Try a background">
      <button type="button" onClick={() => step(-1)} aria-label="Previous background">
        <ChevronLeft size={16} />
      </button>
      <select value={value} onChange={(e) => onPick(e.target.value)} aria-label="Background">
        {options.map((o, i) => (
          <option key={o.name} value={o.name}>
            {i + 1}. {o.label}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => step(1)} aria-label="Next background">
        <ChevronRight size={16} />
      </button>
    </div>
  )
}

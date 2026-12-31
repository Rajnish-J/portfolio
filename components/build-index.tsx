'use client'

import { useState } from 'react'
import { useCurrentSection } from '@/components/use-current-section'

/* The sections of a build's page, with the one being read marked. */
export function BuildIndex({ sections }: { sections: { id: string; label: string }[] }) {
  const [ids] = useState(() => sections.map((section) => section.id))
  const [current, choose] = useCurrentSection(ids, 0.15)
  return (
    <nav className="build-index" aria-label="On this page">
      <ol>
        {sections.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              onClick={() => choose(id)}
              className={current === id ? 'active' : ''}
              aria-current={current === id || undefined}
            >
              {label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

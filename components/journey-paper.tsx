'use client'

/* The paper found at a campfire: a full page of old parchment that unrolls over the scene, with
   what that checkpoint stands for written on it (lib/journey-checkpoints.ts).

   A native modal dialog, so that focus is kept inside it and given back afterwards, Escape closes
   it, and the page behind can be neither clicked nor tabbed to. */

import type { Ref } from 'react'
import type { Checkpoint } from '@/lib/journey-checkpoints'
import type { JourneyStep } from '@/lib/journey-story'

function Entry({ step }: { step: JourneyStep }) {
  return (
    <>
      <p className="j3d-paper-date">{step.date}</p>
      <h3>{step.role}</h3>
      <p className="j3d-paper-where">{step.company}</p>
    </>
  )
}

export function JourneyPaper({
  paper: { sign, title, about, trail, next },
  id,
  ref,
  onClose,
}: {
  paper: Checkpoint
  id: string
  ref: Ref<HTMLDialogElement>
  onClose: () => void
}) {
  return (
    <dialog className="j3d-dialog" ref={ref} aria-labelledby={id} onClose={onClose}>
      {/* the wheel is Lenis's everywhere else on this page */}
      <div
        className="j3d-reader"
        data-lenis-prevent
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.closest('dialog')?.close()
        }}
      >
        <article className="j3d-paper">
          <div className="j3d-seal-rail">
            <button
              type="button"
              className="j3d-seal"
              aria-label="Close the scroll"
              onClick={(e) => e.currentTarget.closest('dialog')?.close()}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            </button>
          </div>
          <header>
            <p className="j3d-paper-sign">{sign}</p>
            <h2 id={id}>{title}</h2>
            <p className="j3d-paper-where">
              {about.date} · {about.company}
            </p>
            <svg className="j3d-flourish" viewBox="0 0 240 24" aria-hidden="true">
              <path d="M2 12h84M154 12h84M120 2l3.500 6.500L130 12l-6.500 3.500L120 22l-3.500-6.500L110 12l6.500-3.500zM98 12a3 3 0 106 0 3 3 0 10-6 0M136 12a3 3 0 106 0 3 3 0 10-6 0" />
            </svg>
          </header>
          <p className="j3d-paper-lede">{about.summary}</p>

          {trail.length > 0 && (
            <ol className="j3d-paper-trail">
              {trail.map((step) => (
                <li key={step.id}>
                  <Entry step={step} />
                  <p>{step.summary}</p>
                </li>
              ))}
            </ol>
          )}

          {/* where there is a trail, it has told all this already */}
          {!trail.length && about.details && (
            <section>
              <h3>Deeds of this quest</h3>
              <ul>
                {about.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            </section>
          )}
          {about.results && (
            <section>
              <h3>Treasures won</h3>
              <dl>
                {about.results.map(({ value, label }) => (
                  <div key={label}>
                    <dt>{value}</dt>
                    <dd>{label}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {about.ai && (
            <section>
              <h3>AI concepts and tools</h3>
              <p>{about.ai.join(' · ')}</p>
            </section>
          )}

          {next && (
            <footer>
              <p className="j3d-paper-sign">Next on the trail</p>
              <Entry step={next} />
            </footer>
          )}
        </article>
      </div>
      <div className="j3d-roll" aria-hidden="true" />
    </dialog>
  )
}

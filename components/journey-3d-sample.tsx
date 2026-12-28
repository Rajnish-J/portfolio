'use client'

/* Phase 1 of the three.js journey: the first two beats, on a short road, to settle the look.
   Text is ordinary HTML over the canvas and is there from the first paint; three.js loads after
   it, and the original 2D scene stands in wherever WebGL or motion is unavailable. */

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { beats } from '@/lib/journey-beats'
import type { JourneyWorld } from '@/lib/journey-3d/world'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const FlatScene = dynamic(() => import('@/components/journey-scene').then((m) => m.JourneyScene))

/* When each beat is on screen, as a share of the scroll. */
const cues = [
  { beat: beats[0], from: 0, to: 0.4 },
  { beat: beats[1], from: 0.52, to: 1.1 },
]

function supportsWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

export function Journey3dSample() {
  const rootRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const progress = useRef(0)
  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)

  useEffect(() => {
    const root = rootRef.current,
      canvas = canvasRef.current
    if (!root || !canvas) return
    let world: JourneyWorld | null = null
    let gone = false
    const cleanups: (() => void)[] = []

    const begin = async () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !supportsWebGL())
        return setFlat(true)
      const { createJourneyWorld } = await import('@/lib/journey-3d/world')
      if (gone) return
      const heavy = window.matchMedia('(min-width: 801px) and (pointer: fine)').matches
      const w = createJourneyWorld(canvas, { heavy })
      world = w

      const html = document.documentElement
      const theme = () => w.setTheme(html.classList.contains('dark'))
      theme()
      const themeWatch = new MutationObserver(theme)
      themeWatch.observe(html, { attributes: true, attributeFilter: ['class'] })

      const fit = () => w.resize(canvas.clientWidth, canvas.clientHeight)
      fit()
      const sizeWatch = new ResizeObserver(fit)
      sizeWatch.observe(canvas)

      const move = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return
        w.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
      }
      window.addEventListener('pointermove', move, { passive: true })

      w.setProgress(progress.current)
      w.advance(0.016)
      setReady(true)
      // no reason to draw what nobody can see
      const viewWatch = new IntersectionObserver(([entry]) =>
        entry.isIntersecting ? w.start() : w.stop(),
      )
      viewWatch.observe(root)

      const syncProgress = () => w.setProgress(progress.current)
      gsap.ticker.add(syncProgress)
      cleanups.push(
        () => themeWatch.disconnect(),
        () => sizeWatch.disconnect(),
        () => viewWatch.disconnect(),
        () => window.removeEventListener('pointermove', move),
        () => gsap.ticker.remove(syncProgress),
      )
    }
    begin().catch(() => {
      if (!gone) setFlat(true)
    })

    return () => {
      gone = true
      cleanups.forEach((fn) => fn())
      world?.dispose()
    }
  }, [])

  useGSAP(
    () => {
      if (flat) return
      const line = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: rootRef.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.5,
          onUpdate: (self) => {
            progress.current = self.progress
          },
        },
      })
      gsap.utils.toArray<HTMLElement>('.j3d-beat', rootRef.current).forEach((el, i) => {
        const { from, to } = cues[i]
        if (from > 0)
          line.fromTo(el, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.09 }, from)
        if (to < 1) line.to(el, { autoAlpha: 0, y: -24, duration: 0.07 }, to)
      })
      line.set({}, {}, 1) // pin the timeline to one unit so cues read as scroll fractions
    },
    { scope: rootRef, dependencies: [flat], revertOnUpdate: true },
  )

  if (flat) return <FlatScene />

  return (
    <section ref={rootRef} className="j3d-scene" aria-label="Journey, 3D sample">
      <div className="j3d-stage">
        <canvas ref={canvasRef} className="j3d-canvas" data-ready={ready} aria-hidden="true" />
        <div className="j3d-type">
          {cues.map(({ beat }) => (
            <article className="j3d-beat" key={beat.at}>
              <p className="j-eyebrow">{beat.eyebrow}</p>
              <h2 className="j-title">
                {beat.title.map((line) => (
                  <span key={line}>{line} </span>
                ))}
              </h2>
              <p className="j-body">{beat.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

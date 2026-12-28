'use client'

/* The Journey in three.js: the whole story, driven by the same authored clock as the 2D scene.
   Scroll -> warp() -> story time T, and T places the words here and the world on the canvas.
   Text is ordinary HTML and is there from the first paint; three.js loads after it, and the
   original 2D scene stands in wherever WebGL or motion is unavailable. */

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowDown } from 'lucide-react'
import {
  beats,
  chapterOneLabel,
  chapterTwoLabel,
  continuesCard,
  invitation,
} from '@/lib/journey-beats'
import { jumpTo } from '@/components/journey-smooth-scroll'
import { CUES, TOTAL } from '@/lib/journey-motion'
import { progressForT, warp } from '@/lib/journey-pacing'
import type { JourneyWorld } from '@/lib/journey-3d/world'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const FlatScene = dynamic(() => import('@/components/journey-scene').then((m) => m.JourneyScene))

/* On stage from `at` to `out`, in authored seconds. Short lines get short fades, or they would
   spend their whole life arriving. */
type Span = { at: number; out: number }
const fadeIn = ({ at, out }: Span) => Math.min(1.1, (out - at) * 0.28)
const fadeOut = ({ at, out }: Span) => Math.min(0.7, (out - at) * 0.2)

const card: Span = { at: CUES.Continues + 0.5, out: CUES.ChapterTwo - 0.4 }
const chapters: (Span & { label: string })[] = [
  { at: -9, out: 0.5, label: invitation },
  { at: 1.4, out: CUES.Continues - 0.6, label: chapterOneLabel },
  { at: CUES.ChapterTwo + 1.4, out: TOTAL - 1.6, label: chapterTwoLabel },
]
const last = beats[beats.length - 1]
const today = beats.find((b) => b.here) ?? last
const TODAY = today.at + fadeIn(today) + 0.3 // its words fully up
const VEIL = 0.4 // seconds for the mist to close, and to open again

function supportsWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

export function Journey3dScene() {
  const rootRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const moment = useRef(0)
  const worldRef = useRef<JourneyWorld | null>(null)
  const triggerRef = useRef<ScrollTrigger | null>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const todayRef = useRef<HTMLHeadingElement>(null)
  const skipRef = useRef<HTMLButtonElement>(null)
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
      const w = createJourneyWorld(canvas, {
        heavy,
        // the mist behind the words is the scene's own sky, whatever the weather is doing
        onSky: (colour) => root.style.setProperty('--j3d-sky', colour),
      })
      world = worldRef.current = w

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

      w.setMoment(moment.current)
      w.advance(0.016)
      setReady(true)
      // no reason to draw what nobody can see
      const viewWatch = new IntersectionObserver(([entry]) =>
        entry.isIntersecting ? w.start() : w.stop(),
      )
      viewWatch.observe(root)

      const sync = () => w.setMoment(moment.current)
      gsap.ticker.add(sync)
      cleanups.push(
        () => themeWatch.disconnect(),
        () => sizeWatch.disconnect(),
        () => viewWatch.disconnect(),
        () => window.removeEventListener('pointermove', move),
        () => gsap.ticker.remove(sync),
      )
    }
    begin().catch(() => {
      if (!gone) setFlat(true)
    })

    return () => {
      gone = true
      cleanups.forEach((fn) => fn())
      world?.dispose()
      worldRef.current = null
    }
  }, [])

  useGSAP(
    () => {
      const root = rootRef.current
      if (flat || !root) return
      const cues = gsap.utils.toArray<HTMLElement>('[data-at]', root).map((el) => {
        const span = { at: Number(el.dataset.at), out: Number(el.dataset.out) }
        return { el, ...span, rise: fadeIn(span), fall: fadeOut(span), shown: -1 }
      })
      const ease = gsap.parseEase('power2.out')
      const show = (T: number) => {
        moment.current = T
        if (skipRef.current) skipRef.current.dataset.gone = String(T > today.at - 1)
        for (const c of cues) {
          const enter = ease(gsap.utils.clamp(0, 1, (T - c.at) / c.rise))
          const leave = gsap.utils.clamp(0, 1, (T - c.out) / c.fall)
          const o = Math.round(Math.min(enter, 1 - leave) * 1000) / 1000
          if (o === c.shown) continue
          c.shown = o
          // opacity only, never display or visibility: screen readers get the whole story
          c.el.style.opacity = String(o)
          c.el.style.setProperty('--lift', `${(1 - enter) * 28 - leave * 18}px`)
        }
      }
      const proxy = { p: 0 }
      show(0)
      const walk = gsap.to(proxy, {
        p: 1,
        ease: 'none',
        scrollTrigger: { trigger: root, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
        onUpdate: () => show(warp(proxy.p)),
      })
      triggerRef.current = walk.scrollTrigger ?? null
      return () => {
        triggerRef.current = null
      }
    },
    { scope: rootRef, dependencies: [flat], revertOnUpdate: true },
  )

  /* Straight to the present: the mist closes, the walk is made behind it, and it opens on today.
     Racing the whole road past the reader instead would be a lot of motion to ask for. */
  const skipToToday = () => {
    const veil = veilRef.current
    if (!veil || gsap.isTweening(veil)) return
    const arrive = () => {
      const trigger = triggerRef.current
      if (!trigger) return // the reader left while the mist was closing
      const top = trigger.start + progressForT(TODAY) * (trigger.end - trigger.start)
      jumpTo(top)
      ScrollTrigger.update()
      trigger.getTween()?.progress(1)
      worldRef.current?.setMoment(moment.current)
      worldRef.current?.settle()
      todayRef.current?.focus({ preventScroll: true })
    }
    gsap
      .timeline()
      .to(veil, { opacity: 1, duration: VEIL, ease: 'power1.in' })
      .add(arrive)
      .to(veil, { opacity: 0, duration: VEIL * 2, ease: 'power1.out' }, '+=0.1')
  }

  if (flat) return <FlatScene />

  return (
    <section ref={rootRef} className="j3d-scene" aria-label="Scroll-driven career journey">
      <div className="j3d-stage">
        <canvas ref={canvasRef} className="j3d-canvas" data-ready={ready} aria-hidden="true" />
        <button ref={skipRef} type="button" className="j3d-skip" onClick={skipToToday}>
          Skip to today <ArrowDown size={15} aria-hidden="true" />
        </button>
        <div className="j3d-type">
          <div className="j3d-sill" data-at={-9} data-out={1.6} />
          {beats.map((b) => (
            <article
              className="j3d-beat"
              key={b.at}
              data-at={b.at}
              data-out={b === last ? TOTAL + 9 : b.out}
              data-place={b.align ?? b.side ?? 'left'}
            >
              <div className="j3d-words">
                {b.eyebrow && <p className="j-eyebrow">{b.eyebrow}</p>}
                <h2
                  className="j-title"
                  data-italic={b.italic}
                  data-fade={b.fade}
                  ref={b === today ? todayRef : undefined}
                  tabIndex={b === today ? -1 : undefined}
                >
                  {b.title.map((line) => (
                    <span key={line}>{line} </span>
                  ))}
                </h2>
                {b.role && (
                  <p className="j3d-role">
                    {b.role} {b.here && <mark className="j-here">You are here</mark>}
                  </p>
                )}
                {/* where there are results they show the same work, in less of the scene's space */}
                {b.body && <p className={b.results ? 'sr-only' : 'j-body'}>{b.body}</p>}
                {b.results && (
                  <dl className="j3d-results">
                    {b.results.map((r) => (
                      <div key={r.label}>
                        <dt>{r.value}</dt>
                        <dd>{r.label}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </article>
          ))}

          <article className="j3d-beat" data-at={card.at} data-out={card.out} data-place="card">
            <div className="j3d-words">
              <h2 className="j-title">{continuesCard.title}</h2>
              <p className="j-body">{continuesCard.lede}</p>
            </div>
            <dl className="j3d-aims">
              {continuesCard.items.map(([name, text]) => (
                <div key={name}>
                  <dt className="j-card-key">{name}</dt>
                  <dd className="j-card-val">{text}</dd>
                </div>
              ))}
            </dl>
          </article>

          {chapters.map((c) => (
            <p className="j3d-chapter" key={c.label} data-at={c.at} data-out={c.out}>
              {c.label}
            </p>
          ))}
        </div>
        <div ref={veilRef} className="j3d-veil" aria-hidden="true" />
      </div>
    </section>
  )
}

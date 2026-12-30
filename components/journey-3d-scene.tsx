'use client'

/* The Journey in three.js: the whole story, driven by the same authored clock as the 2D scene.
   Scroll -> warp() -> story time, which is where the reader is. The traveller walks after them at
   a walking pace, and it is the traveller's own time that brings each stop's board down. When the
   reader gets too far ahead to be walked to, mist closes and opens on the traveller already there.
   Text is ordinary HTML and is there from the first paint; three.js loads after it, and the
   original 2D scene stands in wherever WebGL or motion is unavailable.

   At each camp a real button follows the fire about the screen, and opens the paper left there. */

import { Fragment, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import dynamic from 'next/dynamic'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { ArrowDown, ChevronLeft, ChevronRight, Minus, Plus, Settings } from 'lucide-react'
import {
  beats,
  chapterOneLabel,
  chapterTwoLabel,
  continuesCard,
  hereLabel,
  invitation,
  type Beat,
  type Emblem,
} from '@/lib/journey-beats'
import { JourneyPaper } from '@/components/journey-paper'
import { JourneyScale, type ScaleHandle } from '@/components/journey-scale'
import { holdScroll, jumpTo } from '@/components/journey-smooth-scroll'
import { checkpoints, type CampName } from '@/lib/journey-checkpoints'
import { marks } from '@/lib/journey-scale'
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
/* Each chapter is announced as it opens, and the sign is gone before it can get in the way. */
const chapters: (Span & { label: string })[] = [
  { at: -9, out: 0.5, label: invitation },
  { at: 1.4, out: 8.6, label: chapterOneLabel },
  { at: CUES.ChapterTwo + 1.4, out: CUES.ChapterTwo + 8.4, label: chapterTwoLabel },
]
const last = beats[beats.length - 1]
const today = beats.find((b) => b.here) ?? last
const TODAY = today.at + fadeIn(today) + 0.3 // its words fully up
const VEIL = 0.4 // seconds for the mist to close; it takes twice that to open
const TOO_FAR = 9 // seconds of story the reader can be ahead before the mist brings the traveller on
const RACING = 2.5 // story seconds a second: faster than this, and they would only be left again
/* where the reader is set down for each stop: the words fully up */
const STOPS_AT = beats.map((b) => b.at + fadeIn(b) + 0.3)
const TAP = 6 // pixels a press may stray and still be a tap, not a drag
const PUSH = 50 // pixels of the wheel that count at once: a mouse sends a hundred, a trackpad a few
const TURN = Math.PI * 2 // radians the lens goes round him for a drag right across the screen
const CAMPS = Object.keys(checkpoints) as CampName[]
const TAG = 88 // half the width of a camp's tag and a little over, in pixels: how near an edge it goes
const STEPS_SHORT = 0.9 // and how far short of them the traveller is set down, to walk the last of it

function supportsWebGL() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}

type Stop = Partial<Beat> & { sign: string; title: string[]; rows?: [string, string][] }

/* What is mounted over a milestone's name, struck from one sheet of brass. */
const EMBLEMS: Record<Emblem, string> = {
  star: 'M20 4l4.7 10.2 11.1 1.3-8.2 7.6 2.2 11L20 28.6l-9.8 5.5 2.2-11-8.2-7.6 11.1-1.3z',
  book: 'M19 10.5C15 7.6 9.6 7 4 7.8v22.6c5.6-.8 11-.2 15 2.7zM21 10.5c4-2.900 9.400-3.500 15-2.700v22.600c-5.600-.8-11-.2-15 2.700z',
  banner: 'M8 4h2.600v32H8zM12 6h21l-5.200 6.500L33 19H12zM12 22h13l-3.600 4.500L25 31H12z',
  badge:
    'M20 3l4.300 3.100 5.300-.1 1.500 5.100 4.400 3-1.800 5 1.800 5-4.400 3-.5 1.700L34 37l-5.300-1.400L25 39l-3.400-7.900L20 32l-1.600-.9L15 39l-3.700-3.400L6 37l3.400-8.200-.5-1.700-4.400-3 1.800-5-1.800-5 4.400-3L10.400 6l5.300.1zM20 12a7 7 0 100 14 7 7 0 000-14z',
}

/* And the relic itself, as it hangs beside the road (journey-3d/relics.ts). */
const SUN =
  'M31.8 18.1L38.5 20.0L31.8 21.9zM29.7 27.0L33.1 33.1L27.0 29.7zM21.9 31.8L20.0 38.5L18.1 31.8zM13.0 29.7L6.9 33.1L10.3 27.0zM8.2 21.9L1.5 20.0L8.2 18.1zM10.3 13.0L6.9 6.9L13.0 10.3zM18.1 8.2L20.0 1.5L21.9 8.2zM27.0 10.3L33.1 6.9L29.7 13.0zM20 7.500a12.500 12.500 0 100 25 12.500 12.500 0 000-25zM20 11a9 9 0 110 18 9 9 0 010-18zM20 14l5 6-5 6-5-6z'

/* The one board, hung at every stop with something new painted on it. */
function Board({ stop, span, heading }: { stop: Stop; span: Span; heading?: Ref<HTMLElement> }) {
  const { sign, title, eyebrow, role, body, rows, ai, emblem, here, side } = stop
  const [when, ...where] = eyebrow?.split(' · ') ?? []
  return (
    <article
      className="j3d-board"
      data-board
      data-at={span.at}
      data-out={span.out}
      data-side={side ?? 'left'}
    >
      <div className="j3d-hang">
        <p className="j3d-plank j3d-sign">{sign}</p>
        <div className="j3d-plank j3d-head">
          {emblem && (
            <svg className="j3d-emblem" viewBox="0 0 40 40" aria-hidden="true">
              <path d={EMBLEMS[emblem]} fillRule="evenodd" />
            </svg>
          )}
          <h2 ref={heading as Ref<HTMLHeadingElement>} tabIndex={heading ? -1 : undefined}>
            {title.join(' ')}
          </h2>
          {role && (
            <p>
              {role} {here && <mark>{hereLabel}</mark>}
            </p>
          )}
        </div>
        {(eyebrow || body) && (
          <div className="j3d-plank j3d-facts">
            {eyebrow && (
              <p className="j3d-when">
                <span>{when}</span> <span>{where.join(' · ')}</span>
              </p>
            )}
            {/* where there are results they show the same work in fewer words */}
            {body && <p className={rows && (role || emblem) ? 'sr-only' : undefined}>{body}</p>}
            {rows && (
              <dl>
                {rows.map(([name, text]) => (
                  <div key={text}>
                    <dt>{name}</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
            )}
            {ai && (
              <p className="j3d-ai">
                <b>AI</b>{' '}
                {ai.map((item, i) => (
                  <Fragment key={item}>
                    {/* broken between names, never inside one or before its dot */}
                    <span>
                      {item}
                      {i < ai.length - 1 && ' ·'}
                    </span>{' '}
                  </Fragment>
                ))}
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

export function Journey3dScene({ flatIntro }: { flatIntro: ReactNode }) {
  const rootRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reader = useRef(0) // story time scrolled to
  const worldRef = useRef<JourneyWorld | null>(null)
  const triggerRef = useRef<ScrollTrigger | null>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const typeRef = useRef<HTMLDivElement>(null)
  const scaleRef = useRef<ScaleHandle>(null)
  const railRef = useRef<HTMLSpanElement>(null)
  const todayRef = useRef<HTMLHeadingElement>(null)
  const skipRef = useRef<HTMLButtonElement>(null)
  const campRefs = useRef<Partial<Record<CampName, HTMLButtonElement | null>>>({})
  const paperRefs = useRef<Partial<Record<CampName, HTMLDialogElement | null>>>({})
  const mistRef = useRef<'clear' | 'closing' | 'closed' | 'opening'>('clear')
  const [ready, setReady] = useState(false)
  const [flat, setFlat] = useState(false)
  const [relic, setRelic] = useState<{ found: number; name: string } | null>(null)

  useEffect(() => {
    const root = rootRef.current,
      canvas = canvasRef.current
    if (!root || !canvas) return
    let world: JourneyWorld | null = null
    let gone = false
    const cleanups: (() => void)[] = []
    const onCamp = (name: CampName, x: number, y: number, shown: boolean) => {
      const tag = campRefs.current[name]
      if (!tag) return
      if (tag.dataset.shown !== String(shown)) {
        tag.dataset.shown = String(shown)
        // so that the paper is there by the time it is asked for
        if (shown) new Image().src = '/journey/paper.webp'
      }
      if (!shown) return
      const lean = Math.min(Math.max(x, TAG), canvas.clientWidth - TAG) - x
      tag.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
      tag.style.setProperty('--lean', `${lean.toFixed(1)}px`)
    }

    const begin = async () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !supportsWebGL())
        return setFlat(true)
      const { createJourneyWorld } = await import('@/lib/journey-3d/world')
      if (gone) return
      const heavy = window.matchMedia('(min-width: 801px) and (pointer: fine)').matches
      const w = await createJourneyWorld(canvas, {
        heavy,
        // the mist is the scene's own sky, whatever the weather is doing
        onSky: (colour) => root.style.setProperty('--j3d-sky', colour),
        onCamp,
        onRelic: (found, name) => setRelic({ found, name }),
      })
      if (gone) return w.dispose()
      world = worldRef.current = w

      const html = document.documentElement
      const theme = () => w.setTheme(html.classList.contains('dark'))
      theme()
      const themeWatch = new MutationObserver(theme)
      themeWatch.observe(html, { attributes: true, attributeFilter: ['class'] })

      const fit = () =>
        w.resize(canvas.clientWidth, canvas.clientHeight, typeRef.current?.clientHeight)
      fit()
      const sizeWatch = new ResizeObserver(fit)
      sizeWatch.observe(canvas)

      const move = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return
        w.setPointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
      }
      window.addEventListener('pointermove', move, { passive: true })

      // Ctrl (or Cmd) and the wheel zooms, as does a pinch: a trackpad's arrives as the same thing.
      // Kept from the browser, which would zoom the page, and from Lenis, which would walk on
      const stage = canvas.parentElement!
      const wheel = (e: WheelEvent) => {
        if (!e.ctrlKey && !e.metaKey) return
        e.preventDefault()
        e.stopPropagation()
        const pixels = e.deltaY * (e.deltaMode ? 30 : 1)
        w.zoomBy(Math.max(-PUSH, Math.min(PUSH, pixels)) * 0.005)
      }
      // two fingers on a phone
      let apart = 0
      const pinch = (e: TouchEvent) => {
        if (e.touches.length !== 2) {
          apart = 0
          return
        }
        e.preventDefault()
        const [a, b] = e.touches
        const now = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        if (apart) w.zoomBy(((apart - now) / canvas.clientWidth) * 3)
        apart = now
      }
      // and Safari on a Mac, which has events of its own for it
      let scale = 1
      const gesture = (e: Event) => {
        e.preventDefault()
        const now = (e as Event & { scale: number }).scale
        if (e.type === 'gesturechange' && !('ontouchstart' in window))
          w.zoomBy(Math.log(scale / now) * 1.5)
        scale = now
      }
      stage.addEventListener('wheel', wheel, { passive: false })
      for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const)
        canvas.addEventListener(type, pinch, { passive: false })
      for (const type of ['gesturestart', 'gesturechange']) stage.addEventListener(type, gesture)
      cleanups.push(() => {
        stage.removeEventListener('wheel', wheel)
        for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const)
          canvas.removeEventListener(type, pinch)
        for (const type of ['gesturestart', 'gesturechange'])
          stage.removeEventListener(type, gesture)
      })

      // drag sideways to look around him, all the way if wanted
      // and a press that goes nowhere touches what is under it
      let from: { x: number; y: number; last: number; dragged: boolean } | null = null
      const point = (e: PointerEvent) => {
        const box = canvas.getBoundingClientRect()
        return [e.clientX - box.left, e.clientY - box.top] as const
      }
      const grab = (e: PointerEvent) => {
        if (!e.isPrimary || e.button) return
        from = { x: e.clientX, y: e.clientY, last: e.clientX, dragged: false }
        w.hold(true)
        canvas.setPointerCapture(e.pointerId)
      }
      const swing = (e: PointerEvent) => {
        if (!from) {
          if (e.pointerType === 'mouse')
            canvas.style.cursor = w.canTouch(...point(e)) ? 'pointer' : ''
          return
        }
        if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > TAP) from.dragged = true
        if (!from.dragged) return
        w.turnBy(((from.last - e.clientX) / canvas.clientWidth) * TURN)
        from.last = e.clientX
      }
      const release = (e: PointerEvent) => {
        if (from && !from.dragged && e.type === 'pointerup') w.touch(...point(e))
        from = null
        w.hold(false)
      }
      canvas.addEventListener('pointerdown', grab)
      canvas.addEventListener('pointermove', swing)
      canvas.addEventListener('pointerup', release)
      canvas.addEventListener('pointercancel', release)
      cleanups.push(() => {
        canvas.removeEventListener('pointerdown', grab)
        canvas.removeEventListener('pointermove', swing)
        canvas.removeEventListener('pointerup', release)
        canvas.removeEventListener('pointercancel', release)
      })

      w.settle(reader.current)
      await w.prepare()
      if (gone) return
      w.settle(reader.current)
      w.advance(0.016)
      setReady(true)
      // no reason to draw what nobody can see
      const viewWatch = new IntersectionObserver(([entry]) =>
        entry.isIntersecting ? w.start() : w.stop(),
      )
      viewWatch.observe(root)

      cleanups.push(
        () => themeWatch.disconnect(),
        () => sizeWatch.disconnect(),
        () => viewWatch.disconnect(),
        () => window.removeEventListener('pointermove', move),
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

  const closeMist = () => {
    mistRef.current = 'closing'
    gsap.to(veilRef.current, {
      opacity: 1,
      duration: VEIL,
      ease: 'power1.in',
      onComplete: () => {
        mistRef.current = 'closed'
      },
    })
  }
  const openMist = () => {
    mistRef.current = 'opening'
    gsap.to(veilRef.current, {
      opacity: 0,
      duration: VEIL * 2,
      delay: 0.1,
      ease: 'power1.out',
      onComplete: () => {
        mistRef.current = 'clear'
      },
    })
  }

  useGSAP(
    () => {
      const root = rootRef.current
      if (flat || !root) return
      const cues = gsap.utils.toArray<HTMLElement>('[data-at]', root).map((el) => {
        const span = { at: Number(el.dataset.at), out: Number(el.dataset.out) }
        return { el, ...span, rise: fadeIn(span), fall: fadeOut(span), shown: -1 }
      })
      /* Never display or visibility, for the boards or the rest: screen readers get it all. */
      const show = (T: number) => {
        scaleRef.current?.move(T)
        if (skipRef.current) skipRef.current.dataset.gone = String(T > today.at - 1)
        for (const c of cues) {
          const board = 'board' in c.el.dataset
          const enter = gsap.utils.clamp(0, 1, (T - c.at) / c.rise)
          const leave = gsap.utils.clamp(0, 1, (T - c.out) / c.fall)
          const o = board
            ? Number(T >= c.at && T < c.out)
            : Math.round(Math.min(enter, 1 - leave) * 1000) / 1000
          if (o === c.shown) continue
          // a board drops and is hauled up in its own time; one never yet seen just stays up
          if (!board) c.el.style.opacity = String(o)
          else if (o || c.shown > 0) c.el.dataset.hung = String(Boolean(o))
          c.shown = o
        }
      }

      const follow = (progress: number) => {
        reader.current = warp(progress)
        // from the top of the rail to the bottom, in parts of the mark's own height: 9% of it
        if (railRef.current)
          railRef.current.style.transform = `translateY(${((progress * 91) / 0.09).toFixed(1)}%)`
      }
      const trigger = ScrollTrigger.create({
        trigger: root,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: ({ progress }) => follow(progress),
      })
      triggerRef.current = trigger
      follow(trigger.progress)

      let before = reader.current,
        pace = 0 // of the reader, evened out over a few ticks
      const tick = (...[, delta = 16]: number[]) => {
        const T = reader.current,
          world = worldRef.current
        const lately = Math.abs(T - before) / Math.max(delta / 1000, 0.001)
        pace += (lately - pace) * Math.min(1, delta / 150)
        before = T
        if (!world) return show(T)
        const mist = mistRef.current
        if (mist === 'clear' && Math.abs(T - world.moment) > TOO_FAR) closeMist()
        if (mist === 'closed' && pace < RACING) {
          world.settle(Math.max(0, T - STEPS_SHORT))
          openMist()
        }
        world.setGoal(T)
        show(world.moment)
      }
      tick()
      gsap.ticker.add(tick)
      return () => {
        gsap.ticker.remove(tick)
        triggerRef.current = null
      }
    },
    { scope: rootRef, dependencies: [flat], revertOnUpdate: true },
  )

  /* Straight to the present, by the same mist: racing the whole road past the reader instead
     would be a lot of motion to ask for. */
  const skipToToday = () => {
    const trigger = triggerRef.current
    if (!trigger || mistRef.current !== 'clear') return
    closeMist()
    jumpTo(trigger.start + progressForT(TODAY) * (trigger.end - trigger.start))
    todayRef.current?.focus({ preventScroll: true })
  }

  const travel = (step: 1 | -1) => {
    const trigger = triggerRef.current
    if (!trigger) return
    const T = reader.current
    const next =
      step > 0 ? STOPS_AT.find((s) => s > T + 0.2) : STOPS_AT.findLast((s) => s < T - 0.2)
    if (next !== undefined)
      jumpTo(trigger.start + progressForT(next) * (trigger.end - trigger.start))
  }

  /* While a paper is open the page stays where it is, and the scene waits behind it. */
  const openPaper = (name: CampName) => {
    paperRefs.current[name]?.showModal()
    holdScroll(true)
    worldRef.current?.stop()
  }
  const closePaper = () => {
    holdScroll(false)
    worldRef.current?.start()
  }

  if (flat)
    return (
      <>
        {flatIntro}
        <FlatScene />
      </>
    )

  return (
    <section ref={rootRef} className="j3d-scene" aria-label="Scroll-driven career journey">
      <h1 className="sr-only">Rajnish J — the journey</h1>
      <div className="j3d-stage">
        <canvas ref={canvasRef} className="j3d-canvas" data-ready={ready} aria-hidden="true" />
        <button ref={skipRef} type="button" className="j3d-skip" onClick={skipToToday}>
          Skip to today <ArrowDown size={15} aria-hidden="true" />
        </button>
        {ready && (
          <>
            <button
              type="button"
              className="j3d-gear"
              aria-label="Settings and controls"
              popoverTarget="journey-controls"
            >
              <Settings size={20} aria-hidden="true" />
            </button>
            {/* a native popover: Escape or a press anywhere else puts it away */}
            <div
              id="journey-controls"
              className="j3d-controls"
              popover="auto"
              role="dialog"
              aria-label="Settings and controls"
            >
              <h2>Controls</h2>
              <div>
                <span>Walk</span>
                <button type="button" aria-label="Previous stop" onClick={() => travel(-1)}>
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button type="button" aria-label="Next stop" onClick={() => travel(1)}>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>
              <div>
                <span>Zoom</span>
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => worldRef.current?.zoomBy(0.34)}
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => worldRef.current?.zoomBy(-0.34)}
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
              <ul className="j3d-by-mouse">
                <li>Scroll to walk</li>
                <li>Ctrl + scroll to zoom</li>
                <li>Drag to look around</li>
              </ul>
              <ul className="j3d-by-touch">
                <li>Swipe up to walk</li>
                <li>Pinch to zoom</li>
                <li>Swipe sideways to look around</li>
              </ul>
            </div>
          </>
        )}
        {/* always there, so that what is put in it is read out */}
        <div className="j3d-award" role="status">
          {relic && (
            <p
              key={relic.found}
              onAnimationEnd={(e) => e.target === e.currentTarget && setRelic(null)}
            >
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <path d={SUN} fillRule="evenodd" />
              </svg>
              <span>
                <b>
                  {relic.found === marks.length
                    ? 'All relics achieved'
                    : `Relic ${relic.found} achieved`}
                </b>
                {relic.name}
              </span>
            </p>
          )}
        </div>
        {CAMPS.map((name) => (
          <button
            key={name}
            ref={(el) => {
              campRefs.current[name] = el
            }}
            type="button"
            className="j3d-camp"
            data-camp={name}
            aria-haspopup="dialog"
            onPointerEnter={() => worldRef.current?.stir(name)}
            onFocus={() => worldRef.current?.stir(name)}
            onClick={() => openPaper(name)}
          >
            <span>
              Read the scroll<span className="sr-only">: {checkpoints[name].title}</span>
            </span>
          </button>
        ))}
        <div ref={typeRef} className="j3d-type">
          <div className="j3d-sill" data-at={-9} data-out={1.6} />
          {beats.map((b) => (
            <Board
              key={b.at}
              stop={{ ...b, rows: b.results?.map((r) => [r.value, r.label]) }}
              span={{ at: b.at, out: b === last ? TOTAL + 9 : b.out }}
              heading={b === today ? todayRef : undefined}
            />
          ))}
          <Board
            stop={{
              sign: continuesCard.sign,
              title: [continuesCard.title],
              body: continuesCard.lede,
              rows: continuesCard.items,
            }}
            span={card}
          />

          {chapters.map((c) => (
            <p className="j3d-chapter" key={c.label} data-at={c.at} data-out={c.out}>
              {c.label}
            </p>
          ))}
        </div>
        <div ref={veilRef} className="j3d-veil" aria-hidden="true" />
        <JourneyScale ref={scaleRef} />
        <div className="j3d-rail" aria-hidden="true">
          <span ref={railRef} />
        </div>
      </div>
      {CAMPS.map((name) => (
        <JourneyPaper
          key={name}
          id={`paper-${name}`}
          paper={checkpoints[name]}
          ref={(el) => {
            paperRefs.current[name] = el
          }}
          onClose={closePaper}
        />
      ))}
    </section>
  )
}

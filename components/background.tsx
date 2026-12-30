'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { BackgroundPicker } from '@/components/background-picker'

/* Fourteen backgrounds on trial. Once one is chosen: keep its entry in THEMES as THEME, and
   delete the others, the store below, `trying`, background-picker.tsx and `.bg-picker`. */
const THEME = 'aurora'

const SKIP = ['/journey'] // no background here
const READING = ['/blog', '/projects'] // long text: fainter
const STRENGTH = 1
const READING_STRENGTH = 0.5

type Point = { x: number; y: number }
/* `t` is in seconds, `green` the site's own for the light or the dark, `m` where the mouse is. */
type Draw = (
  x: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  green: string,
  m: Point,
) => void

const GOLD = '196,164,110'
const { sin, cos, max, min, floor, hypot } = Math

/* A soft round patch of colour, painted only where it reaches. */
function glow(
  x: CanvasRenderingContext2D,
  color: string,
  cx: number,
  cy: number,
  r: number,
  alpha: number,
) {
  const fill = x.createRadialGradient(cx, cy, 0, cx, cy, r)
  fill.addColorStop(0, `rgba(${color},${alpha})`)
  fill.addColorStop(1, `rgba(${color},0)`)
  x.fillStyle = fill
  x.fillRect(cx - r, cy - r, r * 2, r * 2)
}

/* Patches [colour, x, y, strength] that each drift round their place. */
type Patch = [color: string, x: number, y: number, alpha: number]
function drift(x: CanvasRenderingContext2D, w: number, h: number, t: number, patches: Patch[]) {
  patches.forEach(([color, px, py, alpha], i) =>
    glow(
      x,
      color,
      w * (px + 0.12 * sin(t * 0.12 + i * 2)),
      h * (py + 0.12 * cos(t * 0.1 + i)),
      max(w, h) * 0.5,
      alpha,
    ),
  )
}

function dot(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  x.beginPath()
  x.arc(cx, cy, r, 0, 7)
  x.fill()
}

const fraction = (v: number) => v - floor(v)
let trail: Point | null = null // where the glow of `follow` has got to

const THEMES: Record<string, { label: string; draw: Draw }> = {
  aurora: {
    label: 'Soft aurora',
    draw: (x, w, h, t, green) =>
      drift(x, w, h, t, [
        [green, 0.2, 0.2, 0.3],
        [GOLD, 0.85, 0.3, 0.23],
        [green, 0.6, 0.9, 0.19],
      ]),
  },
  edge: {
    label: 'Edge glow',
    draw(x, w, h, t, green) {
      const corners = [
        [0, 0, 0],
        [1, 0, 2],
        [1, 1, 4],
        [0, 1, 1],
      ]
      corners.forEach(([a, b, p], i) =>
        glow(
          x,
          i % 2 ? GOLD : green,
          w * a + 40 * sin(t * 0.15 + p),
          h * b + 40 * cos(t * 0.12 + p),
          max(w, h) * 0.38,
          0.26,
        ),
      )
    },
  },
  horizon: {
    label: 'Horizon',
    draw(x, w, h, t, green) {
      const row: [string, number, number][] = [
        [green, 0.2, 0.3],
        [GOLD, 0.55, 0.26],
        [green, 0.85, 0.3],
      ]
      row.forEach(([color, p, alpha], i) =>
        glow(
          x,
          color,
          w * (p + 0.1 * sin(t * 0.14 + i * 2)),
          h * (1.08 + 0.05 * sin(t * 0.2 + i)),
          max(w, h) * 0.45,
          alpha,
        ),
      )
    },
  },
  ribbon: {
    label: 'Ribbons',
    draw(x, w, h, t, green) {
      for (let n = 0; n < 3; n++) {
        const y = h * (0.2 + n * 0.28)
        for (let i = -40; i < w + 40; i += 36)
          glow(
            x,
            n === 1 ? '110,160,170' : green,
            i,
            y + 55 * sin(i * 0.006 + t * 0.22 + n * 2),
            95,
            0.055,
          )
      }
    },
  },
  dusk: {
    label: 'Warm dusk',
    draw: (x, w, h, t) =>
      drift(x, w, h, t, [
        ['222,142,100', 0.15, 0.2, 0.22],
        ['196,110,140', 0.85, 0.35, 0.22],
        ['214,176,98', 0.5, 0.95, 0.22],
      ]),
  },
  ocean: {
    label: 'Ocean mist',
    draw: (x, w, h, t, green) =>
      drift(x, w, h, t, [
        ['70,140,160', 0.2, 0.25, 0.22],
        ['90,120,190', 0.85, 0.3, 0.22],
        [green, 0.55, 0.9, 0.22],
      ]),
  },
  follow: {
    label: 'Follows cursor',
    draw(x, w, h, t, green, m) {
      trail ??= { x: w * 0.7, y: h * 0.3 }
      const near = m.x >= 0 && m.x <= w && m.y >= 0 && m.y <= h
      const to = near
        ? m
        : { x: w * (0.6 + 0.2 * sin(t * 0.15)), y: h * (0.35 + 0.15 * cos(t * 0.12)) }
      trail.x += (to.x - trail.x) * 0.03
      trail.y += (to.y - trail.y) * 0.03
      glow(x, green, trail.x, trail.y, max(w, h) * 0.35, 0.32)
      glow(x, GOLD, w - trail.x, h - trail.y, max(w, h) * 0.4, 0.18)
    },
  },
  breath: {
    label: 'Slow breathing',
    draw(x, w, h, t, green) {
      const k = (sin(t * 0.63) + 1) / 2
      glow(x, green, w * 0.75, h * 0.4, max(w, h) * (0.4 + 0.16 * k), 0.18 + 0.12 * k)
    },
  },
  contours: {
    label: 'Contour lines',
    draw(x, w, h, t, green) {
      x.strokeStyle = `rgba(${green},0.17)`
      x.lineWidth = 1
      for (let y = -40; y < h + 40; y += 34) {
        x.beginPath()
        for (let i = 0; i <= w + 12; i += 12)
          x.lineTo(
            i,
            y +
              22 * sin(i * 0.006 + y * 0.02 + t * 0.18) +
              12 * sin(i * 0.013 - y * 0.011 - t * 0.13),
          )
        x.stroke()
      }
    },
  },
  dots: {
    label: 'Breathing dots',
    draw(x, w, h, t, green) {
      for (let i = 14; i < w; i += 28)
        for (let j = 14; j < h; j += 28) {
          const k = (sin(i * 0.012 + j * 0.009 - t * 0.7) + 1) / 2
          x.fillStyle = `rgba(${green},${0.12 + 0.22 * k})`
          dot(x, i, j, 1 + 1.1 * k)
        }
    },
  },
  spot: {
    label: 'Cursor spotlight',
    draw(x, w, h, _t, green, m) {
      for (let i = 12; i < w; i += 24)
        for (let j = 12; j < h; j += 24) {
          const k = max(0, 1 - hypot(i - m.x, j - m.y) / 170)
          x.fillStyle = `rgba(${green},${0.1 + 0.55 * k})`
          dot(x, i, j, 1.1 + 1.4 * k)
        }
    },
  },
  waves: {
    label: 'Bottom tides',
    draw(x, w, h, t, green) {
      x.fillStyle = `rgba(${green},0.08)`
      for (let n = 0; n < 3; n++) {
        x.beginPath()
        x.moveTo(0, h)
        for (let i = 0; i <= w + 16; i += 16)
          x.lineTo(i, h * (0.72 + n * 0.07) + 18 * sin(i * 0.007 + t * (0.25 + n * 0.1) + n * 2))
        x.lineTo(w, h)
        x.fill()
      }
    },
  },
  motes: {
    label: 'Floating motes',
    draw(x, w, h, t, green) {
      for (let i = 0; i < min(70, (w * h) / 14000); i++) {
        const a = fraction(sin(i * 91.7) * 4375.5)
        const b = fraction(sin(i * 47.3) * 9631.2)
        x.fillStyle = `rgba(${green},${0.1 + a * 0.18})`
        dot(
          x,
          a * w + 18 * sin(t * 0.2 + i),
          fraction(b - t * (0.004 + a * 0.008)) * (h + 20) - 10,
          1.5 + b * 2.5,
        )
      }
    },
  },
  paper: {
    label: 'Plain paper',
    draw(x, w, h, _t, green) {
      x.fillStyle = `rgba(${green},0.13)`
      for (let i = 0; i < (w * h) / 90; i++)
        x.fillRect(
          fraction(sin(i * 12.9898) * 43758.5453) * w,
          fraction(sin(i * 78.233) * 24634.6345) * h,
          1,
          1,
        )
    },
  },
}

/* With reduced motion (and for plain paper, which never moves) it paints only when the size, the
   light or dark, or for a theme that answers to it the mouse has changed. */
function start(canvas: HTMLCanvasElement, theme: string, strength: number) {
  const x = canvas.getContext('2d')
  if (!x) return
  const { draw } = THEMES[theme]
  const still = theme === 'paper' || matchMedia('(prefers-reduced-motion: reduce)').matches
  const watches = theme === 'follow' || theme === 'spot'
  const m = { x: -999, y: -999 }
  let raf = 0
  let w = 0
  let h = 0
  let last = ''
  trail = null

  const move = (e: PointerEvent) => {
    m.x = e.clientX
    m.y = e.clientY
  }
  const frame = (ms: number) => {
    const d = min(window.devicePixelRatio || 1, 2)
    const W = canvas.clientWidth
    const H = canvas.clientHeight
    const dark = document.documentElement.classList.contains('dark')
    const resized = W !== w || H !== h
    if (resized) {
      w = W
      h = H
      canvas.width = w * d
      canvas.height = h * d
      x.setTransform(d, 0, 0, d, 0, 0)
    }
    const key = watches ? `${dark},${m.x},${m.y}` : `${dark}`
    if (!still || resized || key !== last) {
      last = key
      x.clearRect(0, 0, w, h)
      x.globalAlpha = min(1, strength)
      draw(x, w, h, still ? 0 : ms / 1000, dark ? '127,176,138' : '63,107,74', m)
    }
    raf = requestAnimationFrame(frame)
  }
  if (watches) addEventListener('pointermove', move)
  raf = requestAnimationFrame(frame)
  return () => {
    cancelAnimationFrame(raf)
    removeEventListener('pointermove', move)
  }
}

const under = (path: string, list: string[]) =>
  list.some((p) => path === p || path.startsWith(p + '/'))

/* The one being tried, remembered in this browser. */
const KEY = 'background'
let chosen: string | null = null // for when storage is refused
const subscribe = (onChange: () => void) => {
  addEventListener(KEY, onChange)
  return () => removeEventListener(KEY, onChange)
}
function remembered() {
  let name = chosen
  try {
    name ??= localStorage.getItem(KEY)
  } catch {}
  return name && Object.hasOwn(THEMES, name) ? name : THEME
}
function choose(name: string) {
  chosen = name
  try {
    localStorage.setItem(KEY, name)
  } catch {}
  dispatchEvent(new Event(KEY))
}

const OPTIONS = Object.entries(THEMES).map(([name, { label }]) => ({ name, label }))

export function Background({ trying = false }: { trying?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const path = usePathname()
  const picked = useSyncExternalStore(subscribe, remembered, () => THEME)
  const theme = trying ? picked : THEME
  const skip = under(path, SKIP)
  const strength = under(path, READING) ? READING_STRENGTH : STRENGTH

  useEffect(() => {
    if (skip || !ref.current) return
    return start(ref.current, theme, strength)
  }, [theme, skip, strength])

  if (skip) return null

  return (
    <>
      <canvas key={theme} ref={ref} className="ambient-bg" aria-hidden="true" />
      {trying && <BackgroundPicker options={OPTIONS} value={theme} onPick={choose} />}
    </>
  )
}

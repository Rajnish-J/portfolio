'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

const SKIP = ['/journey'] // no background here
const READING = ['/blog', '/projects'] // long text: fainter
const STRENGTH = 1
const READING_STRENGTH = 0.5

const BLOBS: [color: string, x: number, y: number][] = [
  ['222,142,100', 0.15, 0.2],
  ['196,110,140', 0.85, 0.35],
  ['214,176,98', 0.5, 0.95],
]

const under = (path: string, list: string[]) =>
  list.some((p) => path === p || path.startsWith(p + '/'))

/* Three soft patches of warm colour drifting slowly; `t` is in seconds. */
function draw(x: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const radius = Math.max(w, h) * 0.5
  BLOBS.forEach(([color, px, py], i) => {
    const cx = w * (px + 0.12 * Math.sin(t * 0.12 + i * 2))
    const cy = h * (py + 0.12 * Math.cos(t * 0.1 + i))
    const fill = x.createRadialGradient(cx, cy, 0, cx, cy, radius)
    fill.addColorStop(0, `rgba(${color},0.22)`)
    fill.addColorStop(1, `rgba(${color},0)`)
    x.fillStyle = fill
    x.fillRect(0, 0, w, h)
  })
}

/* With `still` (reduced motion) it paints one frame, and again only when the canvas resizes. */
function start(canvas: HTMLCanvasElement, still: boolean, strength: number) {
  const x = canvas.getContext('2d')
  if (!x) return
  let raf = 0
  let w = 0
  let h = 0

  const frame = (ms: number) => {
    const d = Math.min(window.devicePixelRatio || 1, 2)
    const W = canvas.clientWidth
    const H = canvas.clientHeight
    const resized = W !== w || H !== h
    if (resized) {
      w = W
      h = H
      canvas.width = w * d
      canvas.height = h * d
      x.setTransform(d, 0, 0, d, 0, 0)
    }
    if (!still || resized) {
      x.clearRect(0, 0, w, h)
      x.globalAlpha = Math.min(1, strength)
      draw(x, w, h, still ? 0 : ms / 1000)
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => cancelAnimationFrame(raf)
}

export function Background() {
  const ref = useRef<HTMLCanvasElement>(null)
  const path = usePathname()
  const skip = under(path, SKIP)
  const strength = under(path, READING) ? READING_STRENGTH : STRENGTH

  useEffect(() => {
    if (skip || !ref.current) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    return start(ref.current, still, strength)
  }, [skip, strength])

  if (skip) return null

  return <canvas ref={ref} className="ambient-bg" aria-hidden="true" />
}

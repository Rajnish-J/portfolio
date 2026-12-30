'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

const SKIP = ['/journey'] // no background here
const READING = ['/blog', '/builds'] // long text: fainter
const STRENGTH = 1
const READING_STRENGTH = 0.5

const GOLD = '196,164,110'
const GREEN = { light: '63,107,74', dark: '127,176,138' }

const under = (path: string, list: string[]) =>
  list.some((p) => path === p || path.startsWith(p + '/'))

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

/* A green glow that drifts after the mouse, and a gold one opposite it. Without a mouse (a phone,
   or before it first moves) they wander by themselves. With reduced motion they keep still, and
   are painted again only when the size or the light or dark changes. */
function start(canvas: HTMLCanvasElement, strength: number) {
  const x = canvas.getContext('2d')
  if (!x) return
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let mouse: { x: number; y: number } | null = null
  let at: { x: number; y: number } | null = null
  let raf = 0
  let w = 0
  let h = 0
  let wasDark: boolean | null = null

  const move = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY }
  }
  const frame = (ms: number) => {
    const d = Math.min(window.devicePixelRatio || 1, 2)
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
    if (!still || resized || dark !== wasDark) {
      wasDark = dark
      if (!at || still) at = { x: w * 0.7, y: h * 0.3 }
      if (!still) {
        const t = ms / 1000
        const to = mouse ?? {
          x: w * (0.6 + 0.2 * Math.sin(t * 0.15)),
          y: h * (0.35 + 0.15 * Math.cos(t * 0.12)),
        }
        at.x += (to.x - at.x) * 0.03
        at.y += (to.y - at.y) * 0.03
      }
      const wide = Math.max(w, h)
      x.clearRect(0, 0, w, h)
      x.globalAlpha = Math.min(1, strength)
      glow(x, dark ? GREEN.dark : GREEN.light, at.x, at.y, wide * 0.35, 0.32)
      glow(x, GOLD, w - at.x, h - at.y, wide * 0.4, 0.18)
    }
    raf = requestAnimationFrame(frame)
  }
  if (!still) addEventListener('pointermove', move)
  raf = requestAnimationFrame(frame)
  return () => {
    cancelAnimationFrame(raf)
    removeEventListener('pointermove', move)
  }
}

export function Background() {
  const ref = useRef<HTMLCanvasElement>(null)
  const path = usePathname()
  const skip = under(path, SKIP)
  const strength = under(path, READING) && path !== '/builds' ? READING_STRENGTH : STRENGTH

  useEffect(() => {
    if (skip || !ref.current) return
    return start(ref.current, strength)
  }, [skip, strength])

  if (skip) return null

  return <canvas ref={ref} className="ambient-bg" aria-hidden="true" />
}

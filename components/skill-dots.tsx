'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

// <SkillDots level={3} />  3 = core, 2 = working, 1 = familiar
// variant: pop, fill, wave, glow, chase, bar, flip
type Variant = 'pop' | 'fill' | 'wave' | 'glow' | 'chase' | 'bar' | 'flip'

const VARIANT: Variant = 'pop'

const css = `
.sd{display:inline-flex;gap:4px;align-items:center;color:var(--green)}
.sd i{position:relative;width:6px;height:6px;border-radius:50%;box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 45%,transparent)}
.sd i.on{background:currentColor;box-shadow:none}
@media(prefers-reduced-motion:reduce){.sd i,.sd i::after{animation:none!important}.sd-pop i{transform:none!important}.sd-fill i.on{background:currentColor}}
.sd-pop i{transform:scale(0)}
.sd-pop.in i{animation:sd-pop .5s calc(var(--i)*.14s) cubic-bezier(.3,1.9,.5,1) forwards}
@keyframes sd-pop{to{transform:scale(1)}}
.sd-fill i.on{background:none;box-shadow:inset 0 0 0 1px currentColor}
.sd-fill i.on::after{content:'';position:absolute;inset:0;border-radius:50%;background:currentColor;transform:scale(0)}
.sd-fill.in i.on::after{animation:sd-fill .45s calc(.2s + var(--i)*.28s) ease-out forwards}
@keyframes sd-fill{to{transform:scale(1)}}
.sd-wave.in i{animation:sd-wave 2.4s calc(var(--i)*.14s) ease-in-out infinite}
@keyframes sd-wave{0%,40%,100%{transform:translateY(0)}20%{transform:translateY(-4px)}}
.sd-glow.in i.on{animation:sd-glow 2.4s calc(var(--i)*.25s) ease-out infinite}
@keyframes sd-glow{0%{box-shadow:0 0 0 0 color-mix(in srgb,currentColor 55%,transparent)}70%,100%{box-shadow:0 0 0 5px transparent}}
.sd-chase.in i{animation:sd-chase 1.6s calc(var(--i)*.2s) ease-in-out infinite both}
@keyframes sd-chase{0%,60%,100%{opacity:.35;transform:scale(.85)}30%{opacity:1;transform:scale(1.25)}}
.sd-bar i{transition:width .45s,border-radius .45s;transition-delay:calc(var(--i)*.1s)}
.sd-bar{transition:gap .45s}
.sd-bar.in{gap:2px}
.sd-bar.in i{width:12px;border-radius:2px}
.sd-flip.in i{animation:sd-flip .8s calc(var(--i)*.18s) ease-in-out both}
@keyframes sd-flip{from{transform:rotateY(0)}to{transform:rotateY(360deg)}}
`

export default function SkillDots({
  level,
  variant = VARIANT,
}: {
  level: 1 | 2 | 3
  variant?: Variant
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [seen, setSeen] = useState(false)
  const [run, setRun] = useState(0)

  useEffect(() => {
    if (!ref.current) return
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 1 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])

  return (
    <span
      ref={ref}
      onPointerEnter={() => setRun((n) => n + 1)}
      role="img"
      aria-label={`Level ${level} of 3`}
    >
      <style href="skill-dots" precedence="default">
        {css}
      </style>
      {/* leaving the view remounts the row, so it plays again on the way back */}
      <Row key={`${variant}${run}${seen}`} variant={variant} level={level} seen={seen} />
    </span>
  )
}

function Row({ variant, level, seen }: { variant: Variant; level: number; seen: boolean }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!seen) return
    const id = setTimeout(() => setOn(true), 30)
    return () => clearTimeout(id)
  }, [seen])
  return (
    <span className={`sd sd-${variant}${on ? ' in' : ''}`}>
      {[0, 1, 2].map((i) => (
        <i key={i} className={i < level ? 'on' : ''} style={{ '--i': i } as CSSProperties} />
      ))}
    </span>
  )
}

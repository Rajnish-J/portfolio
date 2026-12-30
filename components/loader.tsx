'use client'

import { useEffect, useRef, useState } from 'react'

const GREETINGS = [
  'வணக்கம்',
  'Hello',
  'नमस्ते',
  'నమస్కారం',
  'ನಮಸ್ಕಾರ',
  'നമസ്കാരം',
  'নমস্কার',
  'ਸਤ ਸ੍ਰੀ ਅਕਾਲ',
  'こんにちは',
  '안녕하세요',
  '你好',
  'مرحبا',
  'Bonjour',
  'Hola',
  'Hallo',
  'Olá',
  'Ciao',
]

const DURATION = 4500

/* Counts up while cycling through greetings, then slides away. It holds at 90% until the page
   has loaded (or 8s have passed). LoaderBootstrap decides whether it shows at all. */
export function Loader() {
  const ref = useRef<HTMLDivElement>(null)
  const [gone, setGone] = useState(false)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const root = document.documentElement
    if (!root.classList.contains('ld-play')) {
      setGone(true)
      return
    }
    let raf = 0
    let hold: ReturnType<typeof setTimeout>
    let leave: ReturnType<typeof setTimeout>
    let p = 0
    const start = performance.now()
    let last = start

    const frame = (now: number) => {
      const elapsed = now - start
      const loaded = document.readyState === 'complete' || elapsed > 8000
      let target = Math.min(1, Math.max(0, elapsed / DURATION))
      target = target * target * (3 - 2 * target)
      if (!loaded) target = Math.min(target, 0.9)
      p += (target - p) * Math.min(1, Math.max(0, now - last) / 90)
      last = now
      if (target === 1 && p > 0.995) p = 1
      setProgress(p)
      if (p < 1) {
        raf = requestAnimationFrame(frame)
        return
      }
      hold = setTimeout(() => {
        ref.current?.classList.add('ld-out')
        leave = setTimeout(() => {
          try {
            sessionStorage.setItem('loaded', '1')
          } catch {}
          root.classList.remove('ld-play')
          setGone(true)
        }, 1100)
      }, 300)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(hold)
      clearTimeout(leave)
    }
  }, [])

  if (gone) return null

  const word = GREETINGS[Math.min(GREETINGS.length - 1, Math.floor(progress * GREETINGS.length))]

  return (
    <div className="ld-greet" ref={ref} aria-hidden="true">
      <div className="ld-word">{word}</div>
      <div className="ld-count">{Math.floor(progress * 100)}%</div>
      <div className="ld-line">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
    </div>
  )
}

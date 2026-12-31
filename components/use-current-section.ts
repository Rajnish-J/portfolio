'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/* The section being read: the last one whose top has passed a line `line` of the way down the
   screen. Over the last half screen of the page the line sinks to the bottom, so that short
   sections there get their turn too. `choose` marks a section that was clicked, which may be too
   near the end to scroll up to the line, and keeps it until the reader scrolls on. */
export function useCurrentSection(ids: string[], line = 0.3) {
  const [current, setCurrent] = useState(ids[0])
  const chosen = useRef(false)

  useEffect(() => {
    let frame = 0
    const read = () => {
      frame = 0
      if (chosen.current) return
      const left = document.documentElement.scrollHeight - innerHeight - scrollY
      const sunk = scrollY > 0 ? Math.min(1, Math.max(0, 1 - left / (innerHeight / 2))) : 0
      const at = innerHeight * (line + (1 - line) * sunk)
      const passed = ids.filter(
        (id) => (document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < at,
      )
      setCurrent(passed[passed.length - 1] ?? ids[0])
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(read)
    }
    const release = () => {
      chosen.current = false
    }
    // the last reading of a scroll comes just after its end
    let timer = 0
    const onScrollEnd = () => {
      clearTimeout(timer)
      timer = window.setTimeout(release, 100)
    }
    onScroll()
    const releases = ['wheel', 'touchmove', 'keydown']
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('scrollend', onScrollEnd)
    addEventListener('resize', onScroll)
    for (const type of releases) addEventListener(type, release, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      removeEventListener('scroll', onScroll)
      removeEventListener('scrollend', onScrollEnd)
      removeEventListener('resize', onScroll)
      for (const type of releases) removeEventListener(type, release)
    }
  }, [ids, line])

  const choose = useCallback((id: string) => {
    chosen.current = true
    setCurrent(id)
  }, [])
  return [current, choose] as const
}

'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BadgeCheck,
  ChevronDown,
  GitBranch,
  Hammer,
  PenLine,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

type NavLink = { label: string; href: string }
type NavGroup = { label: string; links: (NavLink & { note: string; icon: LucideIcon })[] }

/* The one list behind both menus. A page belongs in a group; Journey, About and Contact stand
   alone. */
const navSections: (NavGroup | NavLink)[] = [
  {
    label: 'Work',
    links: [
      { label: 'Builds', href: '/builds', note: 'What I’ve shipped, and how', icon: Hammer },
      { label: 'Toolkit', href: '/#toolkit', note: 'The stack I reach for', icon: Wrench },
      { label: 'GitHub', href: '/github', note: 'Live stats, streak and repos', icon: GitBranch },
    ],
  },
  {
    label: 'Learning',
    links: [
      {
        label: 'Certifications',
        href: '/certifications',
        note: 'Certificates and what they taught me',
        icon: BadgeCheck,
      },
      { label: 'Writing', href: '/blog', note: 'Notes on AI and engineering', icon: PenLine },
    ],
  },
  { label: 'Journey', href: '/journey' },
  { label: 'About', href: '/#about' },
  { label: 'Contact', href: '/contact' },
]

export const allLinks: (NavLink & { group?: string })[] = navSections.flatMap((item) =>
  'links' in item ? item.links.map((link) => ({ ...link, group: item.label })) : [item],
)

export function routeLabel(pathname: string) {
  return (
    allLinks.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))?.label ?? ''
  )
}

function Group({ group, active }: { group: NavGroup; active: string }) {
  const [open, setOpen] = useState(false)
  // a click on a panel the mouse has already opened keeps it open
  const [pinned, setPinned] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    setPinned(false)
  }

  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) close()
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (ref.current?.contains(document.activeElement)) buttonRef.current?.focus()
      close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const id = `nav-${group.label.toLowerCase()}`
  return (
    <div
      className="nav-group"
      ref={ref}
      onPointerEnter={(event) => event.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && close()}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close()
      }}
    >
      <button
        type="button"
        ref={buttonRef}
        className={group.links.some((link) => link.label === active) ? 'active' : ''}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          if (open && pinned) return close()
          setOpen(true)
          setPinned(true)
        }}
      >
        {group.label} <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open && (
        <div className="nav-panel" id={id}>
          <ul>
            {group.links.map(({ label, href, note, icon: Icon }) => (
              <li key={label}>
                <Link className={active === label ? 'active' : ''} href={href} onClick={close}>
                  <span className="nav-panel-icon">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <span>
                    <strong>{label}</strong>
                    <small>{note}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function MainNav({ active }: { active: string }) {
  const pathname = usePathname()
  return (
    <nav className="main-nav" aria-label="Main navigation">
      {navSections.map((item) =>
        'links' in item ? (
          // the key closes an open panel when the page changes
          <Group key={item.label + pathname} group={item} active={active} />
        ) : (
          <Link key={item.label} className={active === item.label ? 'active' : ''} href={item.href}>
            {item.label}
          </Link>
        ),
      )}
    </nav>
  )
}

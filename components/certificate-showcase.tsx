'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'motion/react'
import type { Certification } from '@/lib/portfolio-data'

function facts(certificate: Certification) {
  const { started, completed, expires, score, credentialId } = certificate
  return [
    ['Started', started],
    [certificate.kind === 'Certification' ? 'Earned' : 'Completed', completed],
    ['Expires', expires],
    ['Score', score],
    ['Credential ID', credentialId],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]))
}

/* The entry being read: the last one whose top has passed the upper part of the screen. */
function useCurrent(ids: string[]) {
  const [current, setCurrent] = useState(ids[0])
  useEffect(() => {
    let frame = 0
    const read = () => {
      frame = 0
      const root = document.documentElement
      if (scrollY > 0 && scrollY + innerHeight >= root.scrollHeight - 2) {
        setCurrent(ids[ids.length - 1])
        return
      }
      const passed = ids.filter(
        (id) =>
          (document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < innerHeight * 0.3,
      )
      setCurrent(passed[passed.length - 1] ?? ids[0])
    }
    const onScroll = () => {
      frame ||= requestAnimationFrame(read)
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
    }
  }, [ids])
  return current
}

function CertificateIndex({ certificates }: { certificates: Certification[] }) {
  const [ids] = useState(() => certificates.map((certificate) => certificate.id))
  const current = useCurrent(ids)
  const listRef = useRef<HTMLOListElement>(null)

  // on narrow screens the list is a row that scrolls sideways: keep the current chip in it
  useEffect(() => {
    const list = listRef.current
    const chip = list?.querySelector<HTMLElement>('a.active')
    if (!list || !chip || list.scrollWidth <= list.clientWidth) return
    const offset = chip.getBoundingClientRect().left - list.getBoundingClientRect().left
    list.scrollTo({ left: list.scrollLeft + offset - (list.clientWidth - chip.offsetWidth) / 2 })
  }, [current])

  return (
    <nav className="certificate-index" aria-label="Certificates">
      <ol ref={listRef}>
        {certificates.map((certificate, index) => (
          <li key={certificate.id}>
            <a
              href={`#${certificate.id}`}
              className={current === certificate.id ? 'active' : ''}
              aria-current={current === certificate.id || undefined}
            >
              <span>{String(index + 1).padStart(2, '0')}</span> {certificate.short}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

const LYING = 64 // degrees it leans back at first
const TILT = 5 // degrees it follows the mouse by, once it stands

/* The certificate lies back under its headline. While the scene is pinned, scrolling stands it up
   until it covers the headline; then the page moves on to what it was about. */
function CertificateScene({
  certificate,
  index,
  onEnlarge,
}: {
  certificate: Certification
  index: number
  onEnlarge: () => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ['start start', 'end start'] })
  const up = useSpring(useTransform(scrollYProgress, [0.04, 0.8], [0, 1]), {
    stiffness: 170,
    damping: 30,
  })
  const mouseX = useMotionValue(0) // -0.5 to 0.5 across the certificate
  const mouseY = useMotionValue(0)
  const tiltX = useSpring(mouseX, { stiffness: 120, damping: 18 })
  const tiltY = useSpring(mouseY, { stiffness: 120, damping: 18 })

  const rotateX = useTransform(() => LYING * (1 - up.get()) - tiltY.get() * TILT * up.get())
  const rotateY = useTransform(() => tiltX.get() * TILT * up.get())
  const scale = useTransform(up, [0, 1], [0.55, 1])
  const y = useTransform(up, [0, 1], ['8%', '0%'])
  const caption = useTransform(() => Math.min(1, Math.max(0, (up.get() - 0.85) / 0.15)))

  return (
    <article className="certificate-entry">
      <div className="certificate-scene">
        <div className="certificate-track" ref={trackRef}>
          {/* the index leads here, where the certificate is standing */}
          <span className="certificate-anchor" id={certificate.id} />
        </div>
        <div className="certificate-pin">
          <div
            className="certificate-stage"
            style={
              { '--ratio': certificate.kind === 'Certification' ? 1.89 : 1.32 } as CSSProperties
            }
          >
            <p className="certificate-headline" aria-hidden="true">
              {certificate.headline}
            </p>
            <motion.button
              type="button"
              className="certificate-card"
              aria-label={`Enlarge the ${certificate.title} certificate`}
              style={{ rotateX, rotateY, scale, y }}
              onClick={onEnlarge}
              onPointerMove={(event) => {
                if (event.pointerType !== 'mouse') return
                const box = event.currentTarget.getBoundingClientRect()
                mouseX.set((event.clientX - box.left) / box.width - 0.5)
                mouseY.set((event.clientY - box.top) / box.height - 0.5)
              }}
              onPointerLeave={() => {
                mouseX.set(0)
                mouseY.set(0)
              }}
            >
              <img src={certificate.image} alt="" />
            </motion.button>
            <motion.div className="certificate-caption" style={{ opacity: caption }}>
              <span>
                {String(index + 1).padStart(2, '0')} / {certificate.issuer}
              </span>
              <button type="button" tabIndex={-1} aria-hidden="true" onClick={onEnlarge}>
                Enlarge <ArrowUpRight size={13} />
              </button>
            </motion.div>
          </div>
        </div>
      </div>
      <div className="certificate-text">
        <div>
          <p className="certificate-issuer">
            {certificate.issuer} · {certificate.kind}
          </p>
          <h2>{certificate.title}</h2>
        </div>
        <div>
          <div className="certificate-learned">
            {certificate.learned.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          <dl className="certificate-facts">
            {facts(certificate).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </article>
  )
}

export function CertificateShowcase({ certificates }: { certificates: Certification[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState<Certification | null>(null)

  return (
    <>
      <div className="certificates section-wrap">
        <CertificateIndex certificates={certificates} />
        <div>
          {certificates.map((certificate, index) => (
            <CertificateScene
              key={certificate.id}
              certificate={certificate}
              index={index}
              onEnlarge={() => {
                setOpen(certificate)
                dialogRef.current?.showModal()
              }}
            />
          ))}
        </div>
      </div>
      <dialog
        className="certificate-dialog"
        ref={dialogRef}
        aria-label={open?.title}
        onClose={() => setOpen(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <button type="button" aria-label="Close" onClick={() => dialogRef.current?.close()}>
          <X size={18} />
        </button>
        {open && <img src={open.image} alt={`${open.title} certificate, awarded to Rajnish J`} />}
      </dialog>
    </>
  )
}

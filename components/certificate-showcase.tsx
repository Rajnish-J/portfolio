'use client'

import { useEffect, useRef, useState } from 'react'
import { Maximize2, X } from 'lucide-react'
import { MotionConfig, motion } from 'motion/react'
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

export function CertificateShowcase({ certificates }: { certificates: Certification[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState<Certification | null>(null)

  return (
    <MotionConfig reducedMotion="user">
      <div className="certificates section-wrap">
        <CertificateIndex certificates={certificates} />
        <div>
          {certificates.map((certificate) => (
            <article className="certificate-entry" id={certificate.id} key={certificate.id}>
              <motion.div
                className="certificate-frame"
                initial="back"
                whileInView="up"
                viewport={{ once: true, amount: 0.3 }}
              >
                <motion.button
                  type="button"
                  aria-label={`Enlarge the ${certificate.title} certificate`}
                  variants={{ back: { rotateX: 38, scale: 0.9 }, up: { rotateX: 0, scale: 1 } }}
                  transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
                  style={{ transformOrigin: '50% 100%' }}
                  onClick={() => {
                    setOpen(certificate)
                    dialogRef.current?.showModal()
                  }}
                >
                  <img src={certificate.image} alt="" />
                  <span className="certificate-enlarge">
                    <Maximize2 size={13} />
                  </span>
                </motion.button>
              </motion.div>
              <div className="certificate-text">
                <p className="certificate-issuer">
                  {certificate.issuer} · {certificate.kind}
                </p>
                <h2>{certificate.title}</h2>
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
            </article>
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
    </MotionConfig>
  )
}

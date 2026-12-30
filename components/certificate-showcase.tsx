'use client'

import { useRef, useState } from 'react'
import { Maximize2, X } from 'lucide-react'
import { motion, useScroll, useTransform } from 'motion/react'
import type { Certification } from '@/lib/portfolio-data'

function CertificateFace({ certificate }: { certificate: Certification }) {
  if (certificate.image)
    return (
      <img
        className="certificate-photo"
        src={certificate.image}
        alt={`${certificate.title} certificate, ${certificate.issuer}`}
      />
    )
  return (
    <div className="certificate-placeholder">
      <span className="certificate-issuer">{certificate.issuer}</span>
      <strong>{certificate.title}</strong>
      <span>{certificate.date ?? 'Course'}</span>
    </div>
  )
}

function CertificateScene({
  certificate,
  index,
  onEnlarge,
}: {
  certificate: Certification
  index: number
  onEnlarge: () => void
}) {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  // it lies back and small as the scene arrives, and stands up while the scene is pinned
  const rotateX = useTransform(scrollYProgress, [0.45, 0.88], [62, 0])
  const scale = useTransform(scrollYProgress, [0.45, 0.88], [0.55, 1])
  const y = useTransform(scrollYProgress, [0.45, 0.88], ['22%', '0%'])
  // A function, not a range: motion runs a ranged opacity on the browser's own scroll timeline,
  // which never leaves 0 in this pinned layout.
  const caption = useTransform(() => Math.min(1, Math.max(0, (scrollYProgress.get() - 0.82) / 0.1)))

  return (
    <section className="certificate-scene" ref={ref}>
      <div className="certificate-pin section-wrap">
        <h2 className="certificate-headline">{certificate.headline}</h2>
        <div className="certificate-stage">
          <motion.div className="certificate-card" style={{ rotateX, scale, y }}>
            <CertificateFace certificate={certificate} />
          </motion.div>
          <motion.div className="certificate-caption" style={{ opacity: caption }}>
            <span>
              {String(index + 1).padStart(2, '0')} / {certificate.issuer}
            </span>
            <button type="button" onClick={onEnlarge} aria-label={`Enlarge ${certificate.title}`}>
              Enlarge <Maximize2 size={12} />
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  )
}

export function CertificateShowcase({ certificates }: { certificates: Certification[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState<Certification | null>(null)

  return (
    <>
      {certificates.map((certificate, index) => (
        <CertificateScene
          key={certificate.title}
          certificate={certificate}
          index={index}
          onEnlarge={() => {
            setOpen(certificate)
            dialogRef.current?.showModal()
          }}
        />
      ))}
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
        {open && <CertificateFace certificate={open} />}
      </dialog>
    </>
  )
}

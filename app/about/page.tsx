import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BackLink } from '@/components/back-link'
import { DocumentDownload } from '@/components/document-download'
import { PopIn } from '@/components/pop-in'
import { contactInfo } from '@/lib/portfolio-data'

export const metadata = {
  title: 'About — Rajnish J',
  description:
    'Rajnish J is a Software Engineer in Chennai, working on AI platforms, infrastructure automation and developer experience.',
}

const NEXT = [
  { href: '/journey', label: 'Journey', note: 'How I got here, one chapter at a time' },
  { href: '/builds', label: 'Builds', note: 'What I’ve shipped, and how' },
  {
    href: '/certifications',
    label: 'Certifications',
    note: 'Certificates and what they taught me',
  },
]

export default function AboutPage() {
  return (
    <main>
      <SiteHeader />
      <section className="subpage-hero section-wrap">
        <p className="eyebrow">A little context</p>
        <BackLink href="/" label="Back home" />
        <h1>
          Engineer by craft.
          <br />
          <em>Curious by default.</em>
        </h1>
        <p className="subpage-lede">
          I&apos;m interested in the space where product thinking, systems design, and emerging
          technology meet.
        </p>
      </section>
      <section className="section-wrap about-grid">
        <PopIn>
          <div className="portrait-frame">
            <Image
              src="/rajnish-portrait.png"
              alt="Rajnish J in a suit, smiling outdoors"
              fill
              priority
              sizes="(max-width: 800px) 92vw, 430px"
            />
          </div>
          <p className="about-facts">
            <span>Software Engineer · 2025—now</span>
            <span>Based in Chennai, India</span>
          </p>
        </PopIn>
        <PopIn delay={0.08}>
          <div className="about-copy">
            <p>
              My work spans full-stack applications, cloud governance, infrastructure automation,
              and AI-powered workflow orchestration — designing scalable systems with Python,
              FastAPI, Next.js, React, Azure AI, OpenTofu/Terraform, LLMs, RAG, and multi-agent
              architectures, with a strong background in RBAC, system design, and developer
              experience.
            </p>
            <p>
              I&apos;m an advanced user of Claude Code and GitHub Copilot in enterprise settings —
              Agent Mode, Edit Mode, Planning Mode, and approval-based AI-driven development
              workflows for building, documenting, testing, and reviewing code — and I pick the
              right model for the job based on reasoning complexity, speed, and context
              requirements.
            </p>
            <div className="about-actions">
              <DocumentDownload />
              <a className="text-link" href={`mailto:${contactInfo.email}`}>
                Start a conversation <ArrowUpRight size={16} />
              </a>
            </div>
          </div>
        </PopIn>
      </section>
      <nav className="section-wrap about-next" aria-label="More about my work">
        {NEXT.map(({ href, label, note }) => (
          <Link href={href} key={href}>
            <strong>{label}</strong>
            <span>{note}</span>
            <ArrowUpRight size={18} />
          </Link>
        ))}
      </nav>
      <SiteFooter>
        <Link href="/contact">
          Get in touch <ArrowUpRight size={15} />
        </Link>
      </SiteFooter>
    </main>
  )
}

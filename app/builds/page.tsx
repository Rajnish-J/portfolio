import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BackLink } from '@/components/back-link'
import { mainProjects, toCard } from '@/lib/projects'
import { WorkFilter } from '@/components/work-filter'

export const metadata = {
  title: 'Builds — Rajnish J',
  description: 'Platforms and products built by Rajnish J, at work and independently.',
}

export default function BuildsPage() {
  return (
    <main>
      <SiteHeader />
      <section className="subpage-hero section-wrap">
        <p className="eyebrow">Builds / case studies</p>
        <BackLink href="/" label="Back home" />
        <h1>
          Systems built for
          <br />
          <em>real work.</em>
        </h1>
        <p className="subpage-lede">
          A closer look at the platforms I&apos;ve shipped at Synergech and the systems I&apos;ve
          built on my own — office work and personal builds, side by side.
        </p>
      </section>
      <section className="section-wrap">
        <WorkFilter projects={mainProjects.map(toCard)} />
      </section>
      <SiteFooter>
        <Link href="/journey">
          View the journey <ArrowUpRight size={15} />
        </Link>
      </SiteFooter>
    </main>
  )
}

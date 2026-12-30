import Link from 'next/link'
import localFont from 'next/font/local'
import { ArrowUpRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BackLink } from '@/components/back-link'
import { CertificateShowcase } from '@/components/certificate-showcase'
import { certifications } from '@/lib/portfolio-data'

const serif = localFont({
  src: '../journey/fonts/instrument-serif-italic-latin.woff2',
  style: 'italic',
  variable: '--font-certificate',
})

export const metadata = {
  title: 'Certifications — Rajnish J',
  description: 'Certifications and courses completed by Rajnish J.',
}

export default function CertificationsPage() {
  return (
    <main className={serif.variable}>
      <SiteHeader />
      <section className="subpage-hero certificates-hero section-wrap">
        <p className="eyebrow">Certifications & courses</p>
        <BackLink href="/#credentials" label="Back home" />
        <h1>
          Always
          <br />
          <em>learning.</em>
        </h1>
        <p className="subpage-lede">
          The certifications and courses I have finished, and what each one taught me.
        </p>
      </section>
      <CertificateShowcase certificates={certifications} />
      <SiteFooter>
        <Link href="/builds">
          See the builds <ArrowUpRight size={15} />
        </Link>
      </SiteFooter>
    </main>
  )
}

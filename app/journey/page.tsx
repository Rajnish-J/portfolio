import { ArrowDown } from 'lucide-react'
import localFont from 'next/font/local'
import { SiteHeader } from '@/components/site-header'
import { BackLink } from '@/components/back-link'
import { JourneyIntro } from '@/components/journey-intro'
import { JourneySmoothScroll } from '@/components/journey-smooth-scroll'
import { Journey3dScene } from '@/components/journey-3d-scene'

/* Self-hosted (latin subset) rather than next/font/google: Turbopack's Google font loader breaks
   on some of the URLs Google serves. The small text is the site's own Poppins (app/layout.tsx). */

/* cut like an inscription, for the wooden board */
const carved = localFont({
  src: './fonts/cinzel-800-latin.woff2',
  weight: '800',
  variable: '--j-carved',
  display: 'swap',
})
/* the papers at the campfires, and the 2D scene where that has to stand in */
const serif = localFont({
  src: [
    { path: './fonts/instrument-serif-latin.woff2', weight: '400', style: 'normal' },
    { path: './fonts/instrument-serif-italic-latin.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--j-serif',
  display: 'swap',
  preload: false,
})

export const metadata = {
  title: 'Journey — Rajnish J',
  description: 'Rajnish J career journey and engineering milestones.',
}

/* The 3D scene opens on its own title; the 2D one that stands in for it is introduced by this. */
const flatIntro = (
  <JourneyIntro>
    <section className="subpage-hero section-wrap">
      <p className="eyebrow">The journey / an ongoing story</p>
      <BackLink href="/" label="Back home" />
      <h1>
        Finding the
        <br />
        <em>next horizon.</em>
      </h1>
      <p className="subpage-lede">
        A small explorer, an ancient jungle, and a career built one useful system at a time. Scroll
        through the chapters and follow the trail to the lost palace.
      </p>
    </section>
    <p className="journey-cue section-wrap">
      Scroll to begin{' '}
      <span>
        <ArrowDown size={14} />
      </span>
    </p>
  </JourneyIntro>
)

export default function JourneyPage() {
  return (
    <main className={`${carved.variable} ${serif.variable} j3d-page`}>
      <JourneySmoothScroll />
      <SiteHeader />
      <Journey3dScene flatIntro={flatIntro} />
    </main>
  )
}

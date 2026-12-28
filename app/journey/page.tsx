import { ArrowDown } from 'lucide-react'
import { Cinzel, Instrument_Serif, Inter } from 'next/font/google'
import { SiteHeader } from '@/components/site-header'
import { BackLink } from '@/components/back-link'
import { JourneyIntro } from '@/components/journey-intro'
import { JourneySmoothScroll } from '@/components/journey-smooth-scroll'
import { Journey3dScene } from '@/components/journey-3d-scene'

/* cut like an inscription, for the wooden board */
const carved = Cinzel({
  subsets: ['latin'],
  weight: '800',
  variable: '--j-carved',
  display: 'swap',
})
/* only the 2D scene uses it, and only where that has to stand in */
const serif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--j-serif',
  display: 'swap',
  preload: false,
})
const sans = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--j-sans',
  display: 'swap',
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
        A small explorer, a long path, and a career built one useful system at a time. Scroll
        through the chapters and follow the road.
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
    <main className={`${carved.variable} ${serif.variable} ${sans.variable} j3d-page`}>
      <JourneySmoothScroll />
      <SiteHeader />
      <Journey3dScene flatIntro={flatIntro} />
    </main>
  )
}

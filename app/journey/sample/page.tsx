import { Instrument_Serif, Inter } from 'next/font/google'
import { SiteHeader } from '@/components/site-header'
import { JourneySmoothScroll } from '@/components/journey-smooth-scroll'
import { Journey3dScene } from '@/components/journey-3d-scene'

const serif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--j-serif',
  display: 'swap',
})
const sans = Inter({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--j-sans',
  display: 'swap',
})

export const metadata = {
  title: 'Journey 3D preview — Rajnish J',
  robots: { index: false, follow: false },
}

/* The 3D journey while it is being built, not linked from anywhere. Folds into /journey, and
   goes, once it is finished. */
export default function JourneySamplePage() {
  return (
    <main className={`${serif.variable} ${sans.variable} j3d-page`}>
      <JourneySmoothScroll />
      <SiteHeader />
      <h1 className="sr-only">Rajnish J — the journey</h1>
      <Journey3dScene />
    </main>
  )
}

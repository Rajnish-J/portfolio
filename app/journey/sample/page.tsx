import { Instrument_Serif, Inter } from 'next/font/google'
import { SiteHeader } from '@/components/site-header'
import { JourneySmoothScroll } from '@/components/journey-smooth-scroll'
import { Journey3dSample } from '@/components/journey-3d-sample'

const serif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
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
  title: 'Journey 3D sample — Rajnish J',
  robots: { index: false, follow: false },
}

/* A look-and-feel preview, not linked from anywhere. Delete once the real scene ships. */
export default function JourneySamplePage() {
  return (
    <main className={`${serif.variable} ${sans.variable} j3d-page`}>
      <JourneySmoothScroll />
      <SiteHeader />
      <Journey3dSample />
    </main>
  )
}

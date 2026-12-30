import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { ThemeBootstrap } from '@/components/theme-bootstrap'
import { Loader } from '@/components/loader'
import { LoaderBootstrap } from '@/components/loader-bootstrap'
import { ScrollToTop } from '@/components/scroll-to-top'
import { Background } from '@/components/background'
import './globals.css'

// Self-hosted (latin subset) to avoid Turbopack's next/font/google failures. Exposed as
// --font-poppins; globals.css points --font-sans/--font-mono at it.
const poppins = localFont({
  src: [
    { path: './fonts/poppins-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/poppins-400-italic.woff2', weight: '400', style: 'italic' },
    { path: './fonts/poppins-500.woff2', weight: '500', style: 'normal' },
    { path: './fonts/poppins-600.woff2', weight: '600', style: 'normal' },
    { path: './fonts/poppins-700.woff2', weight: '700', style: 'normal' },
    { path: './fonts/poppins-900.woff2', weight: '900', style: 'normal' },
  ],
  variable: '--font-poppins',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Rajnish J',
  description:
    'Portfolio of Rajnish J, a Software Engineer specializing in AI-powered enterprise platforms, developer productivity, infrastructure automation, and intelligent workflow orchestration.',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f3ee' },
    { media: '(prefers-color-scheme: dark)', color: '#252624' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`bg-background ${poppins.variable}`} suppressHydrationWarning>
      <body className="antialiased">
        <ThemeBootstrap />
        <LoaderBootstrap />
        <Loader />
        {/* the picker is for choosing a background, and never on the live site */}
        <Background trying={process.env.VERCEL_ENV !== 'production'} />
        {children}
        <ScrollToTop />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}

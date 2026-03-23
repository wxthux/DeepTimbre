/* layout.tsx */
import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'DeepTimbre — Transform Your Voice into Acoustic Guitar',
  description: 'Experience the magic of AI-powered timbre transfer. Hum a melody and hear it transformed into beautiful acoustic guitar sounds in real-time.',
  keywords: 'hum to guitar, AI music, timbre transfer, guitar synthesis, music AI',
  authors: [{ name: 'DeepTimbre' }],
  openGraph: {
    title: 'DeepTimbre',
    description: 'Transform your humming into acoustic guitar using state-of-the-art AI',
    type: 'website',
    locale: 'en_US',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  )
}
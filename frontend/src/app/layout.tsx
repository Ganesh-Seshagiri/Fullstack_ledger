import type { Metadata, Viewport } from 'next'
import '../styles/global.css'
import { Providers } from './providers'

export const metadata: Metadata = {
  title: {
    default: 'Ledger',
    template: '%s · Ledger',
  },
  description: 'Double-entry financial ledger and fund transfer interface.',
  icons: {
    icon: '/favicon.svg',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" style={{ backgroundColor: '#141618', color: '#eef0f2' }}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}

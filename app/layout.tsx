import type { Metadata } from 'next'
import { Barlow_Condensed, New_Rocker } from 'next/font/google'

import './globals.css'

const display = New_Rocker({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-display'
})
const text = Barlow_Condensed({
  weight: ['500', '700'],
  subsets: ['latin'],
  variable: '--font-text'
})

export const metadata: Metadata = {
  title: 'Metal Against Demons',
  description: 'A guitarist against the hordes of hell'
}

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${display.variable} ${text.variable}`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  )
}

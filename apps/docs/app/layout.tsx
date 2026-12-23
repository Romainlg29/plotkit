import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import type { ReactNode } from 'react'

import { Provider } from '@/components/provider'
import { appName, basePath, description, siteUrl } from '@/lib/shared'
import './global.css'

const sans = Inter({ subsets: ['latin'], variable: '--font-sans' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

export const metadata: Metadata = {
  metadataBase: new URL(`${siteUrl}/`),
  title: { default: `${appName}: GPU charts for three.js and React`, template: `%s · ${appName}` },
  description,
  keywords: ['charts', 'plots', 'WebGPU', 'three.js', 'React', 'React Three Fiber', 'real-time charts', 'time series', 'heatmap', 'data visualization', 'TSL'],
  openGraph: { type: 'website', siteName: appName, description },
  icons: { icon: `${basePath}/favicon.svg` },
}

/** Every page's document. */
const Layout = ({ children }: { children: ReactNode }) => (
  <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
    <body className="flex min-h-screen flex-col">
      <Provider>{children}</Provider>
    </body>
  </html>
)

export default Layout

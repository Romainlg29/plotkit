'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { playgroundUrl } from '@/lib/shared'

// Browser only: three/webgpu has nothing to render on the server
const HeroChart = dynamic(() => import('./hero-chart'), { ssr: false })

/** True once the page has loaded and the main thread is idle, so the title and buttons paint and answer first. */
const useIdle = () => {
  const [idle, setIdle] = useState(false)

  useEffect(() => {
    let cancel = () => {}
    const start = () => {
      // Safari has no requestIdleCallback: a short timeout after load does the same job there
      if (typeof requestIdleCallback === 'function') {
        const handle = requestIdleCallback(() => setIdle(true), { timeout: 2000 })

        cancel = () => cancelIdleCallback(handle)
      } else {
        const handle = setTimeout(() => setIdle(true), 300)

        cancel = () => clearTimeout(handle)
      }
    }

    if (document.readyState === 'complete') start()
    else addEventListener('load', start, { once: true })

    return () => {
      removeEventListener('load', start)
      cancel()
    }
  }, [])

  return idle
}

/** The landing's first screen, and its only one: the title over a live chart. */
export const Hero = () => {
  const idle = useIdle()
  const [ready, setReady] = useState(false)

  return (
    <section className="hero">
      <div className="hero-chart" data-ready={ready} aria-hidden>
        {idle && <HeroChart onReady={setReady} />}
      </div>
      <div className="hero-content">
        <p className="hero-eyebrow">plotkit</p>
        <h1 className="hero-title">Charts for millions of points.</h1>
        <p className="hero-text">
          GPU charts for three.js and React, made of small marks you compose. The ones below are drawing half a million live samples a second.
        </p>
        <div className="hero-actions">
          <Link href="/docs/react/start/quick-start/" className="hero-button hero-button-primary">
            Get started
          </Link>
          <Link href="/docs/react/examples/live-signal/" className="hero-button">
            Examples
          </Link>
          {/* A plain <a>: the playground is its own app, not a Next route */}
          <a href={playgroundUrl} className="hero-button">
            Playground
          </a>
        </div>
      </div>
    </section>
  )
}

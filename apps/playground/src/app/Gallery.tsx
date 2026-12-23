import { useEffect, useRef, useState } from 'react'

import { type ExampleEntry, GROUPS } from './catalog.ts'
import { BuiltExample } from './Preview.tsx'
import { followLink, linkTo } from './route.ts'

/** Whether an element is on screen or about to be: a chart far down the page takes no GPU memory. */
const useIsNear = () => {
  const element = useRef<HTMLAnchorElement>(null)
  const [isNear, setIsNear] = useState(false)

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setIsNear(entry!.isIntersecting), { rootMargin: '200px' })

    observer.observe(element.current!)

    return () => observer.disconnect()
  }, [])

  return { element, isNear }
}

const ExampleCard = ({ entry }: { entry: ExampleEntry }) => {
  const { element, isNear } = useIsNear()

  return (
    <a ref={element} className="card" href={linkTo(entry.name)} onClick={followLink}>
      {/* A picture of the chart: it is moved on its own page */}
      <div className="card-chart" inert>
        {entry.isHeavy ? <strong className="card-figure">1,000,000</strong> : isNear && <BuiltExample entry={entry} />}
      </div>
      <h3>{entry.title}</h3>
      <p>{entry.description}</p>
    </a>
  )
}

export const Gallery = () => (
  <main className="gallery">
    <header>
      <h1>Charts to take apart</h1>
      <p>Each one is running. Open it, change its code and see it change.</p>
    </header>
    {GROUPS.map(({ title, entries }) => (
      <section key={title} aria-label={title}>
        <h2>{title}</h2>
        <div className="cards">
          {entries.map(entry => (
            <ExampleCard key={entry.name} entry={entry} />
          ))}
        </div>
      </section>
    ))}
  </main>
)

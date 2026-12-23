import { type MouseEvent, useState } from 'react'

import { findEntry, GROUPS } from './catalog.ts'
import { ExamplePage } from './ExamplePage.tsx'
import { Gallery } from './Gallery.tsx'
import { followLink, linkTo, useExampleName } from './route.ts'
import { useTheme } from './useTheme.ts'

const DOCS = 'https://romainlg29.github.io/plotkit/docs/'
const REPOSITORY = 'https://github.com/Romainlg29/plotkit'

const Navigation = ({ current, onChoose }: { current: string | null; onChoose: () => void }) => {
  const choose = (event: MouseEvent<HTMLAnchorElement>): void => {
    followLink(event)
    onChoose()
  }

  return (
    <nav className="navigation" aria-label="Examples">
      <a href={linkTo(null)} onClick={choose} aria-current={current === null ? 'page' : undefined}>
        All charts
      </a>
      {GROUPS.map(({ title, entries }) => (
        <div key={title}>
          <h2>{title}</h2>
          {entries.map(entry => (
            <a key={entry.name} href={linkTo(entry.name)} onClick={choose} aria-current={current === entry.name ? 'page' : undefined}>
              {entry.title}
            </a>
          ))}
        </div>
      ))}
    </nav>
  )
}

export const App = () => {
  const name = useExampleName()
  const entry = findEntry(name)
  const [theme, toggleTheme] = useTheme()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  return (
    <div className="app" data-menu={isMenuOpen ? 'open' : 'closed'}>
      <header className="top">
        <button type="button" className="menu-button" aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen(!isMenuOpen)}>
          Charts
        </button>
        <a className="brand" href={linkTo(null)} onClick={followLink}>
          plotkit <span>playground</span>
        </a>
        <a href={DOCS}>Docs</a>
        <a href={REPOSITORY}>GitHub</a>
        <button type="button" onClick={toggleTheme} aria-label={`Use the ${theme === 'dark' ? 'light' : 'dark'} theme`}>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </header>
      <Navigation current={entry?.name ?? null} onChoose={() => setIsMenuOpen(false)} />
      {entry === null ? <Gallery /> : <ExamplePage key={entry.name} entry={entry} />}
    </div>
  )
}

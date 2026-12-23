import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'plotkit-theme'

const readTheme = (): Theme => {
  const stored = localStorage.getItem(STORAGE_KEY)

  if (stored === 'light' || stored === 'dark') return stored

  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** The page's theme: the reader's choice, or the system's. Charts follow the CSS colour of the page. */
export const useTheme = (): readonly [theme: Theme, toggle: () => void] => {
  const [theme, setTheme] = useState(readTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const toggle = (): void => {
    const next = theme === 'dark' ? 'light' : 'dark'

    localStorage.setItem(STORAGE_KEY, next)
    setTheme(next)
  }

  return [theme, toggle]
}

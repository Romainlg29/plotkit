import { useCallback, useEffect, useRef, useState } from 'react'

import { type ExampleEntry, loadExample, loadSource, type ReactExample, type VanillaExample } from './catalog.ts'
import { compile } from './compile.ts'
import { readSharedCode } from './sharedCode.ts'

const TYPING_PAUSE_MILLISECONDS = 350

/** The code of an example, what it gives, and what is wrong with it. */
export interface EditedExample {
  /** What the editor starts from; null until it is loaded. */
  readonly source: string | null
  readonly code: string
  /** What runs: the last code that compiled. Null before the first. */
  readonly example: ReactExample | VanillaExample | null
  /** Grows with every run, for a fresh start of the example. */
  readonly run: number
  readonly error: string | null
  /** Whether the code came in a link and waits for the reader to run it. */
  readonly isWaiting: boolean
  readonly hasChanged: boolean
  setCode(code: string): void
  setError(error: Error): void
  start(): void
  reset(): void
}

/** The last example that loaded, and the error of the last one that did not. */
const useRunningExample = () => {
  const [error, setErrorText] = useState<string | null>(null)
  const [running, setRunning] = useState<{ example: ReactExample | VanillaExample; run: number } | null>(null)
  /** The last one asked for: an older one that ends later is dropped. */
  const latestRun = useRef(0)

  const show = useCallback(async (load: () => Promise<ReactExample | VanillaExample>): Promise<void> => {
    const run = ++latestRun.current

    try {
      const example = await load()

      if (run !== latestRun.current) return

      setRunning({ example, run })
      setErrorText(null)
    } catch (caught) {
      if (run === latestRun.current) setErrorText(caught instanceof Error ? caught.message : String(caught))
    }
  }, [])
  const setError = useCallback((caught: Error) => setErrorText(caught.message), [])

  return { running, error, setError, show }
}

export const useEditedExample = (entry: ExampleEntry): EditedExample => {
  const [original, setOriginal] = useState<string | null>(null)
  const [source, setSource] = useState<string | null>(null)
  const [code, setCodeState] = useState('')
  const [isWaiting, setIsWaiting] = useState(false)
  const { running, error, setError, show } = useRunningExample()
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let isCurrent = true

    void Promise.all([loadSource(entry), readSharedCode()]).then(([text, shared]) => {
      if (!isCurrent) return

      const isShared = shared !== null && shared !== text

      setOriginal(text)
      setSource(shared ?? text)
      setCodeState(shared ?? text)
      // Someone else's code runs only once the reader asks for it
      setIsWaiting(isShared)
      if (!isShared) void show(() => loadExample(entry))
    })

    return () => {
      isCurrent = false
      clearTimeout(typing.current)
    }
  }, [entry, show])

  const setCode = (next: string): void => {
    setCodeState(next)
    clearTimeout(typing.current)
    if (!isWaiting) typing.current = setTimeout(() => void show(() => compile(next)), TYPING_PAUSE_MILLISECONDS)
  }

  return {
    source,
    code,
    example: running?.example ?? null,
    run: running?.run ?? 0,
    error,
    isWaiting,
    hasChanged: original !== null && code !== original,
    setCode,
    setError,
    start: () => {
      setIsWaiting(false)
      void show(() => compile(code))
    },
    reset: () => {
      clearTimeout(typing.current)
      setIsWaiting(false)
      setSource(original)
      setCodeState(original ?? '')
      if (location.hash !== '') history.replaceState(null, '', location.pathname + location.search)

      void show(() => loadExample(entry))
    },
  }
}

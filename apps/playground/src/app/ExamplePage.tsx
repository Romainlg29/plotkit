import { lazy, Suspense, useState } from 'react'

import type { ExampleEntry } from './catalog.ts'
import { RunningExample } from './Preview.tsx'
import { createShareAddress } from './sharedCode.ts'
import { useEditedExample } from './useEditedExample.ts'

// The editor is larger than everything else here: the chart does not wait for it
const Editor = lazy(() => import('./Editor.tsx'))

const CopyButton = ({ label, read }: { label: string; read: () => string | Promise<string> }) => {
  const [isCopied, setIsCopied] = useState(false)

  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(await read())
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 1500)
  }

  return (
    <button type="button" onClick={() => void copy()}>
      {isCopied ? 'Copied' : label}
    </button>
  )
}

export const ExamplePage = ({ entry }: { entry: ExampleEntry }) => {
  const edited = useEditedExample(entry)
  const { source, code, example, run, error, isWaiting, hasChanged } = edited

  return (
    <main className="example">
      <header>
        <h1>{entry.title}</h1>
        <p>{entry.description}</p>
      </header>
      <section className="stage" aria-label="The chart">
        <div className="chart">
          {isWaiting ? (
            <div className="notice">
              <p>This code came with the link. Read it before you run it.</p>
              <button type="button" className="primary" onClick={edited.start}>
                Run this code
              </button>
            </div>
          ) : (
            example !== null && <RunningExample key={run} kind={entry.kind} example={example} onError={edited.setError} />
          )}
        </div>
      </section>
      <section className="code" aria-label="The code">
        <div className="code-bar">
          <span>
            {entry.name}.{entry.kind === 'react' ? 'tsx' : 'ts'}
          </span>
          {hasChanged && (
            <button type="button" onClick={edited.reset}>
              Reset
            </button>
          )}
          <CopyButton label="Copy code" read={() => code} />
          <CopyButton label="Copy link" read={() => (hasChanged ? createShareAddress(code) : location.href.split('#')[0]!)} />
        </div>
        <div className="code-body">
          <Suspense fallback={<pre className="code-loading">{source}</pre>}>{source !== null && <Editor source={source} onChange={edited.setCode} />}</Suspense>
        </div>
        {error !== null && (
          <pre className="code-error" role="alert">
            {error}
          </pre>
        )}
      </section>
    </main>
  )
}

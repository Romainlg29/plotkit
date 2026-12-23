import { Component, type ReactNode, StrictMode, useEffect, useRef, useState } from 'react'

import { type ExampleEntry, loadExample, type ReactExample, type VanillaExample } from './catalog.ts'

/** Keeps an error in an example's render from taking the page down. */
class ErrorBoundary extends Component<{ children: ReactNode; onError: (error: Error) => void }, { hasFailed: boolean }> {
  override state = { hasFailed: false }

  static getDerivedStateFromError(): { hasFailed: boolean } {
    return { hasFailed: true }
  }

  override componentDidCatch(error: Error): void {
    this.props.onError(error)
  }

  override render(): ReactNode {
    return this.state.hasFailed ? null : this.props.children
  }
}

const VanillaPreview = ({ draw, onError }: { draw: VanillaExample; onError: (error: Error) => void }) => {
  const container = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let stop = (): void => {}

    try {
      stop = draw(container.current!)
    } catch (error) {
      onError(error as Error)
    }

    return stop
  }, [draw, onError])

  return <div ref={container} className="fill" />
}

const ignoreError = (error: Error): void => console.error(error)

/** What an example exports, running. */
export const RunningExample = ({
  kind,
  example,
  onError = ignoreError,
}: {
  kind: ExampleEntry['kind']
  example: ReactExample | VanillaExample
  onError?: (error: Error) => void
}) => {
  if (kind === 'three') return <VanillaPreview draw={example as VanillaExample} onError={onError} />

  const Example = example as ReactExample

  return (
    <StrictMode>
      <ErrorBoundary onError={onError}>
        <Example />
      </ErrorBoundary>
    </StrictMode>
  )
}

/** An example as it was built with the page. */
export const BuiltExample = ({ entry }: { entry: ExampleEntry }) => {
  const [example, setExample] = useState<ReactExample | VanillaExample | null>(null)

  useEffect(() => {
    let isCurrent = true

    void loadExample(entry).then(loaded => isCurrent && setExample(() => loaded))

    return () => {
      isCurrent = false
    }
  }, [entry])

  return example === null ? null : <RunningExample kind={entry.kind} example={example} />
}

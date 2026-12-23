import type { FrameCallback, FrameOptions } from '@plotkit/three'
import { use, useEffectEvent, useLayoutEffect, useRef } from 'react'

import { PlotCanvasContext } from './contexts.js'

/** The options of `useAnimationFrame`. */
export interface AnimationFrameOptions extends FrameOptions {
  /** Set it to false to pause: `seconds` goes on from the same value afterwards. Default: true. */
  enabled?: boolean
}

/**
 * Calls `callback` at each frame while the chart around the component is on screen: `useFrame` for charts outside React Three Fiber.
 * `seconds` counts from the first call, `deltaSeconds` from the last one. Change series, views or marks in it, never React state:
 * the chart draws them in the same frame. `framesPerSecond` makes the calls less frequent. The callback needs no `useCallback`.
 *
 * @example
 * ```tsx
 * import { SampleSeries } from '@plotkit/core'
 * import { Chart, Line, useAnimationFrame, useInstance } from '@plotkit/react'
 * const Signal = () => {
 *   const series = useInstance(() => new SampleSeries({ capacity: 1000 }), [])
 *   useAnimationFrame(seconds => series.append(seconds, Math.sin(seconds)))
 *   return <Line data={series} />
 * }
 * const chart = <Chart y={[-1, 1]}><Signal /></Chart>
 * ```
 */
export const useAnimationFrame = (callback: FrameCallback, { enabled = true, framesPerSecond }: AnimationFrameOptions = {}): void => {
  const canvas = use(PlotCanvasContext)

  if (canvas === null) {
    throw new Error('useAnimationFrame() must sit inside <Chart> or <PlotCanvas>. In a React Three Fiber scene, use its own useFrame().')
  }

  const elapsedSeconds = useRef(0)
  const advance = useEffectEvent((deltaSeconds: number) => {
    elapsedSeconds.current += deltaSeconds
    callback(elapsedSeconds.current, deltaSeconds)
  })

  useLayoutEffect(() => {
    if (!enabled) return

    return canvas.onFrame((_seconds, deltaSeconds) => advance(deltaSeconds), framesPerSecond === undefined ? {} : { framesPerSecond })
  }, [canvas, enabled, framesPerSecond])
}

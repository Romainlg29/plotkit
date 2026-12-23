import { SampleSeries } from '@plotkit/core'
import { Axis, Grid, Line, Plot, PlotCanvas, useAxisView } from '@plotkit/react'
import { useEffect, useState } from 'react'

import { createRandom } from '../scenes/data.ts'

const SAMPLES_PER_SECOND = 20_000
const SECONDS_SHOWN = 5

const createSeries = () => new SampleSeries({ capacity: SAMPLES_PER_SECOND * SECONDS_SHOWN * 2 })

/** Twenty thousand samples a second into a ring buffer: React renders once, the chart draws every frame. */
export const LiveSignal = () => {
  const [series] = useState(createSeries)
  const x = useAxisView({ domain: [0, SECONDS_SHOWN], clamp: false })

  useEffect(() => {
    const random = createRandom(7)
    const started = performance.now()
    let sent = 0
    let request = 0
    const step = (): void => {
      const seconds = (performance.now() - started) / 1000

      for (; sent < seconds * SAMPLES_PER_SECOND; sent++) {
        const time = sent / SAMPLES_PER_SECOND

        series.append(time, Math.sin(time * 9) * 0.5 + Math.sin(time * 1.3) * 0.3 + (random() - 0.5) * 0.25)
      }

      if (seconds > SECONDS_SHOWN) x.setRange(seconds - SECONDS_SHOWN, seconds)

      request = requestAnimationFrame(step)
    }

    request = requestAnimationFrame(step)

    return () => cancelAnimationFrame(request)
  }, [series, x])

  return (
    <PlotCanvas label="A live signal">
      <Plot x={x} y={[-1.2, 1.2]} gestures="none">
        <Grid />
        <Line data={series} stroke="var(--series-1)" />
        <Axis edge="bottom" title="Time (s)" />
        <Axis edge="left" />
      </Plot>
    </PlotCanvas>
  )
}

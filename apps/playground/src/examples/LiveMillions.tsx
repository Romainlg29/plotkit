import { SampleSeries } from '@plotkit/core'
import { Axis, Grid, Line, Plot, PlotCanvas, Scatter, useAxisView, useInstance } from '@plotkit/react'
import { useEffect, useRef } from 'react'

import { createRandom } from '../scenes/data.ts'

const LARGEST_BATCH = 65_536
const parameters = new URLSearchParams(location.search)
/** `&points=2000000` and `&rate=500000` try other sizes. */
const POINTS = Number(parameters.get('points') ?? 1_000_000)
const SAMPLES_PER_SECOND = Number(parameters.get('rate') ?? 1_000_000)
const SECONDS_SHOWN = POINTS / SAMPLES_PER_SECOND

const createSeries = () => new SampleSeries({ capacity: POINTS })

const createSender = (series: SampleSeries) => {
  const random = createRandom(3)
  const times = new Float64Array(LARGEST_BATCH)
  const values = new Float32Array(LARGEST_BATCH)
  let sent = -POINTS

  /** Appends every sample up to a time, in batches: one change for the marks each. */
  return (seconds: number): void => {
    while (sent < seconds * SAMPLES_PER_SECOND) {
      const count = Math.min(LARGEST_BATCH, Math.ceil(seconds * SAMPLES_PER_SECOND - sent))

      for (let i = 0; i < count; i++) {
        const time = (sent + i) / SAMPLES_PER_SECOND

        times[i] = time
        values[i] = Math.sin(time * 9) * 0.5 + Math.sin(time * 1.3) * 0.2 + (random() + random() + random() - 1.5) * 0.3
      }

      series.appendMany(times.subarray(0, count), values.subarray(0, count))
      sent += count
    }
  }
}

/** One stream drawn twice, as a line and as a symbol for every sample, with the frames it reaches. */
export const LiveMillions = () => {
  const series = useInstance(createSeries, [])
  const x = useAxisView({ domain: [-SECONDS_SHOWN, 0], clamp: false })
  const readout = useRef<HTMLOutputElement>(null)

  useEffect(() => {
    series.clear()
    const send = createSender(series)
    const started = performance.now()
    let counted = started
    let frames = 0
    let request = 0
    const step = (now: number): void => {
      const seconds = Math.max(0, now - started) / 1000

      send(seconds)
      x.setRange(seconds - SECONDS_SHOWN, seconds)
      frames++
      if (now - counted >= 1000) {
        readout.current!.textContent = `${Math.round((frames * 1000) / (now - counted))} frames a second, ${series.length.toLocaleString('en')} points`
        frames = 0
        counted = now
      }

      request = requestAnimationFrame(step)
    }

    send(0)
    request = requestAnimationFrame(step)

    return () => cancelAnimationFrame(request)
  }, [series, x])

  return (
    <>
      <PlotCanvas label="A live signal of a million samples">
        <Plot x={x} y={[-1.4, 1.4]} gestures="none" region={{ height: 0.44 }}>
          <Grid />
          <Line data={series} stroke="var(--series-1)" />
          <Axis edge="left" />
        </Plot>
        <Plot x={x} y={[-1.4, 1.4]} gestures="none" region={{ top: 0.46 }}>
          <Grid />
          <Scatter data={series} radius={0.75} fill="var(--series-2)" opacity={0.3} />
          <Axis edge="bottom" title="Time (s)" />
          <Axis edge="left" />
        </Plot>
      </PlotCanvas>
      <output ref={readout} className="readout" />
    </>
  )
}

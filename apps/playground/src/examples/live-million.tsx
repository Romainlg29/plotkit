import { SampleSeries } from '@plotkit/core'
import {
  Axes,
  Axis,
  Grid,
  Line,
  Plot,
  PlotCanvas,
  Scatter,
  useAxisView,
  useInstance,
} from '@plotkit/react'
import { useEffect, useRef } from 'react'

const parameters = new URLSearchParams(location.search)
/** How many points are on screen, and how many arrive each second. */
const POINTS = Number(parameters.get('points') ?? 1_000_000)
const SAMPLES_PER_SECOND = Number(parameters.get('rate') ?? 1_000_000)
const SECONDS_SHOWN = POINTS / SAMPLES_PER_SECOND
const BATCH = 65_536
const MARGIN = { left: 44, right: 16 }

/** Appends every sample up to a time, in batches. */
const createSender = (series: SampleSeries) => {
  const times = new Float64Array(BATCH)
  const values = new Float32Array(BATCH)
  let sent = -POINTS

  return (seconds: number): void => {
    while (sent < seconds * SAMPLES_PER_SECOND) {
      const count = Math.min(BATCH, Math.ceil(seconds * SAMPLES_PER_SECOND - sent))

      for (let i = 0; i < count; i++) {
        const time = (sent + i) / SAMPLES_PER_SECOND

        times[i] = time
        values[i] =
          Math.sin(time * 9) * 0.5 +
          Math.sin(time * 1.3) * 0.2 +
          (Math.random() + Math.random() + Math.random() - 1.5) * 0.3
      }

      series.appendMany(times.subarray(0, count), values.subarray(0, count))
      sent += count
    }
  }
}

export default function Example() {
  const series = useInstance(() => new SampleSeries({ capacity: POINTS }), [])
  const x = useAxisView({ domain: [-SECONDS_SHOWN, 0], clamp: false })
  const readout = useRef<HTMLOutputElement>(null)

  useEffect(() => {
    series.clear()
    const send = createSender(series)
    const started = performance.now()
    let counted = started
    let frames = 0
    let request = requestAnimationFrame(function step(now) {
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
    })

    return () => cancelAnimationFrame(request)
  }, [series, x])

  return (
    <>
      <PlotCanvas label="A million samples a second">
        <Plot
          x={x}
          y={[-1.4, 1.4]}
          interactive={false}
          region={{ height: 0.46 }}
          margin={MARGIN}
        >
          <Grid />
          <Line data={series} stroke="#257de0" />
          <Axis edge="left" />
        </Plot>
        <Plot
          x={x}
          y={[-1.4, 1.4]}
          interactive={false}
          region={{ top: 0.48 }}
          margin={MARGIN}
        >
          <Axes x="Time (s)" />
          <Scatter data={series} radius={0.75} fill="#f47230" opacity={0.3} />
        </Plot>
      </PlotCanvas>
      <output ref={readout} className="readout" />
    </>
  )
}

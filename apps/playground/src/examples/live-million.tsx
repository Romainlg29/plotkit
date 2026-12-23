import { type AxisView, SampleSeries } from '@plotkit/core'
import {
  Axes,
  Axis,
  Grid,
  Line,
  Plot,
  PlotCanvas,
  Scatter,
  useAnimationFrame,
  useAxisView,
  useInstance,
} from '@plotkit/react'
import { useRef } from 'react'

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

/** Sends samples at each frame to the plots of the canvas, and keeps the newest in view. */
const Source = ({ series, x }: { series: SampleSeries; x: AxisView }) => {
  const send = useInstance(() => createSender(series), [series])

  useAnimationFrame(seconds => {
    send(seconds)
    x.setRange(seconds - SECONDS_SHOWN, seconds)
  })

  return null
}

const describeRate = (rate: number, points: number): string =>
  `${Math.round(rate)} frames a second, ${points.toLocaleString('en')} points`

const FrameRate = ({ series }: { series: SampleSeries }) => {
  const readout = useRef<HTMLOutputElement>(null)
  const frames = useRef(0)
  const counted = useRef(0)

  useAnimationFrame(seconds => {
    frames.current++
    if (seconds - counted.current < 1) return

    const rate = frames.current / (seconds - counted.current)

    readout.current!.textContent = describeRate(rate, series.length)
    frames.current = 0
    counted.current = seconds
  })

  return <output ref={readout} className="readout" />
}

export default function Example() {
  const series = useInstance(() => new SampleSeries({ capacity: POINTS }), [])
  const x = useAxisView({ domain: [-SECONDS_SHOWN, 0], clamp: false })

  return (
    <PlotCanvas label="A million samples a second">
      <Source series={series} x={x} />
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
      <FrameRate series={series} />
    </PlotCanvas>
  )
}

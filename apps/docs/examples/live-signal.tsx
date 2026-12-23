import { type AxisView, SampleSeries } from '@plotkit/core'
import { Axis, Grid, Line, Plot, PlotCanvas, useAnimationFrame, useAxisView, useInstance } from '@plotkit/react'
import { useRef } from 'react'

const SAMPLES_PER_SECOND = 1_000_000
const SAMPLES_KEPT = 1_000_000
const LARGEST_BATCH = 50_000
const SECONDS_SHOWN = SAMPLES_KEPT / SAMPLES_PER_SECOND

/** Appends the next samples, and returns the time of the newest. */
const createSender = (signal: SampleSeries) => {
  const times = new Float64Array(LARGEST_BATCH)
  const values = new Float32Array(LARGEST_BATCH)
  let sent = 0

  return (count: number): number => {
    for (let i = 0; i < count; i++) {
      const seconds = (sent + i) / SAMPLES_PER_SECOND

      times[i] = seconds
      values[i] = Math.sin(seconds * 9) * 0.5 + Math.sin(seconds * 1.3) * 0.2 + (Math.random() - 0.5) * 0.4
    }

    signal.appendMany(times.subarray(0, count), values.subarray(0, count))
    sent += count

    return sent / SAMPLES_PER_SECOND
  }
}

/** Stands for a socket or a worker. */
const Source = ({ signal, time }: { signal: SampleSeries; time: AxisView }) => {
  const send = useInstance(() => createSender(signal), [signal])

  useAnimationFrame((_seconds, deltaSeconds) => {
    // A device that cannot follow falls behind instead of skipping samples
    const newest = send(Math.min(LARGEST_BATCH, Math.round(deltaSeconds * SAMPLES_PER_SECOND)))

    // The newest sample stays at the right edge
    time.setRange(newest - SECONDS_SHOWN, newest)
  })

  return null
}

const describeRate = (rate: number): string => `${Math.round(rate)} frames a second`

const FrameRate = () => {
  const readout = useRef<HTMLOutputElement>(null)
  const frames = useRef(0)
  const counted = useRef(0)

  useAnimationFrame(seconds => {
    frames.current++
    if (seconds - counted.current < 1) return

    readout.current!.textContent = describeRate(frames.current / (seconds - counted.current))
    frames.current = 0
    counted.current = seconds
  })

  return <output ref={readout} className="example-panel" />
}

/** A million samples a second. React renders once. */
export default function LiveSignal() {
  const signal = useInstance(() => new SampleSeries({ capacity: SAMPLES_KEPT }), [])
  const time = useAxisView({ domain: [0, SECONDS_SHOWN], clamp: false })

  return (
    <PlotCanvas label="A live signal">
      <Source signal={signal} time={time} />
      <Plot x={time} y={[-1.2, 1.2]} interactive={false}>
        <Grid />
        <Line data={signal} stroke="var(--series-1)" />
        <Axis edge="bottom" title="Time (s)" />
        <Axis edge="left" />
      </Plot>
      <FrameRate />
    </PlotCanvas>
  )
}

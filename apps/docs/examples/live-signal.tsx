import { SampleSeries } from '@plotkit/core'
import { Axis, Grid, Line, Plot, PlotCanvas, useAxisView, useInstance } from '@plotkit/react'
import { useEffect, useRef } from 'react'

const SAMPLES_PER_SECOND = 1_000_000
const SAMPLES_KEPT = 1_000_000
const LARGEST_BATCH = 50_000
const SECONDS_SHOWN = SAMPLES_KEPT / SAMPLES_PER_SECOND

/** A million samples a second. An app appends what its socket or its worker sends; React renders once. */
export default function LiveSignal() {
  const signal = useInstance(() => new SampleSeries({ capacity: SAMPLES_KEPT }), [])
  const time = useAxisView({ domain: [0, SECONDS_SHOWN], clamp: false })
  const readout = useRef<HTMLOutputElement>(null)

  useEffect(() => {
    const times = new Float64Array(LARGEST_BATCH)
    const values = new Float32Array(LARGEST_BATCH)
    let sent = 0
    let frames = 0
    let counted = performance.now()
    let previous = counted
    let request = 0

    signal.clear()
    const step = (now: number) => {
      // A device that cannot follow, or a tab that was hidden, falls behind instead of skipping samples
      const count = Math.min(LARGEST_BATCH, Math.round((Math.max(0, now - previous) / 1000) * SAMPLES_PER_SECOND))

      previous = now
      for (let i = 0; i < count; i++) {
        const seconds = (sent + i) / SAMPLES_PER_SECOND

        times[i] = seconds
        values[i] = Math.sin(seconds * 9) * 0.5 + Math.sin(seconds * 1.3) * 0.2 + (Math.random() - 0.5) * 0.4
      }

      signal.appendMany(times.subarray(0, count), values.subarray(0, count))
      sent += count
      // The newest sample stays at the right edge
      time.setRange(sent / SAMPLES_PER_SECOND - SECONDS_SHOWN, sent / SAMPLES_PER_SECOND)

      frames++
      if (now - counted > 1000) {
        readout.current!.textContent = `${Math.round((frames * 1000) / (now - counted))} frames a second`
        frames = 0
        counted = now
      }

      request = requestAnimationFrame(step)
    }

    request = requestAnimationFrame(step)

    return () => cancelAnimationFrame(request)
  }, [signal, time])

  return (
    <>
      <PlotCanvas label="A live signal">
        <Plot x={time} y={[-1.2, 1.2]} interactive={false}>
          <Grid />
          <Line data={signal} stroke="var(--series-1)" />
          <Axis edge="bottom" title="Time (s)" />
          <Axis edge="left" />
        </Plot>
      </PlotCanvas>
      <output ref={readout} className="example-panel" />
    </>
  )
}

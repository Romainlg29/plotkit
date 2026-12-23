import { SampleSeries } from '@plotkit/core'
import { Axes, Chart, Line, useAxisView, useInstance } from '@plotkit/react'
import { useEffect } from 'react'

const SAMPLES_PER_SECOND = 20_000
const SECONDS_SHOWN = 5

export default function Example() {
  // Old samples leave as new ones come
  const signal = useInstance(
    () => new SampleSeries({ capacity: SAMPLES_PER_SECOND * SECONDS_SHOWN * 2 }),
    [],
  )
  const x = useAxisView({ domain: [0, SECONDS_SHOWN], clamp: false })

  useEffect(() => {
    const started = performance.now()
    let sent = 0
    let request = requestAnimationFrame(function step() {
      const seconds = (performance.now() - started) / 1000

      for (; sent < seconds * SAMPLES_PER_SECOND; sent++) {
        const time = sent / SAMPLES_PER_SECOND

        signal.append(
          time,
          Math.sin(time * 9) * 0.5 +
            Math.sin(time * 1.3) * 0.3 +
            (Math.random() - 0.5) * 0.25,
        )
      }

      // The chart draws by itself: no state, no render
      if (seconds > SECONDS_SHOWN) x.setRange(seconds - SECONDS_SHOWN, seconds)

      request = requestAnimationFrame(step)
    })

    return () => {
      cancelAnimationFrame(request)
      signal.clear()
    }
  }, [signal, x])

  return (
    <Chart label="A live signal" x={x} y={[-1.2, 1.2]} interactive={false}>
      <Axes x="Time (s)" />
      <Line data={signal} stroke="#257de0" />
    </Chart>
  )
}

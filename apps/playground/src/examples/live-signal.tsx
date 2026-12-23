import { SampleSeries } from '@plotkit/core'
import {
  Axes,
  Chart,
  Line,
  useAnimationFrame,
  useInstance,
  usePlot,
} from '@plotkit/react'
import { useRef } from 'react'

const SAMPLES_PER_SECOND = 20_000
const SECONDS_SHOWN = 5

const Signal = () => {
  const plot = usePlot()
  // Old samples leave as new ones come
  const signal = useInstance(
    () => new SampleSeries({ capacity: SAMPLES_PER_SECOND * SECONDS_SHOWN * 2 }),
    [],
  )
  const sent = useRef(0)

  // The chart draws by itself: no state, no render
  useAnimationFrame(seconds => {
    for (; sent.current < seconds * SAMPLES_PER_SECOND; sent.current++) {
      const time = sent.current / SAMPLES_PER_SECOND

      signal.append(
        time,
        Math.sin(time * 9) * 0.5 +
          Math.sin(time * 1.3) * 0.3 +
          (Math.random() - 0.5) * 0.25,
      )
    }

    if (seconds > SECONDS_SHOWN) plot.x.setRange(seconds - SECONDS_SHOWN, seconds)
  })

  return <Line data={signal} stroke="#257de0" />
}

export default function Example() {
  return (
    <Chart
      label="A live signal"
      x={{ domain: [0, SECONDS_SHOWN], clamp: false }}
      y={[-1.2, 1.2]}
      interactive={false}
    >
      <Axes x="Time (s)" />
      <Signal />
    </Chart>
  )
}

'use client'

import { type AxisView, SampleSeries } from '@plotkit/core'
import { Area, Line, Plot, PlotCanvas, useAnimationFrame, useAxisView, useInstance } from '@plotkit/react'
import { useEffect, useEffectEvent, useState } from 'react'

const SAMPLES_PER_SECOND = 250_000
const SECONDS_SHOWN = 4
const BATCH = 4096
const LINES = [
  { phase: 0, base: 0.24, color: 'var(--series-1)' },
  { phase: 2, base: 0.18, color: 'var(--series-2)' },
]

/** Appends a line's samples up to a time. */
const createSender = (series: SampleSeries, phase: number, base: number) => {
  const times = new Float64Array(BATCH)
  const values = new Float32Array(BATCH)
  let sent = 0

  return (until: number) => {
    while (sent < until) {
      const count = Math.min(BATCH, until - sent)

      for (let i = 0; i < count; i++) {
        const seconds = (sent + i) / SAMPLES_PER_SECOND
        const swell = 0.5 + 0.5 * Math.sin(seconds * 1.7 + phase)

        times[i] = seconds
        values[i] = base + 0.09 * Math.sin(seconds * 2.3 + phase) + (Math.random() - 0.5) * 0.09 * swell * (0.3 + Math.random())
      }

      series.appendMany(times.subarray(0, count), values.subarray(0, count))
      sent += count
    }
  }
}

interface LiveLine {
  readonly series: SampleSeries
  readonly send: (until: number) => void
}

/** Moves the lines, for readers who did not ask for less motion. */
const Motion = ({ lines, time, onReady }: { lines: readonly LiveLine[]; time: AxisView; onReady: (isReady: boolean) => void }) => {
  const [isMoving] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const show = (seconds: number): void => {
    for (const { send } of lines) send(Math.floor((SECONDS_SHOWN + seconds) * SAMPLES_PER_SECOND))

    time.setRange(seconds, SECONDS_SHOWN + seconds)
  }
  const showFirst = useEffectEvent(() => show(0))

  useEffect(() => {
    showFirst()
    onReady(true)
  }, [onReady])
  useAnimationFrame(show, { enabled: isMoving })

  return null
}

/** The landing's background: two live lines, still for readers who asked for less motion. */
export default function HeroChart({ onReady }: { onReady: (isReady: boolean) => void }) {
  const lines = useInstance(
    () =>
      LINES.map(line => {
        const series = new SampleSeries({ capacity: SAMPLES_PER_SECOND * SECONDS_SHOWN })

        return { ...line, series, send: createSender(series, line.phase, line.base) }
      }),
    [],
  )
  const time = useAxisView({ domain: [0, SECONDS_SHOWN], clamp: false })

  return (
    <PlotCanvas>
      <Motion lines={lines} time={time} onReady={onReady} />
      <Plot x={time} y={[0, 1]} interactive={false} margin={0}>
        {lines.map(({ series, color, phase }) => (
          <Area key={phase} data={series} fill={color} opacity={0.2} baseOpacity={0} />
        ))}
        {lines.map(({ series, color, phase }) => (
          <Line key={phase} data={series} stroke={color} />
        ))}
      </Plot>
    </PlotCanvas>
  )
}

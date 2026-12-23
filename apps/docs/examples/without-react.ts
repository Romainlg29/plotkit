import { createDefaultInteractions, createTimeScale } from '@plotkit/core'
import { AreaMark, AxesMark, Chart, CrosshairMark, LineMark, RuleMark } from '@plotkit/three'

const HOUR = 3_600_000
const START = Date.UTC(2026, 2, 1)

/** Puts a chart in an element that has a height. Returns what takes it away again. */
export const mount = (container: HTMLElement): (() => void) => {
  const x = Array.from({ length: 289 }, (_empty, i) => START + (i * HOUR) / 6)
  const y = x.map((_time, i) => 45 + 28 * Math.sin((i - 40) / 23) + 5 * Math.sin(i / 3))
  const chart = new Chart({
    container,
    label: 'Load over two days',
    x: { domain: [START, START + 48 * HOUR], scale: createTimeScale('utc') },
    y: [0, 100],
  })

  chart.add(
    new AxesMark({ y: { format: value => `${value} %` } }),
    new AreaMark({ data: { x, y }, fill: 'var(--series-1)', opacity: 0.3, baseOpacity: 0 }),
    new LineMark({ data: { x, y }, stroke: 'var(--series-1)', width: 2 }),
    new RuleMark({ y: 70, stroke: 'var(--series-2)', dash: [6, 4] }),
    new CrosshairMark({ lines: 'x' }),
    ...createDefaultInteractions({ axes: 'x', wheelKeys: 'Mod' }),
  )

  return () => chart.dispose()
}

import { createTimeScale } from '@plotkit/core'
import { AreaMark, AxisMark, CrosshairMark, GridMark, LineMark, Plot, PlotCanvas, RuleMark } from '@plotkit/three'

const HOUR = 3_600_000
const START = Date.UTC(2026, 2, 1)

/** Puts a chart in an element that has a height. Returns what takes it away again. */
export const mount = (container: HTMLElement): (() => void) => {
  const x = Array.from({ length: 289 }, (_empty, i) => START + (i * HOUR) / 6)
  const y = x.map((_time, i) => 45 + 28 * Math.sin((i - 40) / 23) + 5 * Math.sin(i / 3))
  const plot = new Plot({
    x: { domain: [START, START + 48 * HOUR], scale: createTimeScale('utc') },
    y: [0, 100],
    gestures: { pan: 'x', zoom: 'x', wheel: 'with-control' },
  })

  plot.add(
    new GridMark(),
    new AreaMark({ data: { x, y }, fill: 'var(--series-1)', opacity: 0.3, baseOpacity: 0 }),
    new LineMark({ data: { x, y }, stroke: 'var(--series-1)', width: 2 }),
    new RuleMark({ y: 70, stroke: 'var(--series-2)', dash: [6, 4] }),
    new AxisMark({ edge: 'bottom' }),
    new AxisMark({ edge: 'left', format: value => `${value} %` }),
    new CrosshairMark({ lines: 'x' }),
  )

  const canvas = new PlotCanvas({ container, label: 'Load over two days' })

  canvas.add(plot)

  return () => canvas.dispose()
}

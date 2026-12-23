/**
 * Times what a frame costs the CPU, on the built packages: run `pnpm build` first. No GPU takes part, so these are not frame
 * rates. `--json` prints the numbers alone.
 */
import { AxisView, SampleSeries, SeriesWindow } from '../packages/three/node_modules/@plotkit/core/dist/index.js'
import { AxisMark, GridMark, LineMark, Plot, ScatterMark } from '../packages/three/dist/index.js'

const FRAMES = 200
const PIXELS = 1600

const createValues = count => Float32Array.from({ length: count }, (_value, i) => Math.sin(i / 500) + ((i * 7919) % 1000) / 2000)

/** The median and the slowest of `FRAMES` calls, in microseconds. */
const time = frame => {
  for (let i = 0; i < 30; i++) frame(i)

  const durations = Array.from({ length: FRAMES }, (_value, i) => {
    const started = performance.now()

    frame(i)

    return (performance.now() - started) * 1000
  }).sort((left, right) => left - right)

  return { median: durations[FRAMES / 2], slowest: durations.at(-1) }
}

const results = []
const measure = (name, frame) => results.push({ name, ...time(frame) })

for (const count of [100_000, 1_000_000, 10_000_000]) {
  const label = count.toLocaleString('en')
  const series = new SampleSeries({ y: createValues(count), start: 0, step: 1 })
  const x = new AxisView({ domain: [0, count - 1] })
  const y = new AxisView({ domain: [-1, 2] })
  const window = new SeriesWindow()
  const request = { series, x, y, pixels: PIXELS }
  const started = performance.now()

  window.update(request)
  results.push({ name: `${label} samples: first draw, once`, median: (performance.now() - started) * 1000 })
  x.zoomBy(4)
  measure(`${label} samples: pan`, i => {
    x.panBy(i % 80 < 40 ? 0.02 : -0.02)
    window.update(request)
  })
  measure(`${label} samples: zoom`, i => {
    x.zoomBy(i % 40 < 20 ? 1.2 : 1 / 1.2)
    window.update(request)
  })

  const points = new Float32Array(count * 2)

  if (count > 1_000_000) continue

  measure(`${label} samples: writing every point instead`, () => {
    for (let i = 0; i < count; i++) {
      points[i * 2] = x.toFraction(series.getX(i))
      points[i * 2 + 1] = y.toFraction(series.getY(i))
    }
  })
}

const plot = new Plot({ x: [0, 999_999], y: [-1, 2] }).add(
  new GridMark(),
  new LineMark({ data: createValues(1_000_000) }),
  new AxisMark({ edge: 'bottom' }),
  new AxisMark({ edge: 'left' }),
)

plot.setTheme({ ...plot.layout, ink: '#000000' })
plot.setSize(800, 400, 2)
plot.x.zoomBy(4)
measure('A whole chart (grid, axes, 1,000,000 samples): pan', i => {
  plot.x.panBy(i % 80 < 40 ? 0.02 : -0.02)
  plot.prepare()
})

const points = new Plot({ x: [0, 999_999], y: [-1, 2] }).add(new ScatterMark({ data: createValues(1_000_000), fill: '#000000' }))

points.setSize(800, 400, 2)
measure('A scatter of 1,000,000 points: pan and zoom', i => {
  points.x.zoomBy(i % 40 < 20 ? 1.2 : 1 / 1.2)
  points.prepare()
})

const BATCH = 20_000
const times = new Float64Array(BATCH)
const values = new Float32Array(BATCH)

const measureLive = (name, MarkClass, shown) => {
  const stream = new SampleSeries({ capacity: 1_000_000 })
  const view = new AxisView({ domain: [0, shown], clamp: false })
  const live = new Plot({ x: view, y: [-1, 2] }).add(new MarkClass({ data: stream, stroke: '#000000', ...(MarkClass === ScatterMark && { fill: '#000000' }) }))
  let sent = 0
  const send = () => {
    for (let i = 0; i < BATCH; i++) {
      times[i] = sent
      values[i] = Math.sin(sent++ / 500)
    }

    stream.appendMany(times, values)
    view.setRange(sent - shown, sent)
    live.prepare()
  }

  live.setSize(800, 400, 2)
  for (let i = 0; i < 60; i++) send()

  measure(`A live ${name} of 1,000,000 samples: ${BATCH.toLocaleString('en')} more each frame, ${shown.toLocaleString('en')} in view`, send)
}

for (const [name, MarkClass] of [
  ['line', LineMark],
  ['scatter', ScatterMark],
]) {
  for (const shown of [1_000_000, 1000]) measureLive(name, MarkClass, shown)
}

const replaced = new SampleSeries({ y: createValues(1_000_000) })
const replacedWindow = new SeriesWindow()
const replacedRequest = { series: replaced, x: new AxisView({ domain: [0, 999_999] }), y: new AxisView({ domain: [-1, 2] }), pixels: PIXELS }

measure('A line of 1,000,000 samples, all of them replaced each frame', () => {
  replaced.touch()
  replacedWindow.update(replacedRequest)
})

if (process.argv.includes('--json')) console.log(JSON.stringify(results, null, 2))
else {
  console.table(
    results.map(({ name, median, slowest }) => ({
      name,
      'median (µs)': Number(median.toFixed(1)),
      'slowest (µs)': slowest === undefined ? '' : Number(slowest.toFixed(1)),
    })),
  )
}

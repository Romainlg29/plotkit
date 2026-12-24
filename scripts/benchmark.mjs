/**
 * Times what a frame costs the CPU, on the built packages: run `pnpm build` first. No GPU takes part, so these are not frame
 * rates. `--json` prints the numbers alone.
 */
import {
  AxisView,
  BoxShape,
  createVolumeData,
  fitTrend,
  GridData,
  PointSeries,
  SampleSeries,
  SeriesWindow,
  SphereShape,
  traceIsosurface,
  traceStreamlines,
  viridis,
} from '../packages/three/node_modules/@plotkit/core/dist/index.js'
import {
  Axes3DMark,
  AxisMark,
  BarMark,
  CandlestickMark,
  DensityMark,
  GridMark,
  LineMark,
  Plot,
  Plot3D,
  Scatter3DMark,
  ScatterMark,
  SurfaceMark,
} from '../packages/three/dist/index.js'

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

/** What a frame of a transition costs: options between the old and the new, and drawing them. */
const measureTransition = (name, mark, ...data) => {
  const frames = []

  globalThis.requestAnimationFrame = callback => frames.push(callback)
  globalThis.cancelAnimationFrame = () => frames.splice(0)
  const plot = new Plot({ x: [0, data[0].length - 1], y: [-1, 2] }).add(mark)

  plot.setSize(800, 400)
  plot.prepare()
  measure(name, i => {
    // Longer than the frames measured, so that it never ends
    if (i === 0) mark.setOptions({ data: data[1], transition: { seconds: 1e6 } })

    for (const callback of frames.splice(0)) callback(i * 16)

    plot.prepare()
  })
  plot.dispose()
  delete globalThis.requestAnimationFrame
}

for (const count of [1000, 100_000]) {
  const next = createValues(count).map(value => 1 - value)

  measureTransition(
    `${count.toLocaleString('en')} samples: a line on its way to others`,
    new LineMark({ data: createValues(count) }),
    createValues(count),
    next,
  )
  measureTransition(`${count.toLocaleString('en')} samples: points on their way`, new ScatterMark({ data: createValues(count) }), createValues(count), next)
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

const coloured = new ScatterMark({ data: { x: createValues(1_000_000), y: createValues(1_000_000), values: createValues(1_000_000) }, ramp: viridis })
const filtered = new Plot({ x: [-1, 2], y: [-1, 2], ink: '#000000' }).add(coloured)

filtered.setSize(800, 400, 2)
measure('A scatter of 1,000,000 points coloured by a number: filter', i => {
  coloured.setOptions({ filterRange: [0, i / FRAMES] })
  filtered.prepare()
})

const closes = createValues(1_000_000)
const candles = {
  x: closes.map((_value, i) => i),
  open: closes.map((_value, i) => closes[Math.max(0, i - 1)]),
  high: closes.map(value => value + 0.1),
  low: closes.map(value => value - 0.1),
  close: closes,
}

for (const [name, mark] of [
  ['bars', new BarMark({ data: closes, fill: '#000000' })],
  ['candles', new CandlestickMark({ data: candles })],
]) {
  const wide = new Plot({ x: [0, 999_999], y: [-1, 2] }).add(mark)

  wide.setSize(800, 400, 2)
  wide.x.zoomBy(4)
  measure(`1,000,000 ${name}: pan`, i => {
    wide.x.panBy(i % 80 < 40 ? 0.02 : -0.02)
    wide.prepare()
  })
}

const measureDensity = (name, step) => {
  const density = new Plot({ x: [-1, 2], y: [-1, 2], ink: '#000000' }).add(
    new DensityMark({ data: { x: createValues(1_000_000), y: createValues(1_000_000).map((value, i) => value * Math.cos(i)) } }),
  )

  density.setSize(800, 400, 2)
  density.prepare()
  density.x.zoomBy(2)
  measure(`The density of 1,000,000 points: ${name}`, i => {
    step(density, i)
    density.prepare()
  })
}

measureDensity('pan', ({ x }, i) => x.panBy(i % 80 < 40 ? 0.02 : -0.02))
measureDensity('zoom', ({ x }, i) => x.zoomBy(i % 40 < 20 ? 1.05 : 1 / 1.05))

const createSpace = mark => {
  const space = new Plot3D({ ink: '#000000' }).add(new Axes3DMark({ x: 'x', y: 'y', z: 'z' }), mark)

  space.setSize(800, 600, 2)
  space.prepare()

  return space
}

const cloudOf = count => ({ x: createValues(count), y: createValues(count).reverse(), z: createValues(count).map((value, i) => value * Math.cos(i)) })
const cloud = createSpace(new Scatter3DMark({ data: cloudOf(1_000_000), fill: '#000000' }))
const surface = createSpace(new SurfaceMark({ data: new GridData({ columns: 1000, rows: 1000, values: createValues(1_000_000) }) }))

measure('3D: a scatter of 1,000,000 points and its axes: turn', () => {
  cloud.orbit.turnBy(1)
  cloud.prepare()
})
measure('3D: a surface of 1,000,000 values and its axes: turn', () => {
  surface.orbit.turnBy(1)
  surface.prepare()
})

measure('3D: finding which of 1,000,000 points is pointed at, its index made on the way', i => cloud.fromPixels(300 + (i % 200), 300))

const scattered = (() => {
  let seed = 1
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const list = () => Float64Array.from({ length: 1_000_000 }, next)

  return new PointSeries({ x: list(), y: list(), z: list() })
})()
const ball = i => new SphereShape({ center: [0.2 + (i % 60) / 100, 0.5, 0.5], radius: 0.05 })

measure('Finding which of 1,000,000 points are in a sphere', i => scattered.findInside(ball(i)))
measure('Finding which of 1,000,000 points are in a box, a fifth of them', () => scattered.findInside(new BoxShape({ x: [0.4, 0.6] })))
const indexStarted = performance.now()

scattered.buildIndex()
results.push({ name: 'Making the index of 1,000,000 points, once', median: (performance.now() - indexStarted) * 1000 })
measure('Finding which of 1,000,000 points are in a sphere, with an index', i => scattered.findInside(ball(i)))
measure('3D: finding where a surface of 1,000,000 values is pointed at', i => surface.fromPixels(300 + (i % 200), 300))

const trail = new PointSeries({ capacity: 1_000_000 })
const start = cloudOf(1_000_000)
const added = cloudOf(20_000)
const stream = new Plot3D({ x: [-1, 2], y: [-1, 2], z: [-2, 2] }).add(new Scatter3DMark({ data: trail, fill: '#000000' }))

trail.appendMany(start.x, start.y, start.z)
stream.setSize(800, 600, 2)
measure('3D: a live scatter of 1,000,000 points, 20,000 more each frame', () => {
  trail.appendMany(added.x, added.y, added.z)
  stream.prepare()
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
  ['density', DensityMark],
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

const samples = new SampleSeries({ y: createValues(1_000_000) })
const waveArea = { xRange: [-6, 6], yRange: [-6, 6], zRange: [-6, 6], columns: 100, rows: 100, layers: 100 }
const waves = createVolumeData((x, y, z) => Math.sin(x) * Math.cos(y) + Math.sin(y) * Math.cos(z) + Math.sin(z) * Math.cos(x), waveArea)
const pole = (x, y) => [1 - (x * x - y * y) / (x * x + y * y) ** 2, (-2 * x * y) / (x * x + y * y) ** 2]

measure('Fitting a line to 1,000,000 samples', () => fitTrend(samples))
measure('Tracing a surface through 1,000,000 values', i => traceIsosurface(waves, (i % 10) / 10))
measure('Following a flow with 30 lines side by side', () => traceStreamlines(pole, { xRange: [-4, 4], yRange: [-2, 2], density: 30 }))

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

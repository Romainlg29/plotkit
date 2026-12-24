import {
  AxisView,
  createDefaultInteractions,
  createTimeScale,
  GridData,
  KeyPan,
  KeyRead,
  type KeyReadOptions,
  PointSeries,
  SampleSeries,
  stackLayers,
} from '@plotkit/core'
import { afterEach, beforeEach, expect, it } from 'vitest'

import {
  AreaMark,
  AxisMark,
  BarMark,
  BoxPlotMark,
  CandlestickMark,
  GaugeMark,
  HeatmapMark,
  LineMark,
  type Mark,
  NetworkMark,
  PieMark,
  Plot,
  Plot3D,
  Scatter3DMark,
  ScatterMark,
  SurfaceMark,
  TreemapMark,
} from '../src/index.js'
import { PlotPointer } from '../src/PlotPointer.js'

const cleanups: (() => void)[] = []

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

let page: HTMLElement

beforeEach(() => {
  page = document.createElement('div')
  document.body.append(page)
  cleanups.push(() => page.remove())
})

/** A canvas with plots side by side, and what a reader does with it: `press` a key, and hear what is `said`. */
const createReader = (...plots: Plot[]) => {
  const canvas = document.createElement('canvas')
  const placed = plots.map((plot, i) => ({ plot, left: i * 100, top: 0 }))

  page.append(canvas)
  for (const plot of plots) {
    plot.setSize(100, 100)
    plot.prepare()
  }

  const pointer = new PlotPointer({
    element: canvas,
    listPlots: () => placed.toReversed(),
    findPlot: x => placed.find(({ left }) => x >= left && x < left + 100) ?? null,
  })

  cleanups.push(() => {
    pointer.dispose()
    for (const plot of plots) plot.dispose()
  })
  pointer.adaptElement()
  canvas.focus()

  const readSaid = (): string => page.querySelector('[role=status]')?.textContent ?? ''

  return {
    canvas,
    pointer,
    readSaid,
    press: (...keys: string[]): string => {
      for (const key of keys) canvas.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

      return readSaid()
    },
    point: (type: string, x: number, y: number) => {
      const event = new MouseEvent(type)

      Object.defineProperties(event, { offsetX: { value: x }, offsetY: { value: y } })
      canvas.dispatchEvent(Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: 'mouse' }))
    },
  }
}

const readMark = (mark: Mark, options?: KeyReadOptions) => createReader(new Plot().add(mark, new KeyRead(options)))

it('goes from sample to sample, over gaps, and stays at the ends', () => {
  const plot = new Plot().add(new LineMark({ data: [2, 8, Number.NaN, 9], name: 'Load' }), new KeyRead())
  const { press } = createReader(plot)

  expect(press('ArrowRight')).toBe('Load. 0: 2')
  expect(press('ArrowRight')).toBe('1: 8')
  expect(plot.cursor).toMatchObject({ active: true, x: 1, y: 8, source: plot })
  expect(press('ArrowRight')).toBe('3: 9')
  expect(press('ArrowRight')).toBe('3: 9')
  expect(press('ArrowLeft')).toBe('1: 8')
  expect(press('Home')).toBe('0: 2')
  expect(press('End')).toBe('3: 9')
})

it('tells screen readers what the canvas is, only where it can be read', () => {
  const readable = readMark(new LineMark({ data: [1, 2] }), { hint: 'Flèches pour lire' })
  const plain = createReader(new Plot().add(new LineMark({ data: [1, 2] })))

  expect(readable.canvas.getAttribute('role')).toBe('application')
  expect(readable.canvas.getAttribute('aria-description')).toBe('Flèches pour lire')
  expect(readable.canvas.tabIndex).toBe(0)
  expect(plain.canvas.getAttribute('role')).toBe('img')
  expect(plain.canvas.hasAttribute('aria-description')).toBe(false)
  expect(page.querySelectorAll('[role=status]')).toHaveLength(1)
})

it('takes no key without the focus, and gives the cursor back on Escape', () => {
  const plot = new Plot().add(new LineMark({ data: [2, 8] }), new KeyRead())
  const { canvas, press, readSaid } = createReader(plot)

  press('ArrowRight', 'ArrowRight')
  expect(press('Escape')).toBe('')
  expect(plot.cursor.active).toBe(false)
  expect(press('ArrowRight')).toBe('0: 2')

  canvas.blur()
  expect(plot.cursor.active).toBe(false)
  expect(press('ArrowRight')).toBe('')

  // Back where the reader was
  canvas.focus()
  press('ArrowRight')
  expect(readSaid()).toBe('1: 8')
})

it('writes values as the axes do, and names a series by its axis when it has no name', () => {
  const plot = new Plot({ x: new AxisView({ scale: createTimeScale('utc') }) })

  plot.add(
    new LineMark({ data: { x: [Date.UTC(2024, 0, 5), Date.UTC(2024, 0, 6)], y: [0.123456, 0.5] } }),
    new AxisMark({ edge: 'bottom' }),
    new AxisMark({ edge: 'left', title: 'Share', format: value => `${Math.round(value * 100)}%` }),
    new KeyRead(),
  )
  const { press } = createReader(plot)

  expect(press('ArrowRight')).toMatch(/^Share\. .*Jan.*5.*: 12%$/)
})

it('goes to the same place in another series, on its own axis, then in the next plot', () => {
  const percent = new AxisView({ domain: [0, 1] })
  const first = new Plot({ y: [0, 10] }).add(
    new AreaMark({ data: { x: [0, 1, 2], y: [1, 2, 3] } }),
    new LineMark({ data: { x: [1, 2], y: [0.25, 0.5] }, yView: percent, name: 'Share' }),
    new KeyRead(),
  )
  const second = new Plot().add(new BarMark({ data: [4, 5, 6], name: 'Sales' }), new KeyRead())
  const { press } = createReader(first, second)

  press('End')
  expect(press('ArrowDown')).toBe('Share. 2: 0.5')
  // In the values of the plot's own axis
  expect(first.cursor.y).toBeCloseTo(5)
  expect(press('ArrowDown')).toBe('Sales. 2: 6')
  expect(first.cursor.active).toBe(false)
  expect(second.cursor).toMatchObject({ active: true, x: 2, y: 6 })
  expect(press('ArrowDown')).toBe('2: 6')
  expect(press('ArrowUp')).toBe('Share. 2: 0.5')
})

it('reads a line over its area once, and skips hidden marks', () => {
  const data = new SampleSeries({ y: [1, 2] })
  const hidden = new LineMark({ data: [7, 8], name: 'Hidden' })

  hidden.visible = false
  const { press } = createReader(new Plot().add(new AreaMark({ data }), new LineMark({ data, name: 'Load' }), hidden, new KeyRead()))

  expect(press('ArrowRight')).toBe('Load. 0: 1')
  expect(press('ArrowDown')).toBe('0: 1')
})

it('starts at what is on screen, pans to what is not, and pages by a tenth of the view', () => {
  const plot = new Plot({ x: [0, 1000], y: [0, 1000] }).add(new LineMark({ data: Array.from({ length: 1001 }, (_value, i) => i) }), new KeyRead())
  const { press } = createReader(plot)

  plot.x.setRange(500.5, 600.5)
  expect(press('ArrowRight')).toBe('501: 501')
  expect(press('PageDown')).toBe('511: 511')
  expect(press('PageUp')).toBe('501: 501')
  press('ArrowLeft')
  expect(plot.x.start).toBeCloseTo(490)
  expect(plot.x.end).toBeCloseTo(590)
  press('End')
  expect(plot.x.end).toBe(1000)
})

it('starts where the pointer is, and leaves the cursor alone until it moves again', () => {
  const plot = new Plot({ margin: 0 }).add(new LineMark({ data: Array.from({ length: 101 }, (_value, i) => i) }), new KeyRead())
  const { press, point, pointer } = createReader(plot)

  point('pointermove', 40, 50)
  expect(press('ArrowRight')).toBe('40: 40')
  press('ArrowRight')
  pointer.refresh()
  expect(plot.cursor.x).toBe(41)
  point('pointermove', 80, 50)
  expect(plot.cursor.x).toBeCloseTo(80)
})

it('follows a stream that drops its oldest samples', () => {
  const series = new SampleSeries({ capacity: 4 })
  const { press } = readMark(new LineMark({ data: series }))

  for (let i = 0; i < 4; i++) series.append(i, i * 10)

  press('Home')
  for (let i = 4; i < 8; i++) series.append(i, i * 10)

  expect(press('ArrowRight')).toBe('5: 50')
})

it('leaves the keys of another interaction to it when that one comes first', () => {
  const plot = new Plot({ x: [0, 100] }).add(
    new LineMark({ data: [2, 8] }),
    ...createDefaultInteractions(),
    new KeyPan({ right: 'Shift+ArrowRight' }),
    new KeyRead(),
  )
  const { press } = createReader(plot)

  plot.x.setRange(0, 50)
  expect(press('ArrowRight')).toBe('0: 2')
  expect(plot.x.start).toBe(0)
})

it('lets an app say a value its own way', () => {
  const { press } = readMark(new LineMark({ data: [2, 8], name: 'Load' }), {
    format: ({ series, place, value, index }) => `${index + 1}/2 ${series} ${value} @ ${place}`,
  })

  expect(press('ArrowRight')).toBe('1/2 Load 2 @ 0')
})

it.each<[string, () => Mark, string]>([
  ['bars side by side', () => new BarMark({ data: [4, 5], offset: 0.2 }), '1: 5'],
  ['bars across', () => new BarMark({ data: [4, 5], direction: 'across' }), '1: 5'],
  [
    'bars of a stack',
    () =>
      new BarMark({
        ...stackLayers([
          [1, 2],
          [3, 4],
        ])[1]!,
      }),
    '1: 4',
  ],
  ['bars from one value to another', () => new BarMark({ data: [4, 5], base: [1, 2] }), '1: 2, 5'],
  ['candles', () => new CandlestickMark({ data: { x: [0, 1], open: [1, 2], high: [4, 5], low: [0, 1], close: [3, 4] } }), '1: open 2, high 5, low 1, close 4'],
  ['boxes', () => new BoxPlotMark({ data: [[1], [1, 2, 3, 4, 5]] }), '1: median 3, quartiles 2, 4, whiskers 1, 5'],
  ['slices', () => new PieMark({ data: [1, 3], names: ['Yes', 'No'] }), 'No: 3, 75%'],
  ['rings', () => new GaugeMark({ data: [40, 60] }), '2: 60'],
  ['cells', () => new HeatmapMark({ data: new GridData({ columns: 2, rows: 1, values: [7, 9] }) }), '1.5, 0.5: 9'],
  ['nodes', () => new NetworkMark({ nodes: [{ name: 'A' }, { name: 'B' }], links: [{ from: 0, to: 1 }] }), 'B: A'],
])('reads %s', (_name, createMark, expected) => {
  expect(readMark(createMark()).press('Home', 'ArrowRight')).toBe(expected)
})

it('reads a hierarchy by name, without the whole it is part of', () => {
  const tree = {
    name: 'All',
    children: [
      { name: 'North', value: 3 },
      { name: 'South', value: 1 },
    ],
  }
  const plot = new Plot({ x: [0, 1], y: [0, 1] }).add(new TreemapMark({ data: tree, format: value => `${value} M` }), new KeyRead())
  const { press } = createReader(plot)

  expect(press('ArrowRight')).toBe('North: 3 M')
  expect(plot.hit?.index).toBe(1)
  expect(press('ArrowRight')).toBe('South: 1 M')
})

it('reads points of a filtered cloud that are drawn', () => {
  const mark = new ScatterMark({ data: [1, 2, 3], values: [0, 5, 10], filterRange: [4, 20] })

  expect(readMark(mark).press('Home')).toBe('1: 2')
})

it('reads a 3D plot with its heights, and says which point it is on', () => {
  const mark = new Scatter3DMark({ data: new PointSeries({ x: [0, 1], y: [2, 3], z: [4, 5] }), name: 'Trees' })
  const plot = new Plot3D().add(mark, new KeyRead())
  const { press } = createReader(plot)

  expect(press('ArrowRight', 'ArrowRight')).toBe('1, 3: 5')
  expect(plot.cursor).toMatchObject({ x: 1, y: 3, z: 5 })
  expect(plot.hit).toEqual({ mark, index: 1 })
})

it('pages through a surface row by row', () => {
  const data = new GridData({ columns: 3, rows: 2, values: [0, 1, 2, 3, 4, 5] })
  const plot = new Plot3D().add(new SurfaceMark({ data, xRange: [0, 2], yRange: [0, 1] }), new KeyRead())

  expect(createReader(plot).press('Home', 'ArrowRight', 'PageDown')).toBe('1, 1: 4')
})

it('names a mark for the scene and for legends', () => {
  const mark = new LineMark({ data: [1], name: 'Load' })

  mark.setOptions({ width: 3 })
  expect(mark.name).toBe('Load')
  mark.setOptions({ name: 'Memory' })
  expect(mark.name).toBe('Memory')
})

it('reads each candle, also where they are drawn together', () => {
  const list = Float64Array.from({ length: 2000 }, (_value, i) => i)
  const { press } = readMark(
    new CandlestickMark({ data: { x: list, open: list, high: list.map(value => value + 2), low: list, close: list.map(value => value + 1) } }),
  )

  expect(press('End', 'ArrowLeft')).toBe('1998: open 1998, high 2000, low 1998, close 1999')
})

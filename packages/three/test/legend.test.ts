import { GridData, viridis } from '@plotkit/core'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { AreaMark, Chart, ColorBarMark, DensityMark, GridMark, HeatmapMark, Legend, LineMark, type Mark, Plot, Plot3D, SurfaceMark } from '../src/index.js'
import { PlotMesh } from '../src/nodes/index.js'

let container: HTMLElement
let chart: Chart

const readNames = (legend: Legend): string[] => [...legend.element.children].map(({ textContent }) => textContent)
const readFade = (mark: Mark): number => (mark.children.find(child => child instanceof PlotMesh) as PlotMesh).polar.w

beforeEach(() => {
  // There is no GPU here: the canvas says so once
  vi.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.append(container)
  chart = new Chart({ container })
  chart.plot.setSize(400, 200)
})

afterEach(() => {
  chart.dispose()
  container.remove()
  vi.restoreAllMocks()
})

it('lists the marks with a name, once for each name, and follows them', () => {
  const legend = new Legend()
  const line = new LineMark({ name: 'North', data: [1, 2], stroke: '#008080' })

  chart.add(new GridMark(), new AreaMark({ name: 'North', data: [1, 2] }), line, new LineMark({ name: 'South', data: [2, 3] }), legend)
  chart.plot.prepare()
  expect(readNames(legend)).toEqual(['North', 'South'])
  expect(legend.entries[0]).toMatchObject({ shape: 'line', color: '#008080' })

  line.setOptions({ name: 'East' })
  chart.plot.prepare()
  expect(readNames(legend)).toEqual(['North', 'East', 'South'])
})

it('hides the marks of a name on a click, which leaves their room to the others, and keeps the focus', () => {
  const legend = new Legend()
  const small = new LineMark({ name: 'Small', data: [0, 1] })
  const large = new LineMark({ name: 'Large', data: [0, 1000] })

  chart.add(small, large, legend)
  chart.plot.prepare()
  const button = legend.element.children[1] as HTMLButtonElement

  button.focus()
  button.click()
  chart.plot.prepare()
  expect(large.visible).toBe(false)
  expect(chart.plot.y.end).toBeLessThan(2)
  expect(legend.element.children[1]!.getAttribute('aria-pressed')).toBe('false')
  expect(document.activeElement).toBe(legend.element.children[1])

  legend.toggle('Large')
  expect(large.visible).toBe(true)
})

it('fades the other marks while one is pointed at, and none after', () => {
  const legend = new Legend()
  const [first, second, grid] = [new LineMark({ name: 'A', data: [0, 1] }), new LineMark({ name: 'B', data: [1, 0] }), new GridMark()]

  chart.add(grid, first, second, legend)
  chart.plot.prepare()
  legend.element.children[0]!.dispatchEvent(new Event('pointerenter'))
  chart.plot.prepare()
  expect([first, second, grid].map(mark => readFade(mark))).toEqual([0, 0.8, 0])

  legend.element.children[0]!.dispatchEvent(new Event('pointerleave'))
  chart.plot.prepare()
  expect(readFade(second)).toBe(0)
})

it('has the plot make room for a legend above it, beyond the axes', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20)
  chart.add(new LineMark({ name: 'A', data: [0, 1] }))
  chart.plot.prepare()
  const { top } = chart.plot.layout

  chart.add(new Legend())
  chart.plot.prepare()
  expect(chart.plot.layout.top).toBeGreaterThanOrEqual(top + 24)
})

it('lists the entries given, as plain text without marks', () => {
  const legend = new Legend({ entries: [{ name: 'Slice', color: 'gold' }] })

  chart.add(legend)
  expect(legend.element.innerHTML).toContain('Slice')
  expect(legend.element.querySelector('button')).toBeNull()
})

it('explains the first ramp of the plot, whichever is added first, and follows its values', () => {
  const data = new GridData({ columns: 2, rows: 1, values: [0, 10] })
  const bar = new ColorBarMark()
  const plot = new Plot().add(bar, new HeatmapMark({ data }))

  plot.setSize(400, 200)
  plot.prepare()
  expect(bar.children[0]!.visible).toBe(true)
  expect(plot.layout.right).toBeLessThan(400 - 24)
  expect(plot.needsPrepare).toBe(false)

  data.setValues([0, 1000])
  expect(plot.needsPrepare).toBe(true)
  plot.prepare()
})

it('stands beside a density, whose range is known once it is counted, and beside a plot in space', () => {
  const density = new Plot().add(new ColorBarMark(), new DensityMark({ data: { x: [1, 1, 1, 2], y: [1, 1, 1, 2] } }))
  const space = new Plot3D().add(new SurfaceMark({ data: new GridData({ columns: 2, rows: 2, values: [1, 2, 3, 4] }) }), new ColorBarMark({ edge: 'bottom' }))

  for (const plot of [density, space]) {
    plot.setSize(400, 200)
    for (let i = 0; i < 4 && plot.needsPrepare; i++) plot.prepare()

    expect(plot.needsPrepare).toBe(false)
  }

  expect(space.layout.bottom).toBeLessThan(200 - 24)
})

it('draws nothing when no mark has a ramp, and what it is told to otherwise', () => {
  const bar = new ColorBarMark()
  const plot = new Plot({ x: [0, 1], y: [0, 1] }).add(bar)

  plot.setSize(400, 200)
  plot.prepare()
  expect(bar.children[0]!.visible).toBe(false)

  bar.setOptions({ ramp: viridis, valueRange: [0, 1] })
  plot.prepare()
  expect(bar.children[0]!.visible).toBe(true)
})

import { GridData, type NumberList, viridis } from '@plotkit/core'
import { describe, expect, it } from 'vitest'

import {
  AreaMark,
  BarMark,
  HeatmapMark,
  LineMark,
  type Mark,
  PieMark,
  Plot,
  PlotCanvas,
  type PlotOptions,
  ScatterMark,
  ShapeMark,
  type SvgOptions,
  toSvg,
  VectorMark,
} from '../src/index.js'

const SIZE = { width: 400, height: 200 } as const

const show = (marks: readonly Mark[], options: PlotOptions = {}): PlotCanvas =>
  new PlotCanvas({ label: 'Load & "more"' }).add(new Plot({ margin: 0, x: [0, 4], y: [0, 2], ink: '#000000', ...options }).add(...marks))

const parse = (canvas: PlotCanvas, options: SvgOptions = {}): Document => {
  const page = new DOMParser().parseFromString(toSvg(canvas, { ...SIZE, ...options }), 'image/svg+xml')

  expect(page.querySelector('parsererror')).toBeNull()

  return page
}

const readPath = (page: Document): string => page.querySelector('path')!.getAttribute('d')!

describe('toSvg', () => {
  it('needs no GPU for a chart that is all shapes, and says what it shows', () => {
    const page = parse(show([new LineMark({ data: [0, 2], stroke: '#ff0000' })]), { background: '#ffffff' })
    const root = page.documentElement

    expect(root.getAttribute('viewBox')).toBe('0 0 400 200')
    expect(page.querySelector('title')?.textContent).toBe('Load & "more"')
    expect(root.querySelector('rect[fill="#ffffff"]')).not.toBeNull()
  })

  it('writes a line as one path, and another one after a gap', () => {
    const mark = new LineMark({ data: { x: [0, 1, 2, 3, 4], y: [0, 1, Number.NaN, 1, 0] }, stroke: '#ff0000', width: 2 })
    const page = parse(show([mark]))

    expect(readPath(page)).toBe('M0 200L100 100M300 100L400 200')
    expect(page.querySelector('g[stroke="#ff0000"]')?.getAttribute('stroke-width')).toBe('2')
  })

  it('goes on with the dashes of a line after a gap', () => {
    const mark = new LineMark({ data: { x: [0, 1, 2, 3], y: [1, 1, Number.NaN, 1] }, dash: [6, 4] })

    expect(
      parse(show([mark]))
        .querySelector('g[stroke-dasharray="6 4"] path')
        ?.getAttribute('stroke-dashoffset'),
    ).toBe('0')
  })

  it('writes an area with the fade to its base', () => {
    const page = parse(show([new AreaMark({ data: { x: [0, 4], y: [2, 1] }, fill: '#00ff00', opacity: 0.5, baseOpacity: 0 })]))

    expect(readPath(page)).toBe('M0 0L400 100L400 200L0 200Z')
    expect([...page.querySelectorAll('stop')].map(stop => stop.getAttribute('stop-opacity'))).toEqual(['0.5', '0', '0.5'])
  })

  it('writes a bar with the corners of its end round', () => {
    const page = parse(show([new BarMark({ data: { x: [2], y: [1] }, barWidth: 1, cornerRadius: 10, gap: 0, fill: '#0000ff' })]))

    expect(readPath(page)).toBe('M160 100L240 100A10 10 0 0 1 250 110L250 200L150 200L150 110A10 10 0 0 1 160 100Z')
  })
})

describe('toSvg, of many shapes', () => {
  it('leaves out symbols past the edge, and those a filter hides', () => {
    const data = { x: [1, 2, 3, 50], y: [1, 1, 1, 1], values: [0, 1, 2, 1] }
    const page = parse(show([new ScatterMark({ data, ramp: viridis, filterRange: [1, 2] })]))

    expect([...page.querySelectorAll('circle')].map(circle => circle.getAttribute('cx'))).toEqual(['200', '300'])
    expect(page.querySelectorAll('g[fill]')).toHaveLength(2)
  })

  it('writes shapes with their holes', () => {
    const [square, hole] = [
      [0, 0, 4, 0, 4, 2, 0, 2],
      [1, 0.5, 3, 0.5, 3, 1.5, 1, 1.5],
    ] as [NumberList, NumberList]
    const page = parse(show([new ShapeMark({ shapes: [[[square, hole]]], fill: '#0000ff' })]))

    expect(readPath(page).match(/M/g)).toHaveLength(2)
    expect(page.querySelector('path')?.getAttribute('fill-rule')).toBe('evenodd')
  })

  it('writes slices with arcs, and arrows along their way', () => {
    const slices = parse(show([new PieMark({ data: [1, 3], fills: ['#ff0000', '#00ff00'] })], { projection: 'polar', x: [0, 1], y: [0, 1] }))
    const arrows = parse(show([new VectorMark({ data: { x: [1], y: [1], alongX: [1], alongY: [0] }, length: 50, width: 2 })]))

    expect([...slices.querySelectorAll('path')].map(path => /A[\d.]+ [\d.]+ 0 (\d)/.exec(path.getAttribute('d')!)![1])).toEqual(['0', '1'])
    expect(readPath(arrows)).toContain('L150 100L')
  })

  it('takes a picture for what has no shapes, of that alone, and shows the rest again', () => {
    const grid = new HeatmapMark({ data: new GridData({ columns: 2, rows: 1, values: [0, 1] }) })
    const canvas = show([grid, new LineMark({ data: [0, 2] })])

    expect(() => toSvg(canvas, SIZE)).toThrow('wait for its first frame')
    expect(grid.children.every(child => child.layers.mask === 1)).toBe(true)
  })

  it('takes a picture of more shapes than it may write', () => {
    const mark = new ScatterMark({ data: { x: [1, 2, 3], y: [1, 1, 1] } })

    expect(() => toSvg(show([mark]), { ...SIZE, maximumShapes: 2 })).toThrow('to draw a picture')
    expect(parse(show([mark]), { maximumShapes: 3 }).querySelectorAll('circle')).toHaveLength(3)
  })
})

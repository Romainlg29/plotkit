import { AxisView } from '@plotkit/core'
import { describe, expect, it } from 'vitest'

import { AxesMark, BarMark, LineMark, Plot, type PlotFrame, PlotGrid, type PlotGridOptions, type PlotOptions, SmallMultiples, TitleMark } from '../src/index.js'
import { type GridLayouts, placeCells } from '../src/placeCells.js'

const SIZE = { width: 600, height: 400, pixelRatio: 2 }

/** What a canvas does before a frame. */
const settle = (plots: readonly Plot[], layouts: GridLayouts = new Map()): PlotFrame[] => {
  for (let round = 0; round < 4; round++) {
    placeCells(plots, layouts, SIZE)
    for (const plot of plots) plot.fitAxes()

    for (const plot of plots) plot.prepare()
  }

  return plots.map(plot => plot.layout)
}

const widthOf = ({ left, right }: PlotFrame): number => right - left
const heightOf = ({ top, bottom }: PlotFrame): number => bottom - top

const createPlots = (count: number, grid: PlotGrid, options: PlotOptions): Plot[] =>
  Array.from({ length: count }, (_plot, i) =>
    new Plot({ ...options, region: grid.cell(i) }).add(new AxesMark({ x: 'Day', y: 'Load' }), new LineMark({ data: [1, 5, 2 + i] })),
  )

describe('lines plots up', () => {
  it('with areas as large, whatever the axes need', () => {
    const grid = new PlotGrid({ columns: 2 })
    const plots = createPlots(4, grid, {})

    // Six digits on the second row's first plot only
    plots[2]!.add(new LineMark({ data: [100_000, 900_000] }))
    const frames = settle(plots)

    for (const frame of frames) {
      expect(widthOf(frame)).toBeCloseTo(widthOf(frames[0]!), 0)
      expect(heightOf(frame)).toBeCloseTo(heightOf(frames[0]!), 0)
    }

    expect(frames[2]!.left).toBe(frames[0]!.left)
  })

  it.each<[string, PlotGridOptions]>([
    ['over the whole canvas', { columns: 3, gap: 20 }],
    ['with room for more', { columns: 3, rows: 4 }],
  ])('%s, on whole pixels of the screen', (_name, options) => {
    const plots = createPlots(5, new PlotGrid(options), { x: new AxisView(), y: new AxisView() })
    const placements = (settle(plots), plots.map(plot => plot.cellPlacement!))

    expect(placements[0]).toMatchObject({ left: 0, top: 0 })
    expect(placements[2]!.left + placements[2]!.width).toBe(SIZE.width)
    for (const { left, top, margin } of placements) {
      expect((left + margin.left) * SIZE.pixelRatio).toBeCloseTo(Math.round((left + margin.left) * SIZE.pixelRatio), 6)
      expect((top + margin.top) * SIZE.pixelRatio).toBeCloseTo(Math.round((top + margin.top) * SIZE.pixelRatio), 6)
    }
  })

  it('as high as asked, next to each other', () => {
    const [prices, volume] = settle(createPlots(2, new PlotGrid({ rows: [3, 1] }), { x: new AxisView() }))

    expect(heightOf(prices!) / heightOf(volume!)).toBeCloseTo(3, 1)
  })

  it('and refuses a grid of nothing', () => {
    expect(() => new PlotGrid({ columns: 0 })).toThrow('whole number above 0')
    expect(() => new PlotGrid().cell(-1)).toThrow('from the top left')
  })
})

describe('writes a shared axis once', () => {
  const x = new AxisView()
  const y = new AxisView()

  it('on the outside of the grid, and over an empty cell', () => {
    // 0 1
    // 2
    const plots = createPlots(3, new PlotGrid({ columns: 2 }), { x, y })

    settle(plots)
    const shared = plots.map(({ cellPlacement }) => [cellPlacement!.isShared('left', y), cellPlacement!.isShared('bottom', x)])

    expect(shared).toEqual([
      [false, true],
      [true, false],
      [false, false],
    ])
  })

  it('with one title, in the middle of the plots', () => {
    const plots = createPlots(4, new PlotGrid({ columns: 2 }), { x, y })
    const frames = settle(plots)
    const [first, second, third, fourth] = plots.map(plot => plot.cellPlacement!)

    const middle = (first!.top + frames[0]!.top + third!.top + frames[2]!.bottom) / 2

    expect(first!.readTitlePlace('left', y)).toBeCloseTo(middle, 6)
    expect(third!.readTitlePlace('left', y)).toBeNull()
    expect(second!.readTitlePlace('left', y)).toBeNull()
    expect(third!.readTitlePlace('bottom', x)).not.toBeNull()
    expect(fourth!.readTitlePlace('bottom', x)).toBeNull()
  })

  it('and its titles as high all along a row', () => {
    const plots = createPlots(2, new PlotGrid({ columns: 2 }), { x, y }).map(plot => plot.add(new TitleMark({ text: 'A' })))

    settle(plots)
    expect(plots[0]!.neededMargin.top).toBe(plots[1]!.neededMargin.top)
  })

  it('and leaves no room for it inside', () => {
    const shared = settle(createPlots(4, new PlotGrid({ columns: 2 }), { x, y }))
    const own = settle(createPlots(4, new PlotGrid({ columns: 2 }), {}))

    expect(widthOf(shared[0]!)).toBeGreaterThan(widthOf(own[0]!) + 10)
  })
})

describe('follows changes', () => {
  it('of the grid', () => {
    const grid = new PlotGrid({ columns: 2 })
    const plots = createPlots(2, grid, {})
    const layouts: GridLayouts = new Map()
    const [before] = settle(plots, layouts).map(frame => widthOf(frame))

    expect(plots[0]!.needsPrepare).toBe(false)
    grid.setOptions({ columns: 1 })
    expect(plots[0]!.needsPrepare).toBe(true)
    expect(widthOf(settle(plots, layouts)[0]!)).toBeGreaterThan(before! * 1.8)
  })

  it('and gives the room of an axis back when a neighbour takes it over', () => {
    const [x, layouts] = [new AxisView(), new Map() as GridLayouts]
    const plots = createPlots(2, new PlotGrid(), { x })
    const [alone] = settle(plots.slice(0, 1), layouts)

    expect(alone!.height - alone!.bottom).toBeGreaterThan(20)
    const [above] = settle(plots, layouts)

    expect(above!.height - above!.bottom).toBeLessThan(12)
  })

  it('and prepares nothing while nothing changes', () => {
    const plots = createPlots(4, new PlotGrid({ columns: 2 }), { x: new AxisView(), y: new AxisView() })
    const layouts: GridLayouts = new Map()

    settle(plots, layouts)
    placeCells(plots, layouts, SIZE)
    expect(plots.some(plot => plot.needsPrepare)).toBe(false)
  })
})

describe('small multiples', () => {
  const data = { x: [1, 2, 1, 2, 3, 5], y: [3, 4, 30, 40, 7, 6] }
  const by = ['a', 'a', 'b', 'b', 'c', 'c']

  it('have a titled plot per group, on the same axes', () => {
    const { plots, grid } = new SmallMultiples({ data, by, draw: (plot, group) => plot.add(new LineMark({ data: group.data })) })
    const [first, second, third] = [...plots.values()]

    expect([...plots.keys()]).toEqual(['a', 'b', 'c'])
    expect(third!.region).toBe(grid.cell(2))
    expect(first!.children[0]).toBeInstanceOf(TitleMark)
    expect([first!.x, first!.y, first!.cursor]).toEqual([second!.x, second!.y, second!.cursor])
    settle([...plots.values()])
    expect(first!.x.domain).toEqual([1, 5])
    expect(first!.y.domain[1]).toBeGreaterThanOrEqual(40)
  })

  it('fit an axis they do not share each to its own', () => {
    const { plots } = new SmallMultiples({ data, by, shared: 'x', title: false, draw: (plot, group) => plot.add(new BarMark({ data: group.data })) })
    const [first, second] = [...plots.values()]

    settle([...plots.values()])
    expect(first!.x).toBe(second!.x)
    expect(first!.y.domain[1]).toBeLessThan(10)
    expect(second!.y.domain[1]).toBeGreaterThanOrEqual(40)
    expect(first!.children).toHaveLength(1)
  })
})

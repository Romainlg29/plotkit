import { pickColumns } from '@plotkit/core'
import type { LineMark, Plot as PlotInstance, PlotCanvas as PlotCanvasInstance } from '@plotkit/three'
import { act, type ReactNode, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Line, SmallMultiples } from '../src/index.js'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const ROWS = [
  { city: 'Brest', day: 1, load: 12 },
  { city: 'Lyon', day: 1, load: 18 },
  { city: 'Brest', day: 2, load: 14 },
  { city: 'Lyon', day: 2, load: 11 },
]
let root: Root
let page: HTMLElement
let canvas: PlotCanvasInstance | null = null

const keepCanvas = (instance: PlotCanvasInstance | null): void => {
  if (instance !== null) canvas = instance
}
const show = (content: ReactNode): Promise<void> => act(() => Promise.resolve(root.render(<StrictMode>{content}</StrictMode>)))
const listPlots = (): PlotInstance[] => [...(canvas as unknown as { plots: Map<PlotInstance, unknown> }).plots.keys()]

beforeEach(() => {
  // There is no GPU here: the canvas says so once
  vi.spyOn(console, 'error').mockImplementation(() => {})
  page = document.createElement('div')
  document.body.append(page)
  root = createRoot(page)
})

afterEach(async () => {
  await act(() => Promise.resolve(root.unmount()))
  page.remove()
  vi.restoreAllMocks()
})

const chart = (options: { rows?: typeof ROWS; days?: [number, number]; names?: string[]; shared?: 'x' | 'both' }) => (
  <SmallMultiples
    data={options.rows ?? ROWS}
    by="city"
    names={options.names ?? ['Brest', 'Lyon']}
    x={options.days ?? [0, 3]}
    shared={options.shared ?? 'both'}
    ref={keepCanvas}
  >
    {({ data }) => <Line data={pickColumns(data, { x: 'day', y: 'load' })} />}
  </SmallMultiples>
)

it('draws a titled plot per group, on one canvas and the same axes', async () => {
  await show(chart({}))
  const [brest, lyon] = listPlots()

  expect(page.querySelectorAll('canvas')).toHaveLength(1)
  expect(listPlots()).toHaveLength(2)
  expect(brest!.children.map(mark => mark.constructor.name)).toEqual(['TitleMark', 'LineMark'])
  expect(brest!.x).toBe(lyon!.x)
  expect(brest!.y).toBe(lyon!.y)
  expect(brest!.cursor).toBe(lyon!.cursor)
})

it('keeps the views when a domain changes', async () => {
  await show(chart({}))
  const [brest] = listPlots()
  const { x } = brest!

  await show(chart({ days: [0, 30] }))
  expect(brest!.x).toBe(x)
  expect(x.domain).toEqual([0, 30])
})

it('leaves lists split as they are, however often it renders', async () => {
  const lists = { x: [1, 1, 2, 2], y: [12, 18, 14, 11] }
  const names = ['Brest', 'Lyon', 'Brest', 'Lyon']
  const render = (width: number) => (
    <SmallMultiples data={lists} by={names} names={['Brest', 'Lyon']} ref={keepCanvas}>
      {({ data }) => <Line data={data} width={width} />}
    </SmallMultiples>
  )

  await show(render(1))
  const setLineOptions = vi.spyOn(listPlots()[0]!.children[1] as unknown as LineMark, 'setOptions')

  await show(render(1))
  expect(setLineOptions).not.toHaveBeenCalled()

  await show(render(3))
  expect(setLineOptions).toHaveBeenCalledExactlyOnceWith({ width: 3 })
})

it('follows the groups', async () => {
  await show(chart({}))
  const [brest] = listPlots()

  await show(chart({ names: ['Lyon', 'Nice', 'Brest'] }))
  expect(listPlots()).toHaveLength(3)
  expect(listPlots()).toContain(brest)
  expect(brest!.region).toMatchObject({ index: 2 })
})

it('gives each plot its own axis where asked', async () => {
  await show(chart({ shared: 'x' }))
  const [brest, lyon] = listPlots()

  expect(brest!.x).toBe(lyon!.x)
  expect(brest!.y).not.toBe(lyon!.y)
})

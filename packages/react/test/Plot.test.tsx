import type { Plot as PlotInstance } from '@plotkit/three'
import { act, type ReactNode, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Crosshair, Grid, Line, Plot, PlotCanvas, useAxisRange, useCursorValue, usePlot } from '../src/index.js'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const DATA = [1, 5, 2, 8]
let root: Root
let page: HTMLElement
let plot: PlotInstance | null = null

const keepPlot = (instance: PlotInstance | null): void => {
  if (instance !== null) plot = instance
}
const show = (content: ReactNode): Promise<void> => act(() => Promise.resolve(root.render(content)))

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

it('adds marks in the order they are written, also under StrictMode', async () => {
  await show(
    <StrictMode>
      <PlotCanvas>
        <Plot ref={keepPlot} x={[0, 3]} y={[0, 10]}>
          <Grid />
          <Line data={DATA} />
          <Crosshair />
        </Plot>
      </PlotCanvas>
    </StrictMode>,
  )

  expect(plot!.children.map(mark => mark.constructor.name)).toEqual(['GridMark', 'LineMark', 'CrosshairMark'])
  expect(page.querySelectorAll('canvas')).toHaveLength(1)
})

it('tells the plot only what changed between two renders', async () => {
  const chart = (width: number, end: number) => (
    <PlotCanvas>
      <Plot ref={keepPlot} x={[0, end]} y={[0, 10]} margin={{ left: 10 }}>
        <Line data={DATA} width={width} />
      </Plot>
    </PlotCanvas>
  )

  await show(chart(1, 3))
  const setPlotOptions = vi.spyOn(plot!, 'setOptions')
  const setLineOptions = vi.spyOn(plot!.children[0] as unknown as { setOptions(options: object): void }, 'setOptions')

  await show(chart(1, 3))
  expect(setPlotOptions).not.toHaveBeenCalled()
  expect(setLineOptions).not.toHaveBeenCalled()

  await show(chart(4, 30))
  expect(setPlotOptions).toHaveBeenCalledExactlyOnceWith({ x: [0, 30] })
  expect(setLineOptions).toHaveBeenCalledExactlyOnceWith({ width: 4 })
  expect(plot!.x.end).toBe(30)
})

it('takes a mark away with its component and disposes it', async () => {
  const chart = (hasLine: boolean) => (
    <PlotCanvas>
      <Plot ref={keepPlot} x={[0, 3]} y={[0, 10]}>
        {hasLine ? <Line data={DATA} /> : null}
      </Plot>
    </PlotCanvas>
  )

  await show(chart(true))
  const dispose = vi.spyOn(plot!.children[0] as unknown as { dispose(): void }, 'dispose')

  await show(chart(false))
  expect(plot!.children).toHaveLength(0)
  expect(dispose).toHaveBeenCalledOnce()
})

it('renders readers of a view and of the cursor when they move', async () => {
  const Reader = () => {
    const { x } = usePlot()
    const [start, end] = useAxisRange(x)
    const value = useCursorValue()

    return <output>{`${start} to ${end}, ${value === null ? 'nothing' : value.x}`}</output>
  }

  await show(
    <PlotCanvas>
      <Plot ref={keepPlot} x={[0, 100]} y={[0, 10]}>
        <Reader />
      </Plot>
    </PlotCanvas>,
  )
  expect(page.querySelector('output')!.textContent).toBe('0 to 100, nothing')

  act(() => {
    plot!.x.setRange(20, 40)
    plot!.cursor.moveTo(25, 1)
  })
  expect(page.querySelector('output')!.textContent).toBe('20 to 40, 25')
})

it('says where a mark must be', async () => {
  await expect(show(<Line data={DATA} />)).rejects.toThrow('must sit inside <Plot>')
})

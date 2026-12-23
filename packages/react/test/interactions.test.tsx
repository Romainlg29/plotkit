import { createDefaultInteractions } from '@plotkit/core'
import type { Plot as PlotInstance } from '@plotkit/three'
import { act, type ReactNode, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Axes, Chart, DefaultInteractions, KeyRead, KeyReset, Line, useAxisView, useNearestSample, WheelZoom } from '../src/index.js'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const DATA = [1, 5, 2, 8]
let root: Root
let page: HTMLElement
let plot: PlotInstance | null = null

const keepPlot = (instance: PlotInstance | null): void => {
  if (instance !== null) plot = instance
}
const show = (content: ReactNode): Promise<void> => act(() => Promise.resolve(root.render(content)))
const readInteractions = (): string[] => plot!.interactions.map(interaction => interaction.constructor.name)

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

it('replaces the default interactions with the ones written in the plot, and gives them back', async () => {
  const chart = (hasOwn: boolean) => (
    <StrictMode>
      <Chart ref={keepPlot}>
        <Line data={DATA} />
        {hasOwn ? <WheelZoom axes="x" keys="Shift" /> : null}
        {hasOwn ? <KeyReset press="r" /> : null}
      </Chart>
    </StrictMode>
  )
  const defaults = createDefaultInteractions().map(interaction => interaction.constructor.name)

  await show(chart(false))
  expect(readInteractions()).toEqual(defaults)

  await show(chart(true))
  expect(readInteractions()).toEqual(['WheelZoom', 'KeyReset'])

  await show(chart(false))
  expect(readInteractions()).toEqual(defaults)
})

it('binds an interaction to another key without making it again', async () => {
  const chart = (keys: string) => (
    <Chart ref={keepPlot}>
      <WheelZoom keys={keys} />
    </Chart>
  )

  await show(chart('Shift'))
  const [before] = plot!.interactions

  await show(chart('z'))
  expect(plot!.interactions[0]).toBe(before)
  expect(before).toHaveProperty('options.keys', 'z')
})

it('keeps the default interactions beside others', async () => {
  await show(
    <Chart ref={keepPlot}>
      <DefaultInteractions axes="x" wheelKeys="Mod" />
      <KeyReset />
    </Chart>,
  )

  expect(readInteractions()).toEqual([...createDefaultInteractions().map(({ constructor }) => constructor.name), 'KeyReset'])
})

it('fits the axes to what every chart of a shared view draws', async () => {
  const plots = new Set<PlotInstance>()
  const keepPlots = (instance: PlotInstance | null) => {
    if (instance !== null) plots.add(instance)

    return () => {
      plots.delete(instance!)
    }
  }
  // What a frame does before it draws
  const readEnd = (): number => {
    for (const each of plots) each.prepare()

    return [...plots][0]!.x.domain[1]
  }

  const Linked = ({ hasSecond }: { hasSecond: boolean }) => {
    const x = useAxisView()

    return (
      <>
        <Chart ref={keepPlots} x={x}>
          <Axes />
          <Line data={DATA} />
        </Chart>
        {hasSecond ? (
          <Chart ref={keepPlots} x={x}>
            <Line data={{ x: [0, 40], y: [0, 1] }} />
          </Chart>
        ) : null}
      </>
    )
  }

  await show(<Linked hasSecond={false} />)
  expect(readEnd()).toBeLessThan(10)

  await show(<Linked hasSecond />)
  expect(readEnd()).toBeGreaterThanOrEqual(40)

  await show(<Linked hasSecond={false} />)
  expect(readEnd()).toBeLessThan(10)
})

it('names a mark, and reads it with keys', async () => {
  await show(
    <Chart ref={keepPlot} label="Load">
      <Line data={DATA} name="Load" />
      <DefaultInteractions />
      <KeyRead next="j" />
    </Chart>,
  )
  expect(readInteractions()).toContain('KeyRead')
  expect(plot!.interactions.at(-1)!.readingHint).toMatch(/arrow keys/)
  expect(plot!.children[0]!.name).toBe('Load')
})

it('names the sample closest to the pointer', async () => {
  const Readout = () => {
    const sample = useNearestSample(DATA)

    return <output>{sample === null ? 'none' : `${sample.index}: ${sample.y}`}</output>
  }

  await show(
    <Chart ref={keepPlot}>
      <Line data={DATA} />
      <Readout />
    </Chart>,
  )
  expect(page.querySelector('output')!.textContent).toBe('none')

  await act(() => Promise.resolve(plot!.cursor.moveTo(1.1, 0)))
  expect(page.querySelector('output')!.textContent).toBe('1: 5')
})

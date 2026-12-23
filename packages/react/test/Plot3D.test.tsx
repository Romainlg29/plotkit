import { createOrbitInteractions } from '@plotkit/core'
import type { Plot3D as Plot3DInstance } from '@plotkit/three'
import { act, type ReactNode, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { Anchor, Axes3D, Chart3D, DefaultInteractions, KeyOrbit, Scatter3D, Tooltip, useHit, useOrbitView } from '../src/index.js'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const POINTS = [
  [5, 5, 5],
  [2, 8, 1],
] as const
const LIMITS = { x: [0, 10], y: [0, 10], z: [0, 10], ink: '#000000' } as const
let root: Root
let page: HTMLElement
let plot: Plot3DInstance | null = null

const keepPlot = (instance: Plot3DInstance | null): void => {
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

it('adds marks in order, and turns by default', async () => {
  await show(
    <StrictMode>
      <Chart3D ref={keepPlot} {...LIMITS}>
        <Axes3D />
        <Scatter3D data={POINTS} />
      </Chart3D>
    </StrictMode>,
  )

  expect(plot!.children.map(mark => mark.constructor.name)).toEqual(['Axes3DMark', 'Scatter3DMark'])
  expect(plot!.interactions.map(({ constructor }) => constructor.name)).toEqual(createOrbitInteractions().map(({ constructor }) => constructor.name))
})

it('keeps what a 3D plot does next to interactions of the app', async () => {
  await show(
    <Chart3D ref={keepPlot} {...LIMITS}>
      <DefaultInteractions />
      <KeyOrbit left="a" />
    </Chart3D>,
  )

  expect(plot!.interactions.map(({ constructor }) => constructor.name)).toEqual([
    ...createOrbitInteractions().map(({ constructor }) => constructor.name),
    'KeyOrbit',
  ])
})

it('shows what is pointed at in a tooltip, and HTML at a point of space', async () => {
  const Name = () => <b>{['first', 'second'][useHit()?.index ?? -1] ?? 'none'}</b>
  const Shared = () => (
    <Chart3D ref={keepPlot} {...LIMITS} orbit={useOrbitView({ azimuthDegrees: 80 })}>
      <Scatter3D data={POINTS} />
      <Tooltip>
        <Name />
      </Tooltip>
      <Anchor x={2} y={8} z={1}>
        <i>pin</i>
      </Anchor>
      <Anchor x={2} y={8} z={11}>
        <i>out</i>
      </Anchor>
    </Chart3D>
  )

  await show(<Shared />)
  expect(plot!.orbit.azimuthDegrees).toBe(80)
  await act(async () => {
    plot!.setSize(400, 300)
    plot!.prepare()
    plot!.pointAt(...plot!.toPixels(2, 8, 1), false)
    await Promise.resolve()
  })
  expect(page.querySelector('b')!.textContent).toBe('second')
  expect([...page.querySelectorAll('i')].map(({ parentElement }) => parentElement!.style.visibility)).toEqual(['visible', 'hidden'])
})

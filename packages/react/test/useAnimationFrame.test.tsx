import { type FrameCallback, PlotCanvas as PlotCanvasInstance } from '@plotkit/three'
import { act, type ReactNode, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { type AnimationFrameOptions, PlotCanvas, useAnimationFrame } from '../src/index.js'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

/** The callbacks on the canvas: there is no GPU here to call them. */
const callbacks = new Set<FrameCallback>()
let root: Root

const show = (content: ReactNode): Promise<void> => act(() => Promise.resolve(root.render(content)))
const showFrame = (deltaSeconds: number): void => {
  for (const callback of callbacks) callback(0, deltaSeconds)
}

const Animated = ({ callback, ...options }: AnimationFrameOptions & { callback: FrameCallback }) => {
  useAnimationFrame(callback, options)

  return null
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(PlotCanvasInstance.prototype, 'onFrame').mockImplementation(callback => {
    callbacks.add(callback)

    return () => callbacks.delete(callback)
  })
  root = createRoot(document.createElement('div'))
})

afterEach(async () => {
  await act(() => Promise.resolve(root.unmount()))
  vi.restoreAllMocks()
})

it('calls the latest callback, and subscribes once', async () => {
  const [first, second] = [vi.fn(), vi.fn()]
  const chart = (callback: FrameCallback) => (
    <StrictMode>
      <PlotCanvas>
        <Animated callback={callback} />
      </PlotCanvas>
    </StrictMode>
  )

  await show(chart(first))
  const [subscribed] = callbacks

  await show(chart(second))
  expect([...callbacks]).toEqual([subscribed])
  showFrame(0.5)
  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledExactlyOnceWith(0.5, 0.5)
  await show(null)
  expect(callbacks.size).toBe(0)
})

it('pauses, and goes on from the same time', async () => {
  const callback = vi.fn()
  const chart = (enabled: boolean) => (
    <PlotCanvas>
      <Animated callback={callback} enabled={enabled} />
    </PlotCanvas>
  )

  await show(chart(true))
  showFrame(0.5)
  await show(chart(false))
  expect(callbacks.size).toBe(0)
  await show(chart(true))
  showFrame(0)
  expect(callback).toHaveBeenLastCalledWith(0.5, 0)
})

it('says where it belongs when there is no canvas around it', async () => {
  await expect(show(<Animated callback={vi.fn()} />)).rejects.toThrow('must sit inside <Chart> or <PlotCanvas>')
})

it('keeps its rate and its time through a pause', async () => {
  const callback = vi.fn()
  const chart = (enabled: boolean) => (
    <PlotCanvas>
      <Animated callback={callback} fps={30} enabled={enabled} />
    </PlotCanvas>
  )

  await show(chart(false))
  expect(PlotCanvasInstance.prototype.onFrame).not.toHaveBeenCalled()
  await show(chart(true))
  showFrame(0.5)
  await show(chart(false))
  expect(callbacks.size).toBe(0)
  await show(chart(true))
  expect(PlotCanvasInstance.prototype.onFrame).toHaveBeenLastCalledWith(expect.any(Function), { fps: 30 })
  showFrame(0)
  expect(callback).toHaveBeenLastCalledWith(0.5, 0)
})

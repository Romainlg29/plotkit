import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { FrameLoop } from '../src/rendering/FrameLoop.js'
import { cancelFrame, scheduleFrame } from '../src/rendering/frameScheduler.js'

/** What the page asked its next frame for, by request. */
const requests = new Map<number, FrameRequestCallback>()
const loops: FrameLoop[] = []
let requestCount = 0

const showFrame = (milliseconds: number): void => {
  const callbacks = [...requests.values()]

  requests.clear()
  for (const callback of callbacks) callback(milliseconds)
}

const createLoop = (): FrameLoop => {
  const loop = new FrameLoop()

  loop.setCanDraw(true)
  loops.push(loop)

  return loop
}

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    requestCount++
    requests.set(requestCount, callback)

    return requestCount
  })
  vi.stubGlobal('cancelAnimationFrame', (request: number) => requests.delete(request))
})

afterEach(() => {
  for (const loop of loops.splice(0)) loop.setCanDraw(false)

  showFrame(0)
  vi.unstubAllGlobals()
})

it('counts seconds from the first frame of each callback', () => {
  const loop = createLoop()
  const first = vi.fn()
  const second = vi.fn()

  loop.add(first)
  showFrame(5000)
  showFrame(5050)
  loop.add(second)
  showFrame(5100)

  expect(first.mock.calls).toEqual([
    [0, 0],
    [0.05, 0.05],
    [0.1, 0.05],
  ])
  expect(second.mock.calls).toEqual([[0, 0]])
})

it('draws what a callback changed in the same frame, once, on every canvas', () => {
  const loop = createLoop()
  const order: string[] = []
  const canvases = [{ render: () => order.push('first canvas') }, { render: () => order.push('second canvas') }]

  loop.add(() => {
    order.push('callback')
    for (const canvas of canvases) scheduleFrame(canvas)
  })
  showFrame(0)
  expect(order).toEqual(['callback', 'first canvas', 'second canvas'])
  expect(requests.size).toBe(1)
})

it('asks for no frame while nothing is to be called', () => {
  const loop = createLoop()

  expect(requests.size).toBe(0)
  const stop = loop.add(vi.fn())

  expect(requests.size).toBe(1)
  loop.setCanDraw(false)
  expect(requests.size).toBe(0)
  loop.setCanDraw(true)
  expect(requests.size).toBe(1)
  stop()
  expect(requests.size).toBe(0)
})

it('keeps the frame of a canvas when an animation stops', () => {
  const canvas = { render: vi.fn() }
  const stop = createLoop().add(vi.fn())

  scheduleFrame(canvas)
  stop()
  showFrame(0)
  expect(canvas.render).toHaveBeenCalledOnce()
  cancelFrame(canvas)
})

it('goes on from where it was after a pause or a hidden tab', () => {
  const loop = createLoop()
  const callback = vi.fn()

  loop.add(callback)
  showFrame(0)
  showFrame(50)
  loop.setCanDraw(false)
  loop.setCanDraw(true)
  showFrame(60_000)
  expect(callback).toHaveBeenLastCalledWith(0.05, 0)
  // The tab was hidden for a minute
  showFrame(120_000)
  expect(callback).toHaveBeenLastCalledWith(expect.closeTo(0.15), 0.1)
})

it('keeps drawing when a callback throws, and reports the error', () => {
  const report = vi.fn()

  vi.stubGlobal('reportError', report)
  const loop = createLoop()
  const next = vi.fn()
  const error = new Error('broken')

  loop.add(() => {
    throw error
  })
  loop.add(next)
  showFrame(0)
  expect(report).toHaveBeenCalledExactlyOnceWith(error)
  expect(next).toHaveBeenCalledOnce()
})

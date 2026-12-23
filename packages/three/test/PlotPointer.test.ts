import { afterEach, expect, it, vi } from 'vitest'

import { Plot } from '../src/Plot.js'
import { PlotPointer } from '../src/PlotPointer.js'

const pointers: PlotPointer[] = []

// Test files share a page, and a pointer left on it would take the keys of the next file
afterEach(() => {
  for (const pointer of pointers.splice(0)) pointer.dispose()
})

const createPointer = () => {
  const element = document.createElement('div')
  const plot = new Plot({ x: [0, 100], y: [0, 100] })

  plot.setSize(100, 100)
  plot.prepare()
  const pointer = new PlotPointer({
    element,
    listPlots: () => [{ plot, left: 0, top: 0 }],
    findPlot: (x, y) => (x >= 0 && x < 100 && y >= 0 && y < 100 ? { plot, left: 0, top: 0 } : null),
  })

  pointers.push(pointer)
  const send = (type: string, offsetX: number, offsetY: number): void => {
    const event = new MouseEvent(type)

    element.dispatchEvent(Object.assign(event, { pointerId: 1, isPrimary: true, pointerType: 'mouse' }, defineOffsets(event, offsetX, offsetY)))
  }

  plot.x.setRange(20, 60)
  plot.prepare()

  return { plot, pointer, send }
}

const defineOffsets = (event: Event, offsetX: number, offsetY: number): object => {
  Object.defineProperties(event, { offsetX: { value: offsetX }, offsetY: { value: offsetY } })

  return {}
}

it('moves the cursor to the values under the pointer, and clears it when the pointer leaves', () => {
  const { plot, send } = createPointer()

  send('pointermove', 50, 25)
  expect(plot.cursor).toMatchObject({ active: true, x: 40, y: 75, source: plot })
  send('pointerleave', 200, 25)
  expect(plot.cursor.active).toBe(false)
})

it('keeps the value under a still pointer when the view moves', () => {
  const { plot, pointer, send } = createPointer()

  send('pointermove', 50, 25)
  plot.x.setRange(0, 40)
  pointer.refresh()
  expect(plot.cursor.x).toBe(20)
})

it('tells a click from a drag', () => {
  const { plot, send } = createPointer()
  const onClick = vi.fn()

  plot.addEventListener('plotclick', onClick)
  send('pointerdown', 50, 50)
  send('pointerup', 52, 50)
  send('pointerdown', 50, 50)
  send('pointerup', 80, 50)
  expect(onClick).toHaveBeenCalledOnce()
})

it('pans, unless a listener captured the pointer to drag something itself', () => {
  const { plot, send } = createPointer()
  const moves: number[] = []

  send('pointerdown', 50, 50)
  send('pointermove', 60, 50)
  send('pointerup', 60, 50)
  expect(plot.x.start).toBeCloseTo(16)

  plot.addEventListener('plotpointerdown', event => event.capture())
  plot.addEventListener('plotpointermove', event => moves.push(event.xPixels))
  send('pointerdown', 50, 50)
  // Past the plot's edge: it still has the pointer
  send('pointermove', 160, 50)
  send('pointerup', 160, 50)
  expect(plot.x.start).toBeCloseTo(16)
  expect(moves).toEqual([160])
})

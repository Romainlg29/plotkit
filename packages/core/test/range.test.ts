// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest'

import { AxisView, DragRange, type DragRangeOptions, InteractionArea, InteractionController } from '../src/index.js'

let controller: InteractionController | null = null

afterEach(() => controller?.dispose())

/** One pixel per value: the range of the view starts at its value. */
const createSlider = (view: AxisView, options: Partial<DragRangeOptions> = {}) => {
  const element = document.createElement('div')
  const whole = () => new AxisView({ domain: [0, 100] })
  const area = new InteractionArea({ x: whole(), y: whole(), left: 0, top: 0, right: 100, bottom: 100 })
  const target = { area, interactions: [new DragRange({ view, ...options })] }

  controller = new InteractionController({ element, findTarget: () => target, findFocused: () => target })
  const send = (type: string, offsetX: number, offsetY = 50): void => {
    element.dispatchEvent(Object.assign(new Event(type), { offsetX, offsetY, pointerId: 1, pointerType: 'mouse', button: 0 }))
  }
  const drag = (from: number, to: number): void => {
    send('pointerdown', from)
    send('pointermove', to)
    send('pointerup', to)
  }

  return { element, send, drag }
}

const createView = (start: number, end: number, maximumZoom = 1e6): AxisView => {
  const view = new AxisView({ domain: [0, 100], maximumZoom })

  view.setRange(start, end)

  return view
}
const expectRange = (view: AxisView, start: number, end: number): void => {
  expect(view.start).toBeCloseTo(start)
  expect(view.end).toBeCloseTo(end)
}

it('moves one edge, by as much as the pointer, and leaves the other', () => {
  const view = createView(20, 60)
  const { drag } = createSlider(view)

  drag(62, 82)
  expectRange(view, 20, 80)
  drag(19, 9)
  expectRange(view, 10, 80)
  drag(80, 400)
  expectRange(view, 10, 100)
})

it('never turns the range around, nor moves the still edge at the closest zoom', () => {
  const view = createView(20, 60)

  createSlider(view).drag(60, 5)
  expectRange(view, 20, 21)
  controller!.dispose()

  const limited = createView(20, 60, 5)

  createSlider(limited).drag(60, 25)
  expectRange(limited, 20, 40)
})

it('moves the range, within the data and back under the pointer', () => {
  const view = createView(20, 60)
  const { send } = createSlider(view)

  send('pointerdown', 40)
  send('pointermove', 50)
  expectRange(view, 30, 70)
  send('pointermove', 100)
  expectRange(view, 60, 100)
  send('pointermove', 50)
  expectRange(view, 30, 70)
})

it('brings the range to a press outside, and undoes a drag on Escape', () => {
  const view = createView(10, 30)
  const { send } = createSlider(view)

  send('pointerdown', 70)
  expectRange(view, 60, 80)
  send('pointermove', 75)
  expectRange(view, 65, 85)
  globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' }))
  expectRange(view, 10, 30)
})

it('still moves a range too narrow for its handles', () => {
  const view = createView(50, 56)

  createSlider(view).drag(53, 63)
  expectRange(view, 60, 66)
})

it('works on an axis that goes up', () => {
  const view = createView(20, 60)
  const { send } = createSlider(view, { axis: 'y' })

  // 60 is 40 pixels from the top
  send('pointerdown', 50, 40)
  send('pointermove', 50, 20)
  expectRange(view, 20, 80)
})

it('answers to keys and to a double click, and says what a press does', () => {
  const view = createView(20, 60)
  const { element, send } = createSlider(view)
  const press = (key: string): boolean => globalThis.dispatchEvent(new KeyboardEvent('keydown', { key, code: key }))

  for (const [x, cursor] of [
    [20, 'ew-resize'],
    [40, 'grab'],
    [90, 'pointer'],
  ] as const) {
    send('pointermove', x)
    expect(element.style.cursor).toBe(cursor)
  }

  press('ArrowRight')
  expectRange(view, 24, 64)
  press('+')
  expectRange(view, 28, 60)
  send('dblclick', 40)
  expectRange(view, 0, 100)
})

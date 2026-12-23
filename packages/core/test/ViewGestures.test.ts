// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'

import { AxisView, ViewGestures, type GestureOptions } from '../src/index.js'

const createPlot = (gestures: GestureOptions = {}) => {
  const element = document.createElement('div')
  const target = { x: new AxisView({ domain: [0, 100] }), y: new AxisView({ domain: [0, 100] }), left: 50, top: 0, right: 150, bottom: 100, gestures }

  target.x.setRange(40, 60)
  target.y.setRange(40, 60)
  const controller = new ViewGestures({ element, findTarget: () => target })
  const send = (type: string, offsetX: number, offsetY: number, properties: object = {}): Event => {
    const event = new Event(type, { cancelable: true })

    Object.assign(event, { offsetX, offsetY, pointerId: 1, pointerType: 'touch', button: 0, deltaX: 0, deltaY: 0, deltaMode: 0, ...properties })
    element.dispatchEvent(event)

    return event
  }

  return { ...target, controller, send }
}

describe('ViewGestures', () => {
  it('moves the data with the pointer', () => {
    const { x, y, send } = createPlot()

    send('pointerdown', 100, 50)
    send('pointermove', 110, 60)
    expect(x.start).toBeCloseTo(38)
    expect(y.start).toBeCloseTo(42)
    send('pointerup', 110, 60)
    send('pointermove', 150, 90)
    expect(x.start).toBeCloseTo(38)
  })

  it('moves only the axis whose labels are dragged', () => {
    const { x, y, send } = createPlot()

    send('pointerdown', 10, 50)
    send('pointermove', 30, 60)
    expect([x.start, x.end]).toEqual([40, 60])
    expect(y.start).toBeCloseTo(42)
  })

  it('zooms around the wheel, on one axis while its key is held', () => {
    const { x, y, send } = createPlot({ zoomKeys: { x: 'alt' } })
    const event = send('wheel', 75, 50, { deltaY: -100, altKey: true })

    expect(event.defaultPrevented).toBe(true)
    expect(x.fromFraction(0.25)).toBeCloseTo(45)
    expect(x.zoom).toBeGreaterThan(5)
    expect(y.zoom).toBeCloseTo(5)
  })

  it('leaves the wheel to the page unless Control is held, when asked', () => {
    const { x, send } = createPlot({ wheel: 'with-control' })

    expect(send('wheel', 75, 50, { deltaY: -100 }).defaultPrevented).toBe(false)
    expect(x.zoom).toBeCloseTo(5)
    send('wheel', 75, 50, { deltaY: -10, ctrlKey: true })
    expect(x.zoom).toBeGreaterThan(5)
  })

  it('zooms with two fingers around their middle', () => {
    const { x, send } = createPlot()

    send('pointerdown', 90, 50, { pointerId: 1 })
    send('pointerdown', 110, 50, { pointerId: 2 })
    send('pointermove', 120, 50, { pointerId: 2 })
    send('pointermove', 80, 50, { pointerId: 1 })
    expect(x.zoom).toBeCloseTo(10)
    expect(x.fromFraction(0.5)).toBeCloseTo(50)
  })

  it('shows everything after a double click, and nothing happens once disposed', () => {
    const { x, controller, send } = createPlot()

    send('dblclick', 100, 50)
    expect([x.start, x.end]).toEqual([0, 100])
    controller.dispose()
    x.setRange(40, 60)
    send('dblclick', 100, 50)
    expect(x.start).toBe(40)
  })
})

// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  AxisView,
  createDefaultInteractions,
  createOrbitInteractions,
  DragOrbit,
  DragPan,
  DragSelect,
  DragZoom,
  Interaction,
  InteractionArea,
  InteractionController,
  KeyOrbit,
  KeyPan,
  KeyRead,
  KeyReset,
  KeyZoom,
  OrbitView,
  readTouchAction,
  type ValueReader,
  WheelPan,
  WheelZoom,
} from '../src/index.js'

const controllers: InteractionController[] = []

const createPlot = (interactions: readonly Interaction[] = createDefaultInteractions(), orbit: OrbitView | null = null) => {
  const element = document.createElement('div')
  const showSelection = vi.fn()
  const x = new AxisView({ domain: [0, 100] })
  const y = new AxisView({ domain: [0, 100] })
  const area = new InteractionArea({ x, y, left: 50, top: 0, right: 150, bottom: 100, showSelection, ...(orbit !== null && { orbit }) })

  x.setRange(40, 60)
  y.setRange(40, 60)
  const controller = new InteractionController({ element, findTarget: () => ({ area, interactions }), findFocused: () => ({ area, interactions }) })

  controllers.push(controller)
  const send = (type: string, offsetX: number, offsetY: number, properties: object = {}): Event => {
    const event = new Event(type, { cancelable: true })

    Object.assign(event, { offsetX, offsetY, pointerId: 1, pointerType: 'touch', button: 0, deltaX: 0, deltaY: 0, deltaMode: 0, ...properties })
    element.dispatchEvent(event)

    return event
  }

  return { x, y, controller, showSelection, send }
}

const press = (key: string, properties: object = {}): KeyboardEvent => {
  const code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key
  const event = new KeyboardEvent('keydown', { key, code, cancelable: true, ...properties })

  globalThis.dispatchEvent(event)

  return event
}
const release = (key: string): void => {
  globalThis.dispatchEvent(new KeyboardEvent('keyup', { key, code: `Key${key.toUpperCase()}` }))
}

afterEach(() => {
  for (const controller of controllers.splice(0)) controller.dispose()
})

describe('without any interaction chosen', () => {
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

  it('zooms around the wheel', () => {
    const { x, send } = createPlot()
    const event = send('wheel', 75, 50, { deltaY: -100 })

    expect(event.defaultPrevented).toBe(true)
    expect(x.fromFraction(0.25)).toBeCloseTo(45)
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

describe('keys held', () => {
  it('leaves the wheel to the page until its modifier is held', () => {
    const { x, send } = createPlot([new WheelZoom({ keys: 'Alt' })])

    expect(send('wheel', 75, 50, { deltaY: -100 }).defaultPrevented).toBe(false)
    expect(x.zoom).toBeCloseTo(5)
    expect(send('wheel', 75, 50, { deltaY: -100, altKey: true }).defaultPrevented).toBe(true)
    expect(x.zoom).toBeGreaterThan(5)
  })

  it('takes any letter, for as long as it is down', () => {
    const { x, send } = createPlot([new WheelZoom({ keys: 'z' })])

    press('z')
    send('wheel', 100, 50, { deltaY: -100 })
    const { zoom } = x

    expect(zoom).toBeGreaterThan(5)
    release('z')
    send('wheel', 100, 50, { deltaY: -100 })
    expect(x.zoom).toBe(zoom)
  })

  it('prefers the interaction that needs the most keys', () => {
    const { x, y, send } = createPlot([new WheelZoom(), new WheelZoom({ axes: 'x', keys: ['Shift', 'q'] }), new WheelPan({ axes: 'y', keys: 'Shift+Alt' })])

    // Browsers send a wheel with Shift held sideways
    send('wheel', 100, 50, { deltaX: -100, shiftKey: true })
    expect(x.zoom).toBeGreaterThan(5)
    expect(y.zoom).toBeCloseTo(5)
    const { start } = y

    send('wheel', 100, 50, { deltaY: 10, shiftKey: true, altKey: true })
    expect(y.start).not.toBe(start)
    expect(y.zoom).toBeCloseTo(5)
  })

  it('says how to write a key it cannot read', () => {
    expect(() => createPlot([new WheelZoom({ keys: '' })]).send('wheel', 100, 50)).toThrow('names no key')
  })
})

describe('keys pressed', () => {
  it('zoom, pan and reset the plot under the pointer', () => {
    const { x, y, send } = createPlot([
      new KeyZoom({ zoomIn: 'i', zoomOut: 'o', axes: 'x' }),
      new KeyPan({ left: 'a', step: 0.5 }),
      new KeyReset({ press: 'r' }),
    ])

    expect(press('i').defaultPrevented).toBe(false)
    expect(x.zoom).toBeCloseTo(5)

    send('pointermove', 100, 50, { pointerType: 'mouse' })
    expect(press('i').defaultPrevented).toBe(true)
    expect(x.zoom).toBeCloseTo(6.25)
    expect(y.zoom).toBeCloseTo(5)
    press('o')
    expect(x.zoom).toBeCloseTo(5)
    press('a')
    expect(x.start).toBeCloseTo(30)
    press('r')
    expect(x.zoom).toBe(1)
  })

  it('are left to the browser with a modifier they do not ask for', () => {
    const { x, send } = createPlot([new KeyReset({ press: 'r' })])

    send('pointermove', 100, 50, { pointerType: 'mouse' })
    expect(press('r', { ctrlKey: true }).defaultPrevented).toBe(false)
    expect(x.zoom).toBeCloseTo(5)
  })
})

describe('keys that read', () => {
  const createReader = () => ({ read: vi.fn(() => true), stop: vi.fn(() => true) })
  const pressOn = (interaction: KeyRead, key: string, reader: ValueReader | null): boolean => {
    const view = new AxisView({ domain: [0, 1] })
    const area = new InteractionArea({ x: view, y: view, left: 0, top: 0, right: 1, bottom: 1, reader })

    return interaction.keyDown(new KeyboardEvent('keydown', { key }), area)
  }

  it('ask for the move of the key, and leave the others', () => {
    const reader = createReader()
    const interaction = new KeyRead({ next: 'j', nextSeries: [] })

    expect(pressOn(interaction, 'j', reader)).toBe(true)
    expect(pressOn(interaction, 'End', reader)).toBe(true)
    expect(reader.read.mock.calls.map(([move]: unknown[]) => move)).toEqual(['next', 'last'])
    expect(pressOn(interaction, 'ArrowRight', reader)).toBe(false)
    expect(pressOn(interaction, 'ArrowDown', reader)).toBe(false)
    expect(pressOn(interaction, 'Escape', reader)).toBe(true)
    expect(reader.stop).toHaveBeenCalledOnce()
  })

  it('do nothing where there is nothing to read', () => {
    expect(pressOn(new KeyRead(), 'ArrowRight', null)).toBe(false)
  })
})

describe('drags', () => {
  it('zooms into the box drawn, and shows it meanwhile', () => {
    const { x, y, showSelection, send } = createPlot([new DragZoom()])

    send('pointerdown', 75, 25)
    send('pointermove', 125, 75)
    expect(showSelection).toHaveBeenLastCalledWith({ x: [45, 55], y: [45, 55] }, expect.toBeOneOf([undefined]))
    send('pointerup', 125, 75)
    expect(showSelection).toHaveBeenLastCalledWith(null)
    expect([x.start, x.end, y.start, y.end]).toEqual([45, 55, 45, 55])
  })

  it('selects a range for the app, but not for a click or after Escape', () => {
    const onSelect = vi.fn()
    const { send } = createPlot([new DragSelect({ axes: 'x', onSelect })])

    send('pointerdown', 75, 25)
    send('pointerup', 75, 25)
    send('pointerdown', 75, 25)
    send('pointermove', 100, 25)
    press('Escape')
    send('pointerup', 100, 25)
    expect(onSelect).not.toHaveBeenCalled()
    send('pointerdown', 100, 25)
    send('pointermove', 75, 25)
    send('pointerup', 75, 25)
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({ x: [45, 50], y: null })
  })

  it('answers to the button it is given, whose menu stays closed', () => {
    const { x, send } = createPlot([new DragPan({ button: 'right' })])

    send('pointerdown', 100, 50, { pointerType: 'mouse' })
    send('pointermove', 110, 50)
    send('pointerup', 110, 50)
    expect(x.start).toBe(40)
    expect(send('contextmenu', 100, 50).defaultPrevented).toBe(false)
    send('pointerdown', 100, 50, { pointerType: 'mouse', button: 2 })
    send('pointermove', 110, 50)
    send('pointerup', 110, 50)
    expect(x.start).toBeCloseTo(38)
    expect(send('contextmenu', 110, 50).defaultPrevented).toBe(true)
  })
})

it('runs an interaction of the app’s own', () => {
  class PressToMark extends Interaction {
    readonly marked: number[] = []

    override doubleClick(_event: MouseEvent, { area, x, y }: { area: InteractionArea; x: number; y: number }): boolean {
      this.marked.push(area.readValues(x, y)[0])

      return true
    }
  }

  const interaction = new PressToMark()
  const { x, send } = createPlot([interaction, ...createDefaultInteractions()])

  send('dblclick', 100, 50)
  expect(interaction.marked).toEqual([50])
  expect(x.start).toBe(40)
})

it('lets fingers scroll the page where no interaction needs them', () => {
  expect(readTouchAction([])).toBe('auto')
  expect(readTouchAction(createDefaultInteractions())).toBe('none')
  expect(readTouchAction(createDefaultInteractions({ axes: 'x' }))).toBe('pan-y')
  expect(readTouchAction([new WheelZoom(), new DragPan({ keys: 'Space' })])).toBe('pan-x pan-y')
})

describe('in a 3D plot', () => {
  it('turns with a drag, and moves with the right button', () => {
    const orbit = new OrbitView({ azimuthDegrees: 0, elevationDegrees: 0 })
    const { x, send } = createPlot(createOrbitInteractions(), orbit)

    send('pointerdown', 100, 50, { pointerType: 'mouse' })
    send('pointermove', 80, 60, { pointerType: 'mouse' })
    send('pointerup', 80, 60, { pointerType: 'mouse' })
    expect(orbit.azimuthDegrees).toBeGreaterThan(0)
    expect(orbit.elevationDegrees).toBeGreaterThan(0)
    expect(orbit.panX).toBe(0)

    const { azimuthDegrees } = orbit

    send('pointerdown', 100, 50, { pointerType: 'mouse', button: 2 })
    send('pointermove', 120, 40, { pointerType: 'mouse', button: 2 })
    send('pointerup', 120, 40, { pointerType: 'mouse', button: 2 })
    expect([orbit.panX, orbit.panY]).toEqual([0.2, 0.1])
    expect(orbit.azimuthDegrees).toBe(azimuthDegrees)
    expect([x.start, x.end]).toEqual([40, 60])
  })

  it('zooms with the wheel that flat plots use, and along one axis when told so', () => {
    const orbit = new OrbitView()
    const whole = createPlot([new WheelZoom()], orbit)

    whole.send('wheel', 100, 50, { deltaY: -200 })
    expect(orbit.zoom).toBeGreaterThan(1)
    expect(whole.x.end - whole.x.start).toBe(20)

    const { zoom } = orbit
    const along = createPlot([new WheelZoom({ axes: 'x' })], orbit)

    along.send('wheel', 100, 50, { deltaY: -200 })
    expect(orbit.zoom).toBe(zoom)
    expect(along.x.end - along.x.start).toBeLessThan(20)
    expect(along.y.end - along.y.start).toBe(20)
  })

  it('turns with the keys it is given', () => {
    const orbit = new OrbitView({ azimuthDegrees: 0, elevationDegrees: 0 })

    const { send } = createPlot([new KeyOrbit({ right: 'd', up: 'w', stepDegrees: 15 })], orbit)

    send('pointermove', 100, 50)
    press('d')
    press('w')
    press('x')
    expect([orbit.azimuthDegrees, orbit.elevationDegrees]).toEqual([15, 15])
  })

  it('leaves a flat plot to the other interactions', () => {
    const { x, send } = createPlot([new DragOrbit(), new DragPan()])

    send('pointerdown', 100, 50)
    send('pointermove', 110, 50)
    expect(x.start).toBeLessThan(40)
  })
})

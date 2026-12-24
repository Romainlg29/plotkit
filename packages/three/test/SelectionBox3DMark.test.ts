import { InteractionController, logarithmicScale } from '@plotkit/core'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Plot3D, type SelectionBox, SelectionBox3DMark, type SelectionBox3DMarkOptions } from '../src/index.js'

const START: SelectionBox = { x: [4, 6], y: [4, 6], z: [4, 6] }

const controllers: InteractionController[] = []

// All of them hear the keys of the page, which other test files press too
afterEach(() => {
  for (const controller of controllers.splice(0)) controller.dispose()
})

const createBox = (options: Partial<SelectionBox3DMarkOptions> = START, plotOptions: object = {}) => {
  const onChange = vi.fn<(box: SelectionBox) => void>()
  const onChangeEnd = vi.fn<(box: SelectionBox) => void>()
  const box = new SelectionBox3DMark({ onChange, onChangeEnd, ...options })
  const plot = new Plot3D({ x: [0, 10], y: [0, 10], z: [0, 10], orbit: { azimuthDegrees: 30, elevationDegrees: 30 }, ink: '#000000', ...plotOptions })

  plot.add(box, ...plot.createInteractions())
  plot.setSize(600, 500)
  plot.prepare()
  const element = document.createElement('div')
  const controller = new InteractionController({
    element,
    // The plot stands away from the corner of its canvas
    findTarget: () => ({ area: plot.createInteractionArea(20, 10), interactions: plot.interactions }),
  })

  controllers.push(controller)
  const send = (type: string, [x, y]: readonly [number, number], others: object = {}): void => {
    const event = new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, ...others })

    Object.defineProperties(event, { offsetX: { value: x + 20 }, offsetY: { value: y + 10 } })
    element.dispatchEvent(event)
  }
  const drag = (from: readonly [number, number], to: readonly [number, number]): void => {
    send('pointerdown', from)
    send('pointermove', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2])
    send('pointermove', to)
  }

  return { plot, box, element, send, drag, onChange, onChangeEnd }
}

const expectBox = (box: SelectionBox | undefined, expected: SelectionBox): void => {
  for (const axis of ['x', 'y', 'z'] as const) {
    expect(box?.[axis][0]).toBeCloseTo(expected[axis][0], 1)
    expect(box?.[axis][1]).toBeCloseTo(expected[axis][1], 1)
  }
}

describe('a selection box', () => {
  it('moves the side whose handle is dragged, along its axis', () => {
    type Place = readonly [x: number, y: number, z: number]
    const cases: readonly (readonly [Place, Place, SelectionBox])[] = [
      [[6, 5, 5], [8, 5, 5], { ...START, x: [4, 8] }],
      [[5, 4, 5], [5, 1, 5], { ...START, y: [1, 6] }],
      [[5, 5, 6], [5, 5, 9], { ...START, z: [4, 9] }],
    ]

    for (const [from, to, expected] of cases) {
      const { plot, drag, send, onChange, onChangeEnd } = createBox()
      const target = plot.toPixels(...to)

      drag(plot.toPixels(...from), target)
      expectBox(onChange.mock.lastCall?.[0], expected)
      expect(onChangeEnd).not.toHaveBeenCalled()
      send('pointerup', target)
      expect(onChangeEnd).toHaveBeenCalledTimes(1)
    }
  })

  it('stops at the walls, and before its other side', () => {
    const { plot, box, drag, send } = createBox()

    drag(plot.toPixels(6, 5, 5), plot.toPixels(25, 5, 5))
    send('pointerup', [0, 0])
    expect(box.shape.bounds.x[1]).toBeCloseTo(10)

    plot.prepare()
    drag(plot.toPixels(10, 5, 5), plot.toPixels(-5, 5, 5))
    expect(box.shape.bounds.x[1]).toBeCloseTo(4.05)
  })

  it('slides along the face that is pressed, and keeps its size', () => {
    const { plot, drag, onChange } = createBox({ x: [3, 7], y: [3, 7], z: START.z })

    // On the top, away from its handle
    drag(plot.toPixels(3.4, 3.4, 6), plot.toPixels(1.4, 4.4, 6))
    expectBox(onChange.mock.lastCall?.[0], { x: [1, 5], y: [4, 8], z: [4, 6] })
    // The side it did not move along is what was given
    expect(onChange.mock.lastCall?.[0].z).toBe(START.z)
  })
})

describe('a selection box beside the rest of its plot', () => {
  it('leaves the rest of the plot to turn, and says what a press would do', () => {
    const { plot, element, send, drag, onChange } = createBox({ x: [3, 7], y: [3, 7], z: START.z })
    const { azimuthDegrees } = plot.orbit

    send('pointermove', plot.toPixels(5, 5, 6))
    expect(element.style.cursor).toBe('grab')
    send('pointermove', plot.toPixels(3.4, 3.4, 6))
    expect(element.style.cursor).toBe('move')
    send('pointermove', [5, 5])
    expect(element.style.cursor).toBe('')
    drag([5, 5], [50, 5])
    expect(plot.orbit.azimuthDegrees).not.toBe(azimuthDegrees)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('goes back when the drag is taken away', () => {
    const { plot, box, drag, send, onChange } = createBox()

    drag(plot.toPixels(6, 5, 5), plot.toPixels(8, 5, 5))
    send('pointercancel', [0, 0])
    expect(box.shape.bounds).toEqual(START)
    expect(onChange.mock.lastCall?.[0]).toEqual(START)
  })

  it('starts as all of the axes it is given no range for, on scales of their own', () => {
    const { plot, box, drag, onChange } = createBox({ y: [2, 4] }, { x: { domain: [1, 10_000], scale: logarithmicScale } })

    expect(box.shape.bounds.x).toEqual([-Infinity, Infinity])
    drag(plot.toPixels(10_000, 3, 5), plot.toPixels(100, 3, 5))
    expect(onChange.mock.lastCall?.[0].x[0]).toBeCloseTo(1)
    expect(onChange.mock.lastCall?.[0].x[1]).toBeCloseTo(100, 0)
    expect(onChange.mock.lastCall?.[0]).toMatchObject({ y: [2, 4], z: [0, 10] })
  })

  it('is out of sight, and of reach, when the view leaves it', () => {
    const { plot, box, element, send } = createBox()

    plot.x.setRange(7, 10)
    plot.prepare()
    expect(box.children.every(mesh => !mesh.visible)).toBe(true)
    send('pointermove', plot.toPixels(8, 5, 5))
    expect(element.style.cursor).toBe('')
  })
})

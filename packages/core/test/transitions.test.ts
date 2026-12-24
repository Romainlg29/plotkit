import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AxisView, logarithmicScale, OrbitView, Transition } from '../src/index.js'
import { stubFrames } from './stubFrames.js'

let frames: ReturnType<typeof stubFrames>

beforeEach(() => {
  frames = stubFrames()
})

afterEach(() => {
  frames.restore()
})

const LINEAR = { seconds: 1, easing: 'linear' } as const

describe('Transition', () => {
  it('goes from 0 to exactly 1, then asks for no more frames', () => {
    const step = vi.fn()
    const transition = new Transition(step)

    transition.run(LINEAR)
    for (const milliseconds of [5000, 5250, 5999, 7000]) frames.show(milliseconds)

    expect(step.mock.calls.flat()).toEqual([0, 0.25, 0.999, 1])
    expect(transition.isRunning).toBe(false)
    expect(frames.pending).toBe(0)
  })

  it('goes straight to the end for a reader who wants less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const step = vi.fn()

    new Transition(step).run()

    expect(step.mock.calls).toEqual([[1]])
    expect(frames.pending).toBe(0)
  })

  it('refuses a time below zero', () => {
    expect(() => new Transition(() => {}).run({ seconds: -1 })).toThrow('0 or more')
  })
})

describe('AxisView with a transition', () => {
  it('glides to a new domain and ends exactly on it', () => {
    const view = new AxisView({ domain: [0, 10], transition: LINEAR })

    view.setDomain([0, 20])
    expect(view.domain).toEqual([0, 20])
    expect(view.end).toBe(10)
    frames.show(0)
    frames.show(500)
    expect(view.end).toBe(15)
    frames.show(1000)
    expect(view.end).toBe(20)
  })

  it('comes closer at an even pace, on any scale', () => {
    const view = new AxisView({ domain: [1, 1e6], scale: logarithmicScale, transition: LINEAR })

    view.zoomBy(16, 0, true)
    // `true` takes the usual time and pace
    frames.show(0)
    frames.show(200)
    expect(view.zoom).toBeCloseTo(4)
    frames.show(400)
    expect(view.zoom).toBeCloseTo(16)
    view.reset()
    frames.show(1000)
    frames.show(1500)
    expect(view.zoom).toBeCloseTo(4)
  })

  it('follows the hand at once, which ends a glide where it is', () => {
    const view = new AxisView({ domain: [0, 100], transition: LINEAR })

    view.setRange(0, 50)
    frames.show(0)
    frames.show(500)
    const { end, start } = view

    view.panBy(0.1)
    expect(view.start).toBeCloseTo(start + (end - start) * 0.1)
    frames.show(1000)
    expect(view.end - view.start).toBeCloseTo(end - start)
    expect(frames.pending).toBe(0)
  })

  it('adds up steps taken faster than it glides', () => {
    const view = new AxisView({ domain: [0, 100] })

    for (let press = 0; press < 3; press++) view.zoomBy(2, 0, LINEAR)

    frames.show(0)
    frames.show(1000)
    expect([view.start, view.end]).toEqual([0, 12.5])
  })

  it('stays with a domain that changes again on the way', () => {
    const view = new AxisView({ domain: [0, 10], transition: LINEAR })

    view.setDomain([0, 20])
    frames.show(0)
    frames.show(500)
    view.setDomain([0, 40])
    frames.show(600)
    frames.show(1600)
    expect([view.start, view.end, view.zoom]).toEqual([0, 40, 1])
  })
})

describe('OrbitView with a transition', () => {
  it('turns the short way around', () => {
    const orbit = new OrbitView({ azimuthDegrees: 350, transition: LINEAR })

    orbit.turnTo(10)
    frames.show(0)
    frames.show(500)
    expect(orbit.azimuthDegrees).toBe(0)
    frames.show(1000)
    expect(orbit.azimuthDegrees).toBe(10)
  })

  it('follows the hand at once', () => {
    const orbit = new OrbitView({ transition: true })

    orbit.turnBy(10)
    expect(orbit.azimuthDegrees).toBe(40)
  })
})

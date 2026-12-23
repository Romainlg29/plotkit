import { AxisView } from '@plotkit/core'
import { expect, it, vi } from 'vitest'

import { LineMark, Plot, RangeSliderMark } from '../src/index.js'

it('gives the plot its interaction in place of zoom and pan, and takes it back', () => {
  const plot = new Plot()
  const before = plot.interactions
  const slider = new RangeSliderMark({ view: new AxisView({ domain: [0, 10] }) })

  plot.add(slider)
  expect(plot.interactions).toEqual(slider.interactions)
  plot.remove(slider)
  expect(plot.interactions).toBe(before)
})

it('is drawn again when the view it shows moves, and follows another one', () => {
  const plot = new Plot().add(new LineMark({ data: [1, 2, 3] }))
  const first = new AxisView({ domain: [0, 2] })
  const second = new AxisView({ domain: [0, 2] })
  const slider = new RangeSliderMark({ view: first })
  const listener = vi.fn()

  plot.add(slider)
  slider.setOptions({ view: second })
  plot.prepare()
  plot.subscribe(listener)
  first.setRange(0, 1)
  expect(listener).not.toHaveBeenCalled()
  second.setRange(0, 1)
  expect(listener).toHaveBeenCalledOnce()
  expect(plot.x.end).toBe(2)
})

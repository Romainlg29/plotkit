import { AxisView, SampleSeries, viridis } from '@plotkit/core'
import type { InstancedBufferAttribute, InstancedBufferGeometry, Mesh } from 'three'
import { describe, expect, it } from 'vitest'

import { Plot, ScatterMark, type ScatterMarkOptions } from '../src/index.js'
import type { PlotMesh } from '../src/nodes/index.js'

const createScatter = (options: Partial<ScatterMarkOptions> = {}) => {
  const series = new SampleSeries({ capacity: 64 })
  const x = new AxisView({ domain: [0, 64], clamp: false })
  const mark = new ScatterMark({ data: series, fill: '#000000', ...options })
  const plot = new Plot({ x, y: [0, 1], margin: 0 }).add(mark)

  plot.setSize(640, 100)
  const readAttribute = (name: string): InstancedBufferAttribute =>
    ((mark.children[0] as Mesh).geometry as InstancedBufferGeometry).getAttribute(name) as InstancedBufferAttribute
  let sent = 0
  const send = (count: number): void => {
    for (let i = 0; i < count; i++) series.append(sent++, 0.5)

    plot.prepare()
  }

  return { mark, plot, readAttribute, send, x }
}

/** What the renderer does once it sent an attribute. */
const upload = (attribute: InstancedBufferAttribute): { start: number; count: number }[] => {
  const ranges = [...attribute.updateRanges]

  attribute.clearUpdateRanges()

  return ranges
}

describe('a scatter of a stream', () => {
  it('sends only the samples appended, in two parts where the room starts over', () => {
    const { readAttribute, send } = createScatter()

    send(60)
    expect(upload(readAttribute('center'))).toEqual([{ start: 0, count: 120 }])
    send(2)
    expect(upload(readAttribute('center'))).toEqual([{ start: 120, count: 4 }])
    send(5)
    expect(upload(readAttribute('center'))).toEqual([
      { start: 124, count: 4 },
      { start: 0, count: 6 },
    ])
  })

  it('loses no part while no frame is drawn', () => {
    const { readAttribute, send } = createScatter()

    send(64)
    upload(readAttribute('center'))
    for (let i = 0; i < 40; i++) send(1)

    const sent = new Set(upload(readAttribute('center')).flatMap(({ start, count }) => Array.from({ length: count }, (_value, i) => start + i)))

    expect(readAttribute('center').updateRanges).toHaveLength(0)
    for (let i = 0; i < 80; i++) expect(sent.has(i)).toBe(true)
  })

  it('finds a sample by its number after the oldest ones left', () => {
    const { mark, plot, send, x } = createScatter()

    send(100)
    x.setRange(36, 100)
    plot.prepare()
    expect(mark.findAt(...plot.toPixels(80, 0.5))).toBe(80)
    expect(mark.findAt(...plot.toPixels(38, 0.5))).toBe(38)
    expect(mark.findAt(0, 0)).toBeNull()
  })

  it('writes only the samples around a view much narrower than the stream, and finds them', () => {
    const { mark, plot, readAttribute, send, x } = createScatter()

    x.setRange(98, 99)
    send(100)
    expect(upload(readAttribute('center'))[0]!.count).toBeLessThan(10)
    expect(mark.findAt(...plot.toPixels(98, 0.5))).toBe(98)
    x.setRange(36, 100)
    plot.prepare()
    expect(upload(readAttribute('center'))).toEqual([{ start: 0, count: 128 }])
    expect(mark.findAt(...plot.toPixels(40, 0.5))).toBe(40)
  })

  it('gives sizes and colours to the samples in order, oldest first', () => {
    const sizes = Float32Array.from({ length: 64 }, (_value, i) => i)
    const fills = Uint8Array.from({ length: 256 }, (_value, i) => Math.floor(i / 4))
    const { readAttribute, send } = createScatter({ sizes, fills })

    send(74)
    expect(readAttribute('size').getX(10)).toBe(0)
    expect(readAttribute('size').getX(9)).toBe(63)
    expect(readAttribute('color').array[10 * 4]).toBe(0)
    expect(readAttribute('color').array[9 * 4]).toBe(63)
  })
})

describe('a scatter with values', () => {
  const show = (options: ScatterMarkOptions) => {
    const mark = new ScatterMark(options)
    const plot = new Plot({ x: [0, 10], y: [0, 1], margin: 0, ink: '#000000' }).add(mark)

    plot.setSize(100, 100)
    plot.prepare()
    const mesh = mark.children[0] as PlotMesh
    const values = mesh.geometry.getAttribute('value') as InstancedBufferAttribute

    return { mark, plot, mesh, values }
  }

  it('moves its filter and its colours without sending a sample', () => {
    const data = { x: [1, 5, 9], y: [0.5, 0.5, 0.5], values: [1000, 1010, 1020] }
    const { mark, plot, mesh, values } = show({ data, ramp: viridis })

    // Less the first one
    expect([...values.array.slice(0, 3)]).toEqual([0, 10, 20])
    expect(mesh.valueRange.toArray().slice(0, 2)).toEqual([0, 1 / 20])
    const { version } = values

    mark.setOptions({ filterRange: [1005, 1015], valueRange: [1000, 1100] })
    plot.prepare()
    expect(values.version).toBe(version)
    expect(mesh.valueRange.toArray()).toEqual([0, 0.01, 5, 15])
    expect(mark.findAt(50, 50)).toBe(1)
    expect(mark.findAt(90, 50)).toBeNull()
  })

  it('sends a stream only the values appended', () => {
    const series = new SampleSeries({ capacity: 64 })
    const send = (from: number, count: number): void => {
      const x = Array.from({ length: count }, (_value, i) => from + i)

      series.appendMany(x, x, x)
    }

    send(0, 60)
    const { plot, values } = show({ data: series, ramp: viridis, valueRange: [0, 64] })

    upload(values)
    send(60, 8)
    plot.prepare()
    expect(upload(values)).toEqual([
      { start: 60, count: 4 },
      { start: 0, count: 4 },
    ])
    expect(values.array[63]).toBe(63)
    expect(values.array[3]).toBe(67)
  })

  it('says what is missing', () => {
    expect(() => show({ data: [1, 2], ramp: viridis })).toThrow(/give it `values`/)
    expect(() => show({ data: [1, 2], ramp: viridis, values: [1] })).toThrow(/a value per sample: 2/)
  })
})

import { describe, expect, it } from 'vitest'

import { createRampTable, GridData, parseColor } from '../src/index.js'

describe('GridData', () => {
  it('scrolls up by a row, with empty cells for NaN', () => {
    const grid = new GridData({ columns: 2, rows: 2, values: [1, 2, 3, Number.NaN] })

    expect(grid.getValue(1, 1)).toBeNaN()
    grid.appendRow([5, 6])
    expect([grid.getValue(0, 0), grid.getValue(0, 1), grid.getValue(1, 1)]).toEqual([3, 5, 6])
    expect(() => grid.appendRow([1])).toThrow(/a row needs 2 values/)
  })
})

describe('colours', () => {
  it('reads every form of hexadecimal colour', () => {
    expect(parseColor('#f00')).toEqual([1, 0, 0, 1])
    expect(parseColor('#ff000080')[3]).toBeCloseTo(0.5, 2)
    expect(() => parseColor('nonsense')).toThrow(/not a CSS colour/)
  })

  it('blends a ramp from its first colour to its last', () => {
    expect([...createRampTable(['#000000', '#ffffff'], 3)]).toEqual([0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255])
  })
})

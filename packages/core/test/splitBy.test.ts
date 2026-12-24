import { describe, expect, expectTypeOf, it } from 'vitest'

import { splitBy } from '../src/index.js'

const ROWS = [
  { city: 'Lyon', load: 1 },
  { city: 'Brest', load: 2 },
  { city: 'Lyon', load: 3 },
]

describe('splits rows', () => {
  it('by a field, in the order the names come', () => {
    expect(splitBy(ROWS, 'city')).toEqual([
      { name: 'Lyon', indices: [0, 2], data: [ROWS[0], ROWS[2]] },
      { name: 'Brest', indices: [1], data: [ROWS[1]] },
    ])
  })

  it('by a function', () => {
    const groups = splitBy(ROWS, ({ load }) => load % 2)

    expectTypeOf(groups[0]!.data).toEqualTypeOf<readonly { city: string; load: number }[]>()
    expect(groups.map(({ name, data }) => [name, data.length])).toEqual([
      ['1', 2],
      ['0', 1],
    ])
  })

  it('into the names asked for, also those without data', () => {
    expect(splitBy(ROWS, 'city', { names: ['Nice', 'Lyon'] }).map(({ name, indices }) => [name, indices])).toEqual([
      ['Nice', []],
      ['Lyon', [0, 2]],
    ])
  })
})

describe('splits lists', () => {
  it('that go together, by a list of names', () => {
    const [left, right] = splitBy({ x: [1, 2, 3], y: new Float32Array([5, 6, 7]) }, ['a', 'b', 'a'])

    expect(left!.data).toEqual({ x: Float64Array.of(1, 3), y: Float64Array.of(5, 7) })
    expect(right!.data).toEqual({ x: Float64Array.of(2), y: Float64Array.of(6) })
  })

  it('only when there is a name for each value', () => {
    expect(() => splitBy({ x: [1, 2] }, ['a'])).toThrow('give a name per value')
  })
})

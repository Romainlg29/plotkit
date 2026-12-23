import { describe, expect, it } from 'vitest'

import { findChangedOptions, isSameOption } from '../src/changedOptions.js'

describe('isSameOption', () => {
  it('compares short arrays and plain objects by what they hold', () => {
    expect(isSameOption([0, 10], [0, 10])).toBe(true)
    expect(isSameOption({ domain: [0, 10] }, { domain: [0, 10] })).toBe(true)
    expect(isSameOption({ left: 1 }, { right: 1 })).toBe(false)
  })

  it('takes another array of data, and another instance, as new', () => {
    expect(isSameOption([1, 2, 3, 4, 5], [1, 2, 3, 4, 5])).toBe(false)
    expect(isSameOption(new Date(0), new Date(0))).toBe(false)
  })
})

it('sets an option that is no longer given to undefined', () => {
  expect(findChangedOptions<{ width?: number; stroke?: string }>({ width: 2, stroke: 'red' }, { stroke: 'red' })).toEqual({ width: undefined })
})

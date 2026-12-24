import { describe, expect, it } from 'vitest'

import { GridData, sampleVectorField, traceStreamlines } from '../src/index.js'

const AREA = { xRange: [-1, 1], yRange: [-1, 1] } as const
const turn = (x: number, y: number): [number, number] => [-y, x]

/** The points of each line, without the NaN between them. */
const listLines = ({ x, y }: { x: Float64Array; y: Float64Array }): [number, number][][] => {
  const lines: [number, number][][] = [[]]

  for (const [i, value] of x.entries()) {
    if (Number.isNaN(value)) lines.push([])
    else lines.at(-1)!.push([value, y[i]!])
  }

  return lines.filter(line => line.length > 0)
}

describe('sampleVectorField', () => {
  it('reads a function at the middles of cells, and leaves a gap where it has nothing', () => {
    const data = sampleVectorField((x, y) => (x < 0 ? null : [x, y]), { ...AREA, columns: 2, rows: 1 })

    expect(Array.from(data.x)).toEqual([-0.5, 0.5])
    expect(Array.from(data.y)).toEqual([0, 0])
    expect(Array.from(data.alongX)).toEqual([Number.NaN, 0.5])
  })

  it('reads grids between the middles of their cells', () => {
    const alongX = new GridData({ columns: 2, rows: 1, values: [0, 4] })
    const alongY = new GridData({ columns: 2, rows: 1, values: [2, 2] })
    const data = sampleVectorField({ alongX, alongY }, { xRange: [0, 2], yRange: [0, 1], columns: 4, rows: 1 })

    expect(Array.from(data.alongX)).toEqual([0, 1, 3, 4])
    expect(Array.from(data.alongY)).toEqual([2, 2, 2, 2])
    expect(() => sampleVectorField({ alongX, alongY: new GridData({ columns: 1, rows: 1 }) }, { ...AREA, columns: 1, rows: 1 })).toThrow(/same size/)
  })
})

describe('traceStreamlines', () => {
  it('follows circles around the middle, the way they turn', () => {
    const lines = listLines(traceStreamlines(turn, { ...AREA, density: 10 }))

    expect(lines.length).toBeGreaterThan(4)
    for (const line of lines) {
      const radii = line.map(([x, y]) => Math.hypot(x, y))
      const [[x, y], [nextX, nextY]] = [line[0]!, line[1]!]

      expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(1e-3)
      expect(x * nextY - y * nextX).toBeGreaterThan(0)
    }
  })

  it('goes around a circle about once', () => {
    for (const line of listLines(traceStreamlines(turn, { ...AREA, density: 10 }))) {
      const length = line.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - line[i]![0], y - line[i]![1]), 0)

      expect(length).toBeLessThan(2 * Math.PI * Math.hypot(...line[0]!) * 1.02)
    }
  })

  it('keeps lines apart, inside the area, and fills it', () => {
    const lines = listLines(traceStreamlines(() => [1, 0.3], { ...AREA, density: 10 }))
    const heights = lines.map(line => line[0]![1] - 0.3 * line[0]![0]).toSorted((first, second) => first - second)
    const gaps = heights.slice(1).map((height, i) => height - heights[i]!)

    expect(lines.flat().every(([x, y]) => Math.abs(x) <= 1 && Math.abs(y) <= 1)).toBe(true)
    expect(Math.min(...gaps)).toBeGreaterThan(0.09)
    expect(Math.max(...gaps)).toBeLessThan(0.45)
  })

  it('reaches parts that no line leads to, and draws nothing in a still field', () => {
    const split = traceStreamlines((x, y) => (Math.abs(x) < 0.2 ? null : [0, y > 5 ? 0 : 1]), { ...AREA, density: 10 })
    const sides = listLines(split).map(line => Math.sign(line[0]![0]))

    expect(sides).toContain(1)
    expect(sides).toContain(-1)
    expect(traceStreamlines(() => [0, 0], AREA).x).toHaveLength(0)
    expect(() => traceStreamlines(turn, { ...AREA, density: 0 })).toThrow(/density/)
  })
})

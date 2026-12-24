import { createVolumeData, sampleVectorField3D, viridis, VolumeData } from '@plotkit/core'
import { describe, expect, it } from 'vitest'

import { IsosurfaceMark, type Mark, Plot3D, Vector3DMark, VolumeMark } from '../src/index.js'
import type { PlotMesh3D } from '../src/nodes/PlotMesh3D.js'

const AREA = { xRange: [-1, 1], yRange: [-1, 1], zRange: [-1, 1] } as const
const COUNTS = { columns: 21, rows: 21, layers: 21 }
const createBall = (): VolumeData => createVolumeData((x, y, z) => 1 - Math.hypot(x, y, z), { ...AREA, ...COUNTS })

const show = (mark: Mark): Plot3D => {
  const plot = new Plot3D({ ink: '#000000', margin: 0, perspective: 0, proportions: [1, 1, 1], orbit: { azimuthDegrees: 0, elevationDegrees: 0 } }).add(mark)

  plot.setSize(400, 400)
  plot.prepare()

  return plot
}

const listMeshes = (mark: Mark): PlotMesh3D[] => mark.children as PlotMesh3D[]

describe('IsosurfaceMark', () => {
  it('fits the axes to its volume, and is found where its surface is', () => {
    const plot = show(new IsosurfaceMark({ data: createBall(), ...AREA, levels: [0.5] }))
    const point = plot.fromPixels(200, 200)

    expect(plot.x.domain).toEqual([-1, 1])
    expect(plot.z.domain).toEqual([-1, 1])
    // The near side of a ball with a radius of 0.5, seen from the front
    expect(point.hit?.mark).toBe(plot.children[0])
    expect(point.x).toBeCloseTo(0, 1)
    expect(point.y).toBeCloseTo(-0.5, 1)
    expect(point.z).toBeCloseTo(0, 1)
    expect(plot.fromPixels(2, 2).hit).toBeNull()
  })

  it('spreads a number of levels over the values, and colours them on that range', () => {
    const data = new VolumeData({ columns: 2, rows: 2, layers: 2, values: [0, 0, 0, 0, 4, 4, 4, 4] })
    const mark = new IsosurfaceMark({ data, levels: 3, ramp: viridis })

    expect(mark.levels).toEqual([1, 2, 3])
    expect(mark.colorScale).toMatchObject({ range: [0, 4], source: data })
    mark.setOptions({ fill: '#ff0000' })
    expect(mark.colorScale).toBeNull()
  })

  it('traces a level once, until the volume changes', () => {
    const data = createBall()
    const mark = new IsosurfaceMark({ data, ...AREA, levels: [0.2, 0.5] })
    const plot = show(mark)
    const readGeometries = (): unknown[] => [...new Set(listMeshes(mark).map(({ geometry }) => geometry))]
    const before = readGeometries()

    plot.orbit.turnTo(40, 20)
    mark.setOptions({ levels: [0.2, 0.6], opacity: 0.5 })
    plot.prepare()
    const after = readGeometries()

    expect(before).toHaveLength(2)
    expect(after.filter(geometry => before.includes(geometry))).toHaveLength(1)
    data.setValues(new Float32Array(data.values.length))
    plot.prepare()
    expect(listMeshes(mark).every(({ visible }) => !visible)).toBe(true)
  })

  it('draws both halves of a surface only when it is see-through', () => {
    const mark = new IsosurfaceMark({ data: createBall(), ...AREA, levels: [0.2, 0.6], opacity: [0.3, 1] })

    show(mark)
    expect(listMeshes(mark).filter(({ visible }) => visible)).toHaveLength(3)
  })

  it('says what is wrong with values of another size', () => {
    const values = new VolumeData({ columns: 2, rows: 2, layers: 2, values: new Float32Array(8) })

    expect(() => show(new IsosurfaceMark({ data: createBall(), values }))).toThrow('values needs the 21 columns, 21 rows and 21 layers')
  })
})

describe('VolumeMark', () => {
  it('finds the place that shows most', () => {
    const mark = new VolumeMark({ data: createBall(), ...AREA, mode: 'maximum' })
    const plot = show(mark)
    const [x, y] = plot.toPixels(0, 0, 0)

    expect(plot.fromPixels(x, y).hit?.index).toBe(10 * 21 * 21 + 10 * 21 + 10)
    // A thick fog hides the middle
    mark.setOptions({ mode: 'fog', density: 400 })
    plot.prepare()
    expect(plot.fromPixels(x, y).y).toBeLessThan(-0.5)
  })

  it('has nothing to point at where values hide nothing', () => {
    const plot = show(new VolumeMark({ data: createBall(), ...AREA, opacities: [0, 0] }))

    expect(plot.fromPixels(200, 200).hit).toBeNull()
  })

  it('takes another volume, of another size', () => {
    const mark = new VolumeMark({ data: createBall(), ...AREA })
    const plot = show(mark)

    mark.setOptions({ data: new VolumeData({ columns: 2, rows: 2, layers: 2, values: [0, 1, 2, 3, 4, 5, 6, 9] }) })
    plot.prepare()
    expect(mark.colorScale.range).toEqual([0, 9])
  })

  it('refuses a single opacity', () => {
    expect(() => show(new VolumeMark({ data: createBall(), opacities: [1] }))).toThrow('at least two')
  })
})

describe('Vector3DMark', () => {
  const data = sampleVectorField3D((x, _y, z) => [2 * z, 0, -x], { ...AREA, columns: 3, rows: 3, layers: 3 })
  const largest = Math.hypot(4 / 3, 2 / 3)

  it('is found at the place of an arrow, and reads its magnitude', () => {
    const mark = new Vector3DMark({ data })
    const plot = show(mark)
    // Arrows stand in the middle of their cells
    const place = [data.x[26]!, data.y[20]!, data.z[26]!] as const
    const [x, y] = plot.toPixels(...place)
    const { hit } = plot.fromPixels(x, y)

    expect(hit?.index).toBe(20)
    expect(mark.readParts().readPart(20)!.values).toEqual([{ name: 'magnitude', value: expect.closeTo(largest) as number }])
  })

  it('colours by magnitude, up to the largest', () => {
    expect(new Vector3DMark({ data, ramp: viridis }).colorScale).toMatchObject({ range: [0, expect.closeTo(largest) as number] })
    expect(new Vector3DMark({ data }).colorScale).toBeNull()
  })
})

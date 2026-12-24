import { BoxShape, toPointSeries } from '@plotkit/core'
import {
  Axes3D,
  Chart3D,
  DefaultInteractions,
  Scatter3D,
  SelectionBox3D,
} from '@plotkit/react'
import type { SelectionBox } from '@plotkit/three'
import { useState } from 'react'

/** Try `?example=selection-box&points=4000000`. */
const POINTS = Number(new URLSearchParams(location.search).get('points') ?? 1_000_000)
const START: SelectionBox = { x: [-10, 15], y: [-15, 10], z: [-5, 10] }

const noise = () => Math.random() + Math.random() + Math.random() - 1.5
const list = (spread: number) =>
  Float32Array.from({ length: POINTS }, () => noise() * spread)
const cloud = toPointSeries({ x: list(30), y: list(30), z: list(18) })

export default function Example() {
  const [box, setBox] = useState(START)
  const count = cloud.findInside(new BoxShape(box)).length

  return (
    <div className="stack">
      <p>{count.toLocaleString('en')} points in the box</p>
      <Chart3D label="Points and a box" style={{ flex: 1, minHeight: 0 }}>
        <Axes3D />
        <Scatter3D data={cloud} radius={1} fill="#257de0" selectedBox={box} />
        <SelectionBox3D {...START} stroke="#f47230" onChange={setBox} />
        <DefaultInteractions />
      </Chart3D>
    </div>
  )
}

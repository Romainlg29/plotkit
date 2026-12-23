import {
  Axes3D,
  Chart3D,
  DragOrbit,
  DragPan,
  KeyOrbit,
  KeyReset,
  KeyZoom,
  Scatter3D,
  WheelZoom,
} from '@plotkit/react'

const COUNT = 600
const points = Array.from({ length: COUNT }, (_value, i) => {
  // Even over a ball
  const height = 1 - (2 * (i + 0.5)) / COUNT
  const reach = Math.sqrt(1 - height * height)
  const angle = i * 2.39996

  return [Math.cos(angle) * reach, Math.sin(angle) * reach, height] as const
})

export default function Example() {
  return (
    <>
      <Chart3D label="A ball turned with keys" proportions={[1, 1, 1]}>
        <Axes3D />
        <Scatter3D data={points} fill="#257de0" radius={5} />
        {/* Take one out, or bind it to another key */}
        <DragOrbit />
        <DragPan keys="Space" />
        <WheelZoom keys="z" />
        <KeyOrbit left="a" right="d" up="w" down="s" />
        <KeyZoom zoomIn="i" zoomOut="o" />
        <KeyReset press="r" />
      </Chart3D>
      <p className="readout">
        Drag or W A S D to turn, Z and the wheel or I and O to zoom, R to reset
      </p>
    </>
  )
}

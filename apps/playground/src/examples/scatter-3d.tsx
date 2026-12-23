import { Axes3D, Chart3D, Crosshair3D, Scatter3D, Tooltip, useHit } from '@plotkit/react'

const KINDS = [
  { name: 'Setosa', color: '#257de0', center: [5, 3.4, 1.5], spread: 0.35 },
  { name: 'Versicolor', color: '#f47230', center: [5.9, 2.8, 4.3], spread: 0.45 },
  { name: 'Virginica', color: '#00b894', center: [6.6, 3, 5.6], spread: 0.55 },
] as const

const around = (center: number, spread: number): number =>
  center + (Math.random() + Math.random() + Math.random() - 1.5) * spread * 1.6

const flowers = KINDS.flatMap(({ name, color, center: [x, y, z], spread }) =>
  Array.from({ length: 80 }, () => ({
    name,
    color,
    at: [around(x, spread), around(y, spread), around(z, spread)] as const,
  })),
)
const points = flowers.map(flower => flower.at)
const colors = flowers.map(flower => flower.color)

const Readout = () => {
  const flower = flowers[useHit()?.index ?? 0]!

  return (
    <>
      <strong>{flower.name}</strong>
      <span>{flower.at.map(value => value.toFixed(1)).join(' × ')} cm</span>
    </>
  )
}

export default function Example() {
  return (
    <Chart3D label="Three kinds of flowers">
      <Axes3D x="Sepal length (cm)" y="Sepal width (cm)" z="Petal length (cm)" />
      <Scatter3D data={points} fills={colors} radius={6} />
      <Crosshair3D />
      <Tooltip className="tooltip">
        <Readout />
      </Tooltip>
    </Chart3D>
  )
}

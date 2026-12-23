import { Axes, Chart, Line, Tooltip, useHit } from '@plotkit/react'

const COLORS = ['#257de0', '#f47230', '#00b894', '#a855f7', '#e11d48', '#ca8a04']

const routes = COLORS.map((stroke, route) => {
  let level = 50

  return {
    name: `Route ${route + 1}`,
    stroke,
    data: Array.from({ length: 200 }, (_value, i) => {
      level += Math.sin(i / (9 + route * 3) + route * 2)

      return level
    }),
  }
})

const Readout = () => {
  const hit = useHit()

  if (hit === null) return null

  const route = routes.find(({ name }) => name === hit.mark.name)

  return (
    <>
      <strong style={{ color: route?.stroke }}>{hit.mark.name}</strong>{' '}
      {route?.data[hit.index]?.toFixed(1)} min
    </>
  )
}

/** The tooltip is about the line nearest to the pointer. */
export default function Example() {
  return (
    <Chart label="Travel time of six routes">
      <Axes x="Trip" y="Minutes" />
      {routes.map(route => (
        <Line key={route.name} width={2} {...route} />
      ))}
      <Tooltip className="tooltip">
        <Readout />
      </Tooltip>
    </Chart>
  )
}

import { createColorScale, logarithmicScale, projectLocation, projectRegions } from '@plotkit/core'
import { Chart, Labels, Scatter, Shapes, Tooltip, useHit } from '@plotkit/react'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import world from 'world-atlas/countries-110m.json'

// Any GeoJSON works. This one is packed as TopoJSON, which is smaller
const topology = world as unknown as Topology<{
  countries: GeometryCollection<{ name: string }>
}>
const countries = feature(topology, topology.objects.countries)
const shapes = projectRegions(countries)
const names = countries.features.map(({ properties }) => properties.name)

/** Millions of people, about 2023. */
const LARGEST = `India 1438, China 1423, United States of America 343, Indonesia 281,
  Pakistan 248, Nigeria 228, Brazil 211, Bangladesh 171, Russia 145, Mexico 130,
  Ethiopia 129, Japan 124, Philippines 115, Egypt 115, Dem. Rep. Congo 106, Vietnam 100,
  Iran 91, Turkey 87, Germany 85, Thailand 72, United Kingdom 69, Tanzania 67, France 66,
  South Africa 63, Italy 59, Kenya 55, Colombia 52, South Korea 52, Spain 48,
  Argentina 46, Algeria 46, Canada 39, Australia 26`
const people = new Map(
  LARGEST.split(',').map(entry => {
    const [, name = '', count] = /^\s*(.+) (\d+)$/.exec(entry) ?? []

    return [name, Number(count)]
  }),
)
const readColor = createColorScale({
  domain: [20, 1500],
  scale: logarithmicScale,
  ramp: ['#dbe9fb', '#257de0'],
})
const fills = names.map(name => readColor(people.get(name)))

const cities = [
  { text: 'Paris', at: projectLocation(2.35, 48.86) },
  { text: 'New York', at: projectLocation(-74, 40.71) },
  { text: 'Tokyo', at: projectLocation(139.69, 35.69) },
  { text: 'São Paulo', at: projectLocation(-46.63, -23.55) },
]
const cityLabels = cities.map(({ text, at: [x, y] }) => ({
  text,
  x,
  y,
  offset: [0, -11] as const,
}))

const Readout = () => {
  const hit = useHit()
  const name = names[hit?.index ?? -1]

  return name === undefined ? null : (
    <>
      <strong>{name}</strong>
      <span>{people.has(name) ? `${people.get(name)} million` : 'not listed'}</span>
    </>
  )
}

/** A colour for each country, with cities over it. */
export default function WorldMap() {
  return (
    <Chart label="People by country" aspect={1} margin={8}>
      <Shapes shapes={shapes} fills={fills} stroke="#ffffff" strokeWidth={0.5} />
      <Tooltip className="example-tooltip">
        <Readout />
      </Tooltip>
      <Scatter data={cities.map(({ at }) => at)} radius={3.5} fill="#f47230" stroke="#ffffff" />
      <Labels labels={cityLabels} weight={600} color="#111827" />
    </Chart>
  )
}
